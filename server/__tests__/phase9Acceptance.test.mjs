import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import path from "node:path";

const require = createRequire(import.meta.url);
const registryPath = path.resolve("docs/catalog-expansion/b2b-supplier-research/SUPPLIER_REGISTRY.json");

const LOCAL_RECORD = {
  supplier_sku: "P9-LOCAL-001",
  name: "Local dry-run row",
  ean_gtin: "4006381333931",
  brand: "Local",
  supplier_price: { amount: 10, currency: "EUR" },
  stock: 4,
};

describe("Phase 9 sandbox acceptance", () => {
  const previousSales = process.env.BUZZARD_SALES_ENABLED;
  const previousOrders = process.env.BUZZARD_SUPPLIER_ORDERS_ENABLED;

  beforeEach(() => {
    process.env.BUZZARD_SALES_ENABLED = "0";
    process.env.BUZZARD_SUPPLIER_ORDERS_ENABLED = "0";
    process.env.REAL_SUPPLIER_LIVE_IMPORT = "0";
    process.env.REAL_SUPPLIER_DRY_RUN = "1";
  });

  afterEach(() => {
    if (previousSales === undefined) delete process.env.BUZZARD_SALES_ENABLED;
    else process.env.BUZZARD_SALES_ENABLED = previousSales;
    if (previousOrders === undefined) delete process.env.BUZZARD_SUPPLIER_ORDERS_ENABLED;
    else process.env.BUZZARD_SUPPLIER_ORDERS_ENABLED = previousOrders;
  });

  it("keeps research ids outside the live adapter registry", () => {
    const registry = JSON.parse(readFileSync(registryPath, "utf8"));
    const supplierRegistry = require("../lib/supplier/supplierRegistry.js");
    const researchIds = new Set(registry.suppliers.map((supplier) => supplier.id));
    expect(researchIds.size).toBe(85);
    expect(registry.suppliers.every((supplier) => supplier.verificationStatus === "PARTIALLY_VERIFIED")).toBe(true);
    for (const supplier of supplierRegistry.listSuppliers()) {
      expect(researchIds.has(supplier.id)).toBe(false);
      expect(supplier.canGoLive).toBe(false);
      expect(supplier.ordersEnabled).toBe(false);
    }
  });

  it("keeps the sales lock closed and live connection false", () => {
    const { getSafetySnapshot } = require("../lib/supplier/supplierSafetyGate.js");
    const snapshot = getSafetySnapshot("sup-041");
    expect(snapshot.canConnectLive).toBe(false);
    expect(snapshot.supplierOrdersBlocked).toBe(true);
    expect(snapshot.salesEnabled).not.toBe(true);
  });

  it("blocks a live import and an order at the safety gate", () => {
    const { assertSupplierOperation } = require("../lib/supplier/supplierSafetyGate.js");
    const live = assertSupplierOperation("import_live", { dryRun: false, supplierId: "sup-041" });
    const order = assertSupplierOperation("submit_order", { dryRun: true, supplierId: "sup-041" });
    expect(live.ok).toBe(false);
    expect(order.ok).toBe(false);
    expect(order.supplierOrdersBlocked).toBe(true);
  });

  it("refuses a base-adapter order", async () => {
    const { BaseSupplierAdapter } = require("../lib/supplier/baseAdapter.js");
    const adapter = new BaseSupplierAdapter({ id: "sup-041", name: "Libri research" });
    await expect(adapter.submitOrder()).rejects.toThrow(/BUZZARD_SALES_ENABLED=0/);
    expect(typeof adapter.cancelOrder).toBe("undefined");
    expect(typeof adapter.fetchShipments).toBe("undefined");
  });

  it("keeps Libri pending and BEHNCKE unapproved", () => {
    const decision = readFileSync(
      path.resolve("docs/catalog-expansion/b2b-supplier-research/LIBRI_APPROVAL_DECISION.md"),
      "utf8"
    );
    const questions = readFileSync(
      path.resolve("docs/catalog-expansion/b2b-supplier-research/BEHNCKE_DATANORM_QUESTIONS.md"),
      "utf8"
    );
    const registry = JSON.parse(readFileSync(registryPath, "utf8"));
    const behncke = registry.suppliers.find((supplier) => supplier.id === "sup-053");
    expect(decision).toContain("PENDING HUMAN APPROVAL");
    expect(questions).toContain("NOT A REQUEST");
    expect(behncke.dropshipping.status).toBe("NOT_AVAILABLE");
  });

  it("does not mark Phase 9 complete", () => {
    const criteria = readFileSync(
      path.resolve("docs/catalog-expansion/b2b-supplier-research/PHASE_9_ACCEPTANCE_CRITERIA.md"),
      "utf8"
    );
    const blockers = readFileSync(
      path.resolve("docs/catalog-expansion/b2b-supplier-research/PHASE_9_REMAINING_BLOCKERS.md"),
      "utf8"
    );
    expect(criteria).toContain("Phase 9 is not complete");
    expect(blockers).toContain("Phase 9 is not complete");
  });

  it("keeps the VAT default lines unchanged", () => {
    const validator = readFileSync(path.resolve("server/lib/productValidator.js"), "utf8");
    const catalog = readFileSync(path.resolve("server/lib/importPipeline.js"), "utf8");
    const checkout = readFileSync(path.resolve("server/lib/cartCheckout.js"), "utf8");
    const tax = readFileSync(path.resolve("server/lib/commerce/taxProvider.js"), "utf8");
    const core = readFileSync(path.resolve("server/lib/pim/productCore.js"), "utf8");
    expect(validator).toContain("const vatRate = input.vat_rate != null ? Number(input.vat_rate) : null;");
    expect(validator).not.toContain("const vatRate = input.vat_rate != null ? Number(input.vat_rate) : 19;");
    expect(catalog).toContain("vat_rate: base.vat_rate ?? null");
    expect(catalog).not.toContain("vat_rate: base.vat_rate || 19");
    expect(checkout).toContain("return taxProvider.getTaxRate(country);");
    expect(checkout).not.toContain('] || 19;');
    expect(tax).toContain('country = "DE"');
    expect(core).not.toContain("vat_rate");
    expect(core).not.toContain("supplier_purchase_amount");
  });

  it("reuses the three pipelines and does not persist a research supplier", async () => {
    const supplierSource = readFileSync(
      path.resolve("server/lib/supplier/supplierImportPipeline.js"),
      "utf8"
    );
    expect(supplierSource).toContain('require("../pim/importPipeline")');
    expect(supplierSource).not.toContain("importPipeline.runPipeline");
    expect(supplierSource).toContain("livePublish: false");

    const pipeline = require("../lib/supplier/supplierImportPipeline.js");
    const { buildIdempotencyKey } = require("../lib/supplier/supplierErrors.js");
    const collapsed = pipeline.normalizeRecordFields({
      supplier_sku: "P9-PRICE",
      name: "Price collapse",
      price: 12.5,
      currency: "EUR",
    });
    expect(collapsed.supplier_price).toEqual({ amount: 12.5, currency: "EUR" });

    const fingerprints = new Set();
    const dry = await pipeline.runSupplierImportPipeline("api-supplier-dry", {
      records: [LOCAL_RECORD, LOCAL_RECORD],
      knownFingerprints: fingerprints,
      limit: 2,
      skipDbDuplicateCheck: true,
    });
    expect(dry.dryRun).toBe(true);
    expect(dry.live).toBe(false);
    expect(dry.processed[1].duplicate.flagged).toBe(true);
    expect(dry.stages.map((stage) => stage.stage)).toEqual(
      expect.arrayContaining(["normalization", "validation", "duplicate_detection", "pim_staging"])
    );
    expect(dry.correlationId).toBe(
      buildIdempotencyKey({
        supplierId: "api-supplier-dry",
        action: "import",
        payload: { dryRun: true, limit: 2 },
      })
    );

    const missing = await pipeline.runSupplierImportPipeline("sup-041", {
      records: [LOCAL_RECORD],
      skipDbDuplicateCheck: true,
    });
    expect(missing.ok).toBe(false);
    expect(missing.error).toBe("unknown_supplier");
    expect(missing.dryRun).toBe(true);
    expect(missing.live).not.toBe(true);
    const acceptance = readFileSync(
      path.resolve("docs/catalog-expansion/b2b-supplier-research/PHASE_9_EXECUTABLE_ACCEPTANCE_TESTS.md"),
      "utf8"
    );
    expect(acceptance).toContain("NOT_A_SUPPLIER_INTEGRATION");
  });
});
