import { afterEach, describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { quoteCommercialPrice } = require("../lib/commerce/commercialCore.js");
const {
  recordLocalListing,
  updateLocalListing,
  cancelLocalListing,
  holdLocalRetry,
  marketplaceLocalReport,
  clearMarketplacePublishState,
} = require("../lib/marketplace/marketplacePublishGate.js");

function product(extra = {}) {
  const quote = quoteCommercialPrice({
    supplierCost: 40,
    shippingCost: 6,
    marketplaceFee: 4,
    paymentFee: 1.2,
    returnReserve: 1,
    otherCost: 0,
    comparableMarketPrice: 90,
    category: { id: "cat-05", slug: "automotive" },
    country: "DE",
  });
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
    supplierCost: 40,
    shippingCost: 6,
    marketplaceFee: 4,
    paymentFee: 1.2,
    returnReserve: 1,
    otherCost: 0,
    comparableMarketPrice: 90,
    inventory: { supplierStock: 8, reservedStock: 2, updatedAt: new Date().toISOString() },
    localized: { de: { title: "Synthetischer Bremsbelag", description: "Synthetischer Bremsbelag fuer eine Trockenpruefung." } },
    categoryMappings: {
      amazon: { categoryId: "amz-brake-pads", country: "DE", requiredAttributes: ["color"], allowedAttributes: ["color"] },
      ebay: { categoryId: "ebay-brake-pads", country: "DE", requiredAttributes: ["color"], allowedAttributes: ["color"] },
    },
    ...extra,
  };
}

afterEach(() => clearMarketplacePublishState());

describe("local marketplace listing record", () => {
  it("previews Amazon in German euros and does not publish", async () => {
    const listed = await recordLocalListing({
      channel: "amazon",
      country: "DE",
      marketplaceCategoryId: "amz-brake-pads",
      product: product(),
    });
    expect(listed.code).toBe("RATE_WAITING");
    expect(listed.localStatus).toBe("BLOCKED");
    expect(listed.finalPrice).toBeNull();
    expect(listed.payable).toBeNull();
    expect(listed.listingCreated).toBe(false);
    expect(listed.live).toBe(false);
    expect(listed.convertedAmount).toBeNull();
    expect(listed.networkAttempted).toBe(false);
    const updated = updateLocalListing(listed.listingId);
    expect(updated).toMatchObject({ code: "UPDATE_WAITING", listingModified: false, networkAttempted: false });
    const cancelled = cancelLocalListing(listed.listingId);
    expect(cancelled).toMatchObject({ code: "CANCEL_WAITING", listingDeleted: false });
    const held = holdLocalRetry(listed.listingId);
    expect(held).toMatchObject({ code: "RETRY_HELD", retryAllowed: false, retries: 1 });
    expect(marketplaceLocalReport()).toMatchObject({ live: false, published: 0, channels: { amazon: { cancelWaiting: 1 } } });
  });

  it("does not invent a currency conversion or an eBay listing", async () => {
    const foreign = await recordLocalListing({
      channel: "ebay",
      country: "DE",
      marketplaceCategoryId: "ebay-brake-pads",
      product: product({ currency: "USD" }),
    });
    expect(foreign.code).toBe("invalid_currency");
    expect(foreign.localStatus).toBe("BLOCKED");
    expect(foreign.convertedAmount).toBeNull();
    expect(foreign.listingCreated).toBe(false);
    expect(marketplaceLocalReport().channels.ebay.blocked).toBe(1);
    expect(marketplaceLocalReport().published).toBe(0);
  });
});
