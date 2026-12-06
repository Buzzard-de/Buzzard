import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { afterAll, afterEach, describe, expect, it } from "vitest";
import { startIsolatedApi } from "./support/isolatedApi.mjs";

const require = createRequire(import.meta.url);
const root = path.resolve(import.meta.dirname, "../..");
const { runValidationPipeline } = require("../lib/pim/productValidationPipeline");
const { quotePrice } = require("../lib/commerce/pricingIntegration");
const { isSalesEnabled, isEmergencyStop } = require("../lib/salesMode");
const { getDeploymentIdentity, getDeploymentDrift } = require("../lib/deploymentIdentity");
const { dispatch } = require("../lib/buzzardNative/core/specialistDispatch");
const { preflightListing } = require("../lib/marketplaceHub");
const { publicReadiness } = require("../lib/masterCompletion/readiness");
const { evaluateStorefrontReadiness } = require("../lib/storefront/storefrontReadiness");

const saved = {
  BUZZARD_EMERGENCY_STOP: process.env.BUZZARD_EMERGENCY_STOP,
  BUZZARD_SALES_ENABLED: process.env.BUZZARD_SALES_ENABLED,
  BUZZARD_SALES_GATE_BYPASS: process.env.BUZZARD_SALES_GATE_BYPASS,
};

afterEach(() => {
  for (const [name, value] of Object.entries(saved)) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

describe("storefront routes", () => {
  let api;

  afterAll(async () => {
    if (api) await api.stop();
  });

  it("serves catalogue, search, category tree, and a closed checkout", async () => {
    api = await startIsolatedApi();
    const categories = await api.request("GET", "/api/catalog/categories");
    expect(categories.status).toBe(200);
    expect(categories.json.success).toBe(true);
    expect(categories.json.categories.some((row) => row.id === "cat-20")).toBe(true);

    const tree = await api.request("GET", "/api/catalog/categories/tree");
    expect(tree.status).toBe(200);
    expect(tree.json.success).toBe(true);
    expect(Array.isArray(tree.json.categories)).toBe(true);

    const agri = await api.request("GET", "/api/catalog/categories/cat-20?children=1");
    expect(agri.status).toBe(200);
    expect(agri.json.category.id).toBe("cat-20");

    const search = await api.request("GET", "/api/catalog/search?q=filter");
    expect(search.status).toBe(200);
    expect(search.json.success).toBe(true);

    const missing = await api.request("GET", "/api/catalog/products/missing-product");
    expect(missing.status).toBe(404);

    const readiness = await api.request("GET", "/api/catalog/readiness");
    expect(readiness.json.success).toBe(true);
    const checkout = readiness.json.STOREFRONT_READINESS.gates.find((gate) => gate.gate === "CHECKOUT");
    expect(checkout.status).toBe("PASS");

    const health = await api.request("GET", "/api/health");
    expect(health.json.readiness.salesEnabled).toBe(false);
    expect(health.json.readiness.marketplaceAnyLive).toBe(false);
    expect(health.json.readiness.carrierAnyLive).toBe(false);
    expect(health.json.readiness.tecdocLive).toBe(false);
    expect(health.json.live).toBe(false);

    const attempt = await api.request("POST", "/api/commerce/checkout/attempt", { body: {} });
    expect(attempt.status).toBe(401);

    const vehicles = await api.request("GET", "/api/admin/p1/tecdoc/vehicles?q=golf");
    expect(vehicles.status).toBe(401);
  }, 60000);
});

describe("catalogue, tax, security, and recovery gaps", () => {
  it("rejects conflicting identifiers and placeholder machinery data without inventing fitment", () => {
    const conflict = runValidationPipeline(
      {
        supplier_sku: "AGRI-1",
        name: "Tractor hitch",
        brand: "FieldCo",
        ean: "4006381333931",
        gtin: "4006381333932",
        mpn: "HITCH-1",
        buzzard_category: "cat-20",
        attributes: { hitch: "mock", power_kw: "many" },
      },
      { supplierCode: "REAL-SUPPLIER-001", requireImage: false }
    );
    expect(conflict.blockingReasons).toContain("IDENTIFIER_CONFLICT");
    expect(conflict.blockingReasons).toContain("MACHINERY_PLACEHOLDER");
    expect(conflict.blockingReasons).toContain("MACHINERY_POWER_INVALID");
    expect(conflict.blocked).toBe(true);
    expect(conflict.fitment.fitment).toEqual([]);
    expect(conflict.machinery.idsChanged).toBe(false);

    const clean = runValidationPipeline(
      {
        supplier_sku: "AGRI-2",
        name: "Tractor hitch",
        brand: "FieldCo",
        ean: "4006381333931",
        mpn: "HITCH-2",
        buzzard_category: "cat-20-10",
        attributes: { power_kw: 80, hitch: "three-point" },
      },
      { supplierCode: "REAL-SUPPLIER-001", requireImage: false }
    );
    expect(clean.identifierConflict).toBe(false);
    expect(clean.machinery).toMatchObject({ applicable: true, ok: true, categoryId: "cat-20-10", idsChanged: false });
  });

  it("uses the shared tax table without treating the result as tax advice", () => {
    const de = quotePrice({ supplierCost: 40, shippingCost: 6, marketplaceFee: 4, returnReserve: 1, country: "DE" });
    expect(de.taxMatchesTable).toBe(true);
    expect(de.taxTable).toMatchObject({ rate: 19, taxAdvice: false, liveService: false });
    expect(de.recommendedPrice).toBeGreaterThan(de.cost);
    const fr = quotePrice({
      supplierCost: 40,
      shippingCost: 6,
      marketplaceFee: 4,
      returnReserve: 1,
      country: "FR",
      vatRate: 0.19,
    });
    expect(fr.taxTable.rate).toBe(20);
    expect(fr.vatRate).toBe(0.2);
    expect(fr.taxMatchesTable).toBe(true);
    expect(fr.taxAdvice).toBe(false);
    expect(fr.recommendedPrice).toBe(de.recommendedPrice);
    const unknown = quotePrice({ supplierCost: 40, country: "XX" });
    expect(unknown.taxMatchesTable).toBe(false);
    expect(unknown.vatAmount).toBeNull();
  });

  it("keeps the emergency stop and the unit-runner bypass from opening sales", () => {
    process.env.BUZZARD_SALES_ENABLED = "1";
    process.env.BUZZARD_SALES_GATE_BYPASS = "1";
    expect(isSalesEnabled()).toBe(false);
    expect(getDeploymentIdentity().salesEnabled).toBe(false);
    process.env.BUZZARD_EMERGENCY_STOP = "1";
    expect(isEmergencyStop()).toBe(true);
    expect(getDeploymentIdentity().emergencyStop).toBe(true);
    expect(isSalesEnabled()).toBe(false);
    delete process.env.BUZZARD_EMERGENCY_STOP;
    expect(isEmergencyStop()).toBe(false);
    expect(isSalesEnabled()).toBe(false);
    const drift = getDeploymentDrift(getDeploymentIdentity().commitFull);
    expect(drift.status).toBe("SYNCED");
    process.env.BUZZARD_EMERGENCY_STOP = "1";
    const { startCheckout, validateCheckout } = require("../lib/commerce/checkoutService");
    const { authorizePayment, capturePayment } = require("../lib/commerce/paymentService");
    expect(startCheckout({ cartId: "missing" }).code).toBe("EMERGENCY_STOP");
    expect(validateCheckout("missing").code).toBe("EMERGENCY_STOP");
    expect(authorizePayment({}).captured).toBe(false);
    expect(capturePayment({}).code).toBe("EMERGENCY_STOP");
    delete process.env.BUZZARD_EMERGENCY_STOP;
    expect(isSalesEnabled()).toBe(false);
    expect(getDeploymentIdentity().salesEnabled).toBe(false);
  });

  it("keeps marketplace sync sandboxed, idempotent, and country-checked", async () => {
    const { createConnector } = require("../lib/marketplace/marketplaceConnectorRegistry");
    const amazon = createConnector("amazon");
    expect((await amazon.syncStock("nope")).code).toBe("PAYLOAD_INVALID");
    const first = await amazon.syncStock({ idempotencyKey: "gap-1", country: "DE" });
    const again = await amazon.syncStock({ idempotencyKey: "gap-1", country: "DE" });
    expect(first).toMatchObject({ ok: true, dryRun: true, live: false, updated: 0, sandbox: true, externalDependency: "EXTERNAL_DEPENDENCY" });
    expect(again.idempotent).toBe(true);
    expect((await amazon.syncPrice({ country: "US" })).code).toBe("COUNTRY_NOT_CONFIGURED");
  });

  it("holds a legal request and a marketplace publish", () => {
    const legal = dispatch({
      agentId: "tuncay_bey",
      kind: "SANCTIONS_SCREEN",
      input: { requestType: "legal", requestId: "lr-1", subject: "customer-1" },
    });
    expect(legal.code).toBe("HUMAN_APPROVAL_REQUIRED");
    expect(legal.result.dataReleased).toBe(false);
    const listing = preflightListing({
      marketplace: "amazon",
      productSku: "SKU-1",
      title: "Filter",
      gtin: "4006381333931",
      mpn: "FILTER-1",
    });
    expect(listing.live).toBe(false);
    expect(listing.publishAllowed).toBe(false);
  });

  it("keeps the storefront pages and the agricultural category id", () => {
    for (const file of [
      "app/page.tsx",
      "app/kategorie/[...slug]/page.tsx",
      "app/produkt/[slug]/page.tsx",
      "app/warenkorb/page.tsx",
      "app/checkout/page.tsx",
      "app/konto/login/page.tsx",
      "app/[locale]/page.tsx",
      "styles/storefront-responsive.css",
    ]) {
      expect(existsSync(path.join(root, file)), file).toBe(true);
    }
    const css = readFileSync(path.join(root, "styles/storefront-responsive.css"), "utf8");
    expect(css).toMatch(/@media/);
    const catalog = JSON.parse(readFileSync(path.join(root, "data/buzzard_categories.json"), "utf8"));
    const rows = Array.isArray(catalog) ? catalog : catalog.categories || catalog.items;
    const agri = rows.find((row) => row.id === "cat-20");
    expect(agri.id).toBe("cat-20");
    expect(agri.children.some((row) => row.id === "cat-20-01")).toBe(true);
    const local = evaluateStorefrontReadiness();
    expect(local.STOREFRONT_READINESS.gates.find((gate) => gate.gate === "CHECKOUT").status).toBe("PASS");
    expect(publicReadiness().salesEnabled).toBe(false);
  });
});
