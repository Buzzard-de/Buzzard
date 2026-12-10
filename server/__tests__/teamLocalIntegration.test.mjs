import { describe, it, expect } from "vitest";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import path from "node:path";

const require = createRequire(import.meta.url);
const root = path.resolve(__dirname, "../..");

describe("local team integrations", () => {
  it("searches sqlite without returning the hidden demo product", () => {
    const search = require("../lib/storefront/storefrontSearchService.js");
    const result = search.searchCatalog({ q: "Demo" });
    expect(result.engine).toBe("sqlite");
    expect(result.catalogWrite).toBe(false);
    expect(result.demoExcluded).toBe(true);
    expect(result.items.find((item) => item.sku === "BZ-CORE-DEMO-001")).toBeUndefined();
  });

  it("keeps eleven marketplace channels in sandbox", () => {
    const { snapshot, createConnector } = require("../lib/marketplace/marketplaceConnectorRegistry.js");
    const view = snapshot();
    expect(view.channelCount).toBe(11);
    expect(view.anyLive).toBe(false);
    expect(view.publishBlocked).toBe(true);
    const amazon = createConnector("amazon");
    expect(amazon.syncStock({ country: "DE", idempotencyKey: "local-1" }).published).toBe(false);
    expect(amazon.syncStock({ country: "DE", idempotencyKey: "local-1" }).idempotent).toBe(true);
    expect(amazon.publishDecision({ sku: "BZ-1", title: "Pad" }).code).toBe("HUMAN_APPROVAL_REQUIRED");
    expect(createConnector("missing").code).toBe("CHANNEL_UNKNOWN");
  });

  it("quotes a carrier without buying a label", () => {
    const { quote } = require("../lib/logistics/shippingConnectorRegistry.js");
    const row = quote({ carrierId: "dhl", country: "DE", weightKg: 6 });
    expect(row.ok).toBe(true);
    expect(row.shipmentCreated).toBe(false);
    expect(row.labelPurchased).toBe(false);
    expect(row.live).toBe(false);
    expect(quote({ carrierId: "post" }).code).toBe("CARRIER_UNKNOWN");
  });

  it("maps the Greek alias and keeps the rate unverified", () => {
    const { getTaxRate, calculateTax } = require("../lib/commerce/taxProvider.js");
    expect(getTaxRate("GR")).toBe(24);
    expect(getTaxRate("EL")).toBe(24);
    const tax = calculateTax({ country: "GR", subtotal: 100 });
    expect(tax).toMatchObject({ country: "EL", rate: 24, vatRateVerified: false, chargeable: false });
    expect(calculateTax({ country: "ZZ" }).code).toBe("tax_rate_unknown");
  });

  it("does not clear a sanctions screen from the local reference", () => {
    const { screen } = require("../lib/compliance/sanctionsAdapter.js");
    expect(screen({}).decision).toBe("UNKNOWN");
    expect(screen({}).clear).toBe(false);
    const row = screen({ origin: "DE", destination: "ZZ", product: { sku: "x" }, endUser: "Acme GmbH" });
    expect(row.clear).toBe(false);
    expect(row.dataReleased).toBe(false);
    expect(row.checks.countries).toBe("COUNTRY_NOT_IN_LOCAL_REFERENCE");
    expect(row.liveLists).toBe(false);
  });

  it("normalizes a supplier feed without importing it", () => {
    const { parseCsv } = require("../lib/supplier/localFeedNormalizer.js");
    const feed = parseCsv("sku,gtin,mpn,title\nBZ-1,5901234123457,MPN-1,Pad\n,123,demo,Bad");
    expect(feed.written).toBe(false);
    expect(feed.liveImport).toBe(false);
    expect(feed.orderSubmitted).toBe(false);
    expect(feed.rows[0].gtinOk).toBe(true);
    expect(feed.rows[1].accepted).toBe(false);
  });

  it("previews a paid cancel without writing and rehearses a capture refusal", () => {
    const { previewCancel } = require("../lib/commerce/orderService.js");
    const { rehearsePayment } = require("../lib/commerce/paymentService.js");
    const { readSaleableStock } = require("../lib/commerce/stockBuyGate.js");
    expect(previewCancel("PAID")).toMatchObject({ code: "REFUND_NOT_LIVE", writes: false });
    expect(previewCancel("PAYMENT_PENDING")).toMatchObject({ code: "DRY_CANCEL", writes: false });
    const rehearsal = rehearsePayment({ amount: 10, currency: "EUR" });
    expect(rehearsal.captured).toBe(false);
    expect(rehearsal.capture.code).toBe("PAYMENT_NOT_LIVE");
    expect(rehearsal.realMoneyMovement).toBe(false);
    expect(rehearsal.salesOpened).toBe(false);
    expect(readSaleableStock({ sku: "BZ-1", stock: 4 })).toMatchObject({ saleable: 4, written: false, purchased: false });
  });

  it("refuses a short TecDoc query and reports webhook scopes without secrets", () => {
    const { lookupVehicle } = require("../lib/adapters/tecdocSandboxService.js");
    const { describeConfiguration } = require("../lib/webhookReadiness.js");
    const { getIntegrationStatus } = require("../lib/commercialIntegrations.js");
    expect(lookupVehicle({ q: "a" }).code).toBe("QUERY_TOO_SHORT");
    expect(lookupVehicle({ q: "a" }).fitment).toEqual([]);
    const scopes = describeConfiguration();
    expect(scopes.every((row) => row.accepted === false)).toBe(true);
    expect(JSON.stringify(scopes)).not.toMatch(/sk_live|secret=/i);
    const status = getIntegrationStatus();
    expect(status.salesEnabled).toBe(false);
    expect(status.webhooks.accepted).toBe(false);
    expect(status.webhooks.scopes).toHaveLength(5);
  });

  it("restores a dropped z in the Buzzard name without a speech model", () => {
    const { normalizeBrandHearing } = require("../lib/voice/brandHearing.js");
    const heard = normalizeBrandHearing("Pusat merhaba. Buzardın ne vücutluğumunu bana anlat.");
    expect(heard.text).toMatch(/buzzard/i);
    expect(heard.original).toBe("Pusat merhaba. Buzardın ne vücutluğumunu bana anlat.");
    expect(normalizeBrandHearing("buzard fiyat").text).toBe("buzzard fiyat");
    expect(normalizeBrandHearing("buz").text).toBe("buz");
  });

  it("filters a sqlite identifier without writing the catalog", () => {
    const search = require("../lib/storefront/storefrontSearchService.js");
    const result = search.searchCatalog({ sku: "BZ-CORE-DEMO-001" });
    expect(result.engine).toBe("sqlite");
    expect(result.catalogWrite).toBe(false);
    expect(result.items.find((item) => item.sku === "BZ-CORE-DEMO-001")).toBeUndefined();
  });

  it("previews a local xml supplier feed and a carrier track without a network call", () => {
    const adapter = new (require("../lib/supplier/xmlSupplierAdapter.js").XmlSupplierAdapter)();
    const feed = adapter.previewFeed(
      "<items><product><sku>BZ-1</sku><gtin>5901234123457</gtin><mpn>MPN-1</mpn><title>Pad</title></product></items>"
    );
    expect(feed.written).toBe(false);
    expect(feed.liveImport).toBe(false);
    expect(feed.rows[0].accepted).toBe(true);
    const { track } = require("../lib/logistics/shippingConnectorRegistry.js");
    expect(track({ carrierId: "dhl" }).code).toBe("TRACKING_NUMBER_REQUIRED");
    expect(track({ carrierId: "dhl", trackingNumber: "LOCAL-1" })).toMatchObject({ live: false, shipmentCreated: false, events: [] });
  });

  it("rejects an invalid vin and an empty article without inventing fitment", () => {
    const { lookupVehicle, compatibility } = require("../lib/adapters/tecdocSandboxService.js");
    expect(lookupVehicle({ q: "golf", vin: "SHORT" }).code).toBe("VIN_INVALID");
    expect(lookupVehicle({ q: "golf", vin: "SHORT" }).fitment).toEqual([]);
    expect(compatibility("").code).toBe("ARTICLE_REQUIRED");
    expect(compatibility("").fitment).toEqual([]);
  });

  it("keeps a credential rehearsal, a marketplace probe, and the phase 50 launch closed", () => {
    const { rehearsePayment } = require("../lib/commerce/paymentService.js");
    const { probeLocal } = require("../lib/marketplace/marketplaceConnectorRegistry.js");
    const { launchDecision } = require("../lib/masterCompletion/readiness.js");
    const card = rehearsePayment({ cardNumber: "4242424242424242", amount: 10 });
    expect(card.code).toBe("payment_credentials_forbidden");
    expect(card.captured).toBe(false);
    expect(card.realMoneyMovement).toBe(false);
    expect(probeLocal("amazon")).toMatchObject({ connected: false, network: false, live: false });
    const decision = launchDecision();
    expect(decision.phase).toBe(50);
    expect(decision.allowed).toBe(false);
    expect(decision.blockers).toContain("HUMAN_APPROVAL_REQUIRED");
    expect(decision.liveQueueWrite).toBe(false);
  });

  it("filters ean and vehicle text without writing the catalog", () => {
    const { filterProducts } = require("../lib/storefront/filterSort.js");
    const items = [{
      sku: "PAD-1",
      gtin: "5901234123457",
      ean: "5901234123457",
      price: 12,
      stock: 2,
      stockStatus: "in_stock",
      attributes: { vehicleCompatibility: "Golf VII" },
    }];
    expect(filterProducts(items, { ean: "5901234123457" })).toHaveLength(1);
    expect(filterProducts(items, { ean: "0000000000000" })).toHaveLength(0);
    expect(filterProducts(items, { vehicleCompatibility: "golf" })).toHaveLength(1);
    expect(filterProducts(items, { vehicleCompatibility: "passat" })).toHaveLength(0);
    const search = require("../lib/storefront/storefrontSearchService.js");
    const result = search.searchCatalog({ ean: "5901234123457", vehicle: "golf" });
    expect(result.catalogWrite).toBe(false);
    expect(result.items.find((item) => item.sku === "BZ-CORE-DEMO-001")).toBeUndefined();
  });

  it("previews a local json feed, rejects a bad plate, and suggests stock without buying", () => {
    const { parseJson } = require("../lib/supplier/localFeedNormalizer.js");
    const feed = parseJson(JSON.stringify({ items: [{ sku: "BZ-1", gtin: "5901234123457", mpn: "MPN-1", title: "Pad" }] }));
    expect(feed.written).toBe(false);
    expect(feed.orderSubmitted).toBe(false);
    expect(feed.rows[0].accepted).toBe(true);
    expect(parseJson("{").code).toBe("FEED_INVALID");
    const { lookupVehicle } = require("../lib/adapters/tecdocSandboxService.js");
    expect(lookupVehicle({ q: "golf", plate: "BAD" })).toMatchObject({ code: "PLATE_INVALID", fitment: [], vehicles: [] });
    expect(lookupVehicle({ q: "a" }).code).toBe("QUERY_TOO_SHORT");
    const { suggestReorder } = require("../lib/commerce/stockBuyGate.js");
    expect(suggestReorder({ onHand: 2, reorderPoint: 5 })).toMatchObject({ code: "STOCK_SUGGESTION_READY", suggestedUnits: 3, purchased: false, written: false });
  });

  it("reads the real tablet pages and stylesheet", () => {
    const css = readFileSync(path.join(root, "styles/storefront-responsive.css"), "utf8");
    const header = "@media (min-width: 769px) and (max-width: 1024px)";
    const start = css.indexOf(header);
    const open = css.indexOf("{", start);
    let depth = 0;
    let body = "";
    for (let index = open; index < css.length; index += 1) {
      if (css[index] === "{") depth += 1;
      else if (css[index] === "}") {
        depth -= 1;
        if (depth === 0) {
          body = css.slice(open + 1, index);
          break;
        }
      }
    }
    for (const selector of [".home-page", ".cart-page", ".checkout-page", ".search-wrap", ".products-grid"]) {
      expect(body).toContain(selector);
    }
    for (const file of [
      "components/ProductList.tsx",
      "components/home/HomeProductRail.tsx",
      "app/products/page.tsx",
      "app/kategorie/[...slug]/page.tsx",
    ]) {
      expect(readFileSync(path.join(root, file), "utf8")).toContain("layout-tablet-safe");
    }
  });

  it("keeps the mobile shell inside the viewport and counts admin panels", () => {
    const css = readFileSync(path.join(root, "styles/storefront-responsive.css"), "utf8");
    expect(css).toMatch(/@media \(max-width: 767px\)/);
    expect(css).toMatch(/\.mega-menu-shell\.mobile[\s\S]*width: 100%/);
    const { inventory } = require("../lib/admin/panelCopyInventory.js");
    const panels = inventory();
    expect(panels.panelCount).toBeGreaterThanOrEqual(43);
    expect(panels.germanLiteralFiles.includes("AdminIntegrationsPanel.tsx")).toBe(false);
    expect(panels.germanLiteralCount).toBe(0);
  });
});
