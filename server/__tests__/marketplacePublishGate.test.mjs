import { afterEach, describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  previewMarketplacePublication,
  listSandboxCoverage,
  evaluatePublishSafety,
  getMarketplacePublishAudit,
  clearMarketplacePublishState,
} = require("../lib/marketplace/marketplacePublishGate.js");
const { CHANNELS, createConnector } = require("../lib/marketplace/marketplaceConnectorRegistry.js");
const { quoteCommercialPrice } = require("../lib/commerce/commercialCore.js");
const { validateMarketplaceListing } = require("../lib/storefront/merchantFeedService.js");
const { PRODUCTION_SAFETY_LOCK } = require("../lib/commerce/productionSafetyLock.js");
const { evaluateEgress } = require("../lib/security/egressPolicy.js");

const SECRET = "marketplace-oauth-secret";
const envBackup = { ...process.env };

function costs(extra = {}) {
  return {
    supplierCost: 40,
    shippingCost: 6,
    marketplaceFee: 4,
    paymentFee: 1.2,
    returnReserve: 1,
    otherCost: 0,
    comparableMarketPrice: 90,
    category: { id: "cat-05", slug: "automotive" },
    ...extra,
  };
}

function product(extra = {}) {
  const quote = quoteCommercialPrice({ ...costs(), country: "DE" });
  return {
    id: "pim_mkt_001",
    persisted: true,
    sku: "P85073",
    title: "Synthetic brake pad",
    description: "Synthetic brake pad for a dry-run listing check.",
    images: ["https://cdn.test-supplier.example.de/p85073.jpg"],
    categoryId: "cat-05",
    category: { id: "cat-05", slug: "automotive" },
    brand: "Bosch",
    gtin: "5901234123457",
    mpn: "P85073",
    attributes: { color: "black" },
    currency: "EUR",
    price: quote.finalRecommendedPrice,
    stock: 6,
    ...costs(),
    inventory: { supplierStock: 8, reservedStock: 2, updatedAt: new Date().toISOString() },
    localized: {
      de: {
        title: "Synthetischer Bremsbelag",
        description: "Synthetischer Bremsbelag fuer eine Trockenpruefung.",
      },
    },
    categoryMappings: {
      amazon: { categoryId: "amz-brake-pads", country: "DE", requiredAttributes: ["color"], allowedAttributes: ["color"] },
    },
    ...extra,
  };
}

function request(extra = {}) {
  return {
    channel: "amazon",
    country: "DE",
    marketplaceCategoryId: "amz-brake-pads",
    product: product(),
    email: "buyer@example.test",
    oauthToken: SECRET,
    ...extra,
  };
}

afterEach(() => {
  process.env = { ...envBackup };
  clearMarketplacePublishState();
});

describe("T-10.3 marketplace publish readiness", () => {
  it("lists the sandbox channels and their actual countries", () => {
    const coverage = listSandboxCoverage();
    expect(coverage.map((channel) => channel.id)).toEqual(CHANNELS.map((channel) => channel.id));
    expect(coverage).toHaveLength(11);
    expect(coverage.map((channel) => channel.display)).toEqual([
      "Amazon", "eBay", "Kaufland", "Allegro", "bol.com", "Cdiscount", "OTTO", "eMAG", "Skroutz", "Google Shopping", "Trendyol",
    ]);
    expect(coverage.find((channel) => channel.id === "amazon").countries).toEqual(["DE"]);
    expect(coverage.find((channel) => channel.id === "kaufland").countries).toEqual(["DE", "AT", "CZ", "SK", "PL"]);
    expect(coverage.find((channel) => channel.id === "trendyol").countries).toEqual(["TR"]);
    expect(coverage.every((channel) => channel.allEu27 === false && channel.live === false)).toBe(true);
  });

  it("blocks incomplete products, bad identifiers, unmapped categories, and missing translations", async () => {
    expect((await previewMarketplacePublication(request({ product: product({ title: "No" }) }))).code).toBe("invalid_title");
    expect((await previewMarketplacePublication(request({ product: product({ sku: "X" }) }))).code).toBe("invalid_sku");
    expect((await previewMarketplacePublication(request({ product: product({ gtin: "123" }) }))).code).toBe("invalid_gtin");
    expect((await previewMarketplacePublication(request({ product: product({ gtin: "" }) }))).code).toBe("missing_gtin");
    expect((await previewMarketplacePublication(request({ product: product({ brand: "" }) }))).code).toBe("missing_brand");
    expect((await previewMarketplacePublication(request({ product: product({ categoryMappings: {} }) }))).code).toBe("unmapped_category");
    expect((await previewMarketplacePublication(request({ marketplaceCategoryId: "amz-other" }))).code).toBe("category_mismatch");
    expect((await previewMarketplacePublication(request({
      product: product({ attributes: { color: "black", material: "steel" } }),
    }))).code).toBe("unsupported_attribute");
    expect((await previewMarketplacePublication(request({
      product: product({ localized: { fr: { title: "Plaquette", description: "Texte francais trop court" } } }),
    }))).code).toBe("invalid_localized_content");
    expect((await previewMarketplacePublication(request({ country: "FR" }))).code).toBe("country_not_supported");
    const audit = JSON.stringify(getMarketplacePublishAudit());
    expect(audit).not.toContain(SECRET);
    expect(audit).not.toContain("buyer@example.test");
  });

  it("requires the existing quote and fresh stock", async () => {
    const quoted = quoteCommercialPrice({ ...costs(), country: "DE" });
    expect(quoted.ok).toBe(true);
    const stalePrice = await previewMarketplacePublication(request({
      product: product({ price: quoted.finalRecommendedPrice + 1 }),
    }));
    const loss = await previewMarketplacePublication(request({
      product: product({ supplierCost: 80, comparableMarketPrice: 10, price: 9 }),
    }));
    const staleStock = await previewMarketplacePublication(request({
      product: product({
        inventory: { supplierStock: 8, reservedStock: 2, updatedAt: "2020-01-01T00:00:00.000Z" },
      }),
    }));
    const mismatch = await previewMarketplacePublication(request({
      product: product({ stock: 1 }),
    }));
    expect(stalePrice.code).toBe("stale_price");
    expect(loss.code).toBe("price_not_viable");
    expect(staleStock.code).toBe("stale_stock");
    expect(mismatch.code).toBe("inconsistent_stock");
    expect(stalePrice.stockReserved).toBe(false);
    expect(stalePrice.purchased).toBe(false);
  });

  it("previews one dry-run listing and does not send it twice", async () => {
    const first = await previewMarketplacePublication(request());
    const second = await previewMarketplacePublication(request());
    expect(first.ok).toBe(false);
    expect(first.code).toBe("RATE_WAITING");
    expect(first.quote).toBeNull();
    expect(first.finalPrice).toBeNull();
    expect(first.payable).toBeNull();
    expect(first.connectorCode).toBe("LIVE_CONNECTION_BLOCKED");
    expect(first.listingCreated).toBe(false);
    expect(first.liveVerified).toBe(false);
    expect(first.price).toBeUndefined();
    expect(first.estimatePrice).toBe(product().price);
    expect(second.duplicateOperation).toBe(true);
    expect(second.listingCreated).toBe(false);
    const direct = await createConnector("amazon").publishListing({
      sku: "P85073",
      title: "Synthetic brake pad",
      gtin: "5901234123457",
      mpn: "P85073",
      image_link: "https://cdn.test-supplier.example.de/p85073.jpg",
    });
    expect(direct.code).toBe("LIVE_CONNECTION_BLOCKED");
    expect(direct.live).toBe(false);
    expect(validateMarketplaceListing({ sku: "P85073", title: "Pad" }).ok).toBe(false);
  });

  it("keeps a timeout pending and records a rejection without a listing", async () => {
    let calls = 0;
    const timeout = await previewMarketplacePublication(request(), {
      transport: async () => {
        calls += 1;
        const error = new Error("marketplace timeout");
        error.name = "AbortError";
        error.code = "timeout";
        throw error;
      },
    });
    const again = await previewMarketplacePublication(request({ product: product({ price: product().price }) }), {
      transport: async () => {
        calls += 1;
        return { status: 201 };
      },
    });
    expect(timeout.code).toBe("pending_reconciliation");
    expect(timeout.uncertain).toBe(true);
    expect(timeout.retryAllowed).toBe(false);
    expect(timeout.listingCreated).toBe(false);
    expect(again.duplicateOperation).toBe(true);
    expect(calls).toBe(1);

    clearMarketplacePublishState();
    const rejected = await previewMarketplacePublication(request({ channel: "ebay", country: "DE", product: product({
      categoryMappings: {
        ebay: { categoryId: "ebay-brake-pads", country: "DE", requiredAttributes: ["color"], allowedAttributes: ["color"] },
      },
    }), marketplaceCategoryId: "ebay-brake-pads" }), {
      transport: async () => ({ status: 422, rejected: true }),
    });
    expect(rejected.code).toBe("marketplace_rejected");
    expect(rejected.channel).toBe("ebay");
    expect(rejected.listingCreated).toBe(false);
  });

  it("blocks live publication without arming, when sales are on, and on egress denial", async () => {
    process.env.AMAZON_SP_API_CLIENT_ID = SECRET;
    const unarmed = await previewMarketplacePublication(request({ dryRun: false }));
    expect(unarmed.code).toBe("marketplace_publish_not_armed");
    expect(unarmed.listingCreated).toBe(false);
    expect(createConnector("amazon").live).toBe(false);

    process.env.BUZZARD_SALES_ENABLED = "1";
    expect((await previewMarketplacePublication(request())).code).toBe("sales_locked");
    process.env.BUZZARD_SALES_ENABLED = "0";
    expect(evaluatePublishSafety(false).code).toBe("production_safety_lock");
    expect(PRODUCTION_SAFETY_LOCK).toBe(true);

    clearMarketplacePublishState();
    const destination = "https://listings.marketplace.invalid/v1/listings";
    expect(evaluateEgress({ destinationUrl: destination, payload: { classification: "public" } }).allowed).toBe(false);
    const armed = await previewMarketplacePublication(request({
      dryRun: false,
      marketplacePublishArmed: true,
      approvedHost: "listings.marketplace.invalid",
    }));
    expect(armed.code).toBe("egress_denied");
    expect(armed.networkAttempted).toBe(false);
    expect(armed.listingCreated).toBe(false);
    expect(JSON.stringify(getMarketplacePublishAudit())).not.toContain(SECRET);
  });
});
