import { describe, it, expect } from "vitest";
import { createRequire } from "node:module";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

const require = createRequire(import.meta.url);
const Database = require("better-sqlite3");
const schema = require("../lib/pricing/isolatedOfferSchema.js");
const harness = require("../lib/supplier/sandboxIntegrationHarness.js");
const flow = require("../lib/supplier/sandboxPimOfferFlow.js");

const registry = JSON.parse(readFileSync(
  path.resolve("docs/catalog-expansion/b2b-supplier-research/SUPPLIER_REGISTRY.json"),
  "utf8"
));
const researchSupplierIds = registry.suppliers.map((supplier) => supplier.id);

function seed(db) {
  flow.insertShelfProduct(db, {
    id: "prod-1",
    sku: "BUZ-1",
    ean: "4006381333931",
    title: "Shelf item",
    price: 49,
    currency: "EUR",
  });
}

describe("Batch 20 sandbox integration", () => {
  it("runs authorization through market resolution without changing the shelf price", () => {
    const db = harness.createMemoryCatalog();
    seed(db);
    const first = harness.runSandboxSequence(db, {
      sandboxAuthorization: true,
      supplierId: "mock",
      researchSupplierIds,
      knownLiveSupplierIds: ["mock"],
      authorizedSupplierIds: ["mock", "sandbox-b"],
      idempotencyKey: "seq-eur",
      record: {
        supplierSku: "A-1",
        ean: "4006381333931",
        purchaseAmount: 20,
        purchaseCurrency: "EUR",
        priceBasis: "UNKNOWN",
        price: 5,
      },
      market: {
        country: "DE",
        knownCountries: ["DE", "AT"],
        fractionTable: { DE: 0.19, AT: 0.2 },
        retailAmount: 49,
        retailCurrency: "EUR",
        calculatedAt: "2026-12-03T21:30:00+01:00",
      },
    });
    const second = harness.runSandboxSequence(db, {
      sandboxAuthorization: true,
      supplierId: "sandbox-b",
      researchSupplierIds,
      authorizedSupplierIds: ["mock", "sandbox-b"],
      idempotencyKey: "seq-usd",
      record: {
        supplierSku: "B-9",
        ean: "4006381333931",
        purchaseAmount: 22,
        purchaseCurrency: "USD",
        priceBasis: "NET",
        recommendedAmount: 48,
        recommendedCurrency: "EUR",
      },
      market: {
        country: "AT",
        knownCountries: ["DE", "AT"],
        fractionTable: { DE: 0.19, AT: 0.2 },
        retailAmount: 49,
        retailCurrency: "EUR",
        calculatedAt: "2026-12-03T21:30:00+01:00",
      },
    });
    expect(first.productionPipelinesInvoked).toBe(false);
    expect(first.steps.map((step) => step.step)).toEqual([
      "supplier_authorization",
      "validation",
      "normalization",
      "product_matching",
      "pim_staging",
      "supplier_offer_persistence",
      "market_price_resolution",
    ]);
    expect(first.market.vat_status).toBe("KNOWN");
    expect(first.market.vat_rate).toBe(19);
    expect(second.market.vat_rate).toBe(20);
    expect(second.imported.currencyMismatch).toBe(true);
    const offers = db.prepare("SELECT supplier_id, purchase_amount, purchase_currency FROM supplier_offers ORDER BY purchase_amount").all();
    expect(offers).toEqual([
      { supplier_id: "mock", purchase_amount: 20, purchase_currency: "EUR" },
      { supplier_id: "sandbox-b", purchase_amount: 22, purchase_currency: "USD" },
    ]);
    expect(db.prepare("SELECT price, currency, purchase_price FROM pim_core_products").get()).toEqual({
      price: 49,
      currency: "EUR",
      purchase_price: null,
    });
    const repeat = flow.runSandboxOfferImport(db, {
      sandboxAuthorization: true,
      supplierId: "mock",
      researchSupplierIds,
      authorizedSupplierIds: ["mock"],
      idempotencyKey: "seq-eur",
      record: { supplierSku: "A-1", ean: "4006381333931", purchaseAmount: 99, purchaseCurrency: "EUR" },
    });
    expect(repeat.idempotent).toBe(true);
    expect(repeat.correlationId).toBe(first.correlationId);
    expect(db.prepare("SELECT purchase_amount FROM supplier_offers WHERE supplier_sku = 'A-1'").get().purchase_amount).toBe(20);
  });

  it("keeps VAT states distinct and blocks research and unknown suppliers", () => {
    const db = harness.createMemoryCatalog();
    seed(db);
    schema.applyIsolatedOfferSchema(db, { isolated: true });
    const unknownVat = harness.runSandboxSequence(db, {
      sandboxAuthorization: true,
      supplierId: "mock",
      authorizedSupplierIds: ["mock"],
      idempotencyKey: "vat-unknown",
      record: { supplierSku: "A-1", ean: "4006381333931", purchaseAmount: 20, purchaseCurrency: "EUR" },
      market: { country: "DE", vatStatus: "UNKNOWN", retailAmount: 49, retailCurrency: "EUR" },
    });
    expect(unknownVat.market.vat_status).toBe("UNKNOWN");
    expect(unknownVat.market.vat_rate).toBeNull();
    const zero = harness.runSandboxSequence(db, {
      sandboxAuthorization: true,
      supplierId: "mock",
      authorizedSupplierIds: ["mock"],
      idempotencyKey: "vat-zero-offer",
      record: { supplierSku: "A-2", ean: "4006381333931", purchaseAmount: 21, purchaseCurrency: "EUR" },
      market: { country: "AT", vatStatus: "KNOWN", vatRate: 0, retailAmount: 49, retailCurrency: "EUR" },
    });
    expect(zero.market.vat_status).toBe("KNOWN");
    expect(zero.market.vat_rate).toBe(0);
    const exempt = harness.runSandboxSequence(db, {
      sandboxAuthorization: true,
      supplierId: "mock",
      authorizedSupplierIds: ["mock"],
      idempotencyKey: "vat-exempt-offer",
      record: { supplierSku: "A-3", ean: "4006381333931", purchaseAmount: 22, purchaseCurrency: "EUR" },
      market: { country: "FR", vatStatus: "EXEMPT", exemptEvidence: true, retailAmount: 49, retailCurrency: "EUR" },
    });
    expect(exempt.market.vat_status).toBe("EXEMPT");
    expect(exempt.market.vat_rate).toBeNull();
    const missingEvidence = harness.runSandboxSequence(db, {
      sandboxAuthorization: true,
      supplierId: "mock",
      authorizedSupplierIds: ["mock"],
      idempotencyKey: "vat-exempt-missing",
      record: { supplierSku: "A-4", ean: "4006381333931", purchaseAmount: 23, purchaseCurrency: "EUR" },
      market: { country: "NL", vatStatus: "EXEMPT", retailAmount: 49, retailCurrency: "EUR" },
    });
    expect(missingEvidence.marketError).toBe("exempt_evidence_required");
    expect(researchSupplierIds).toHaveLength(85);
    expect(flow.runSandboxOfferImport(db, {
      sandboxAuthorization: true,
      supplierId: "SUP-041",
      researchSupplierIds,
      authorizedSupplierIds: ["SUP-041"],
      idempotencyKey: "upper",
      record: { supplierSku: "X", ean: "4006381333931", purchaseAmount: 1, purchaseCurrency: "EUR" },
    }).error).toBe("research_supplier_rejected");
    expect(flow.runSandboxOfferImport(db, {
      sandboxAuthorization: true,
      supplierId: "not-real",
      researchSupplierIds,
      authorizedSupplierIds: [],
      idempotencyKey: "missing-supplier",
      record: {},
    }).error).toBe("unknown_supplier");
  });

  it("recovers a failed import and rejects an ambiguous EAN without a partial offer", () => {
    const db = harness.createMemoryCatalog();
    seed(db);
    flow.insertShelfProduct(db, {
      id: "prod-dup",
      sku: "BUZ-DUP",
      ean: "4006381333931",
      title: "Duplicate code",
      price: 40,
      currency: "EUR",
    });
    schema.applyIsolatedOfferSchema(db, { isolated: true });
    const failed = flow.runSandboxOfferImport(db, {
      sandboxAuthorization: true,
      supplierId: "mock",
      authorizedSupplierIds: ["mock"],
      idempotencyKey: "again",
      record: { simulateFailure: true },
    });
    expect(failed.persisted).toBe(false);
    const recovered = flow.runSandboxOfferImport(db, {
      sandboxAuthorization: true,
      supplierId: "mock",
      authorizedSupplierIds: ["mock"],
      idempotencyKey: "again",
      record: { supplierSku: "A-1", ean: "4006381333931", purchaseAmount: 20, purchaseCurrency: "EUR" },
    });
    expect(recovered.error).toBe("ambiguous_ean");
    expect(db.prepare("SELECT COUNT(*) AS n FROM supplier_offers").get().n).toBe(0);
    expect(db.prepare("SELECT price FROM pim_core_products WHERE id = 'prod-1'").get().price).toBe(49);
    const badCurrency = flow.runSandboxOfferImport(db, {
      sandboxAuthorization: true,
      supplierId: "mock",
      authorizedSupplierIds: ["mock"],
      idempotencyKey: "bad-rec",
      record: {
        supplierSku: "A-9",
        ean: "4006381333000",
        purchaseAmount: 10,
        purchaseCurrency: "EUR",
        recommendedCurrency: "EURO",
      },
    });
    expect(badCurrency.error).toBe("invalid_currency");
    expect(db.prepare("SELECT COUNT(*) AS n FROM supplier_offers").get().n).toBe(0);
  });

  it("rolls back a failed migration and refuses the live catalog path", () => {
    const db = new Database(":memory:");
    db.exec("CREATE VIEW sandbox_idempotency AS SELECT 1 AS idempotency_key");
    expect(() => schema.applyIsolatedOfferSchema(db, { isolated: true })).toThrow();
    for (const name of ["supplier_offers", "market_prices", "vat_overrides", "sandbox_offer_stage", "sandbox_import_audit", "sandbox_offer_revisions"]) {
      expect(db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?").get(name)).toBeUndefined();
    }
    expect(() => harness.assertDisposable({ name: schema.liveCatalogPath() })).toThrow(/live_database_refused/);
    expect(() => harness.assertDisposable({ name: path.resolve("server/data/other.db") })).toThrow(/disposable_path_required/);

    const directory = mkdtempSync(path.join(os.tmpdir(), "buzzard-batch20-"));
    const file = path.join(directory, "sandbox.db");
    const fileDb = new Database(file);
    schema.applyIsolatedOfferSchema(fileDb, { isolated: true });
    schema.applyIsolatedOfferSchema(fileDb, { isolated: true });
    fileDb.close();
    rmSync(directory, { recursive: true, force: true });
    expect(path.resolve(file)).not.toBe(schema.liveCatalogPath());

    const harnessSource = readFileSync(path.resolve("server/lib/supplier/sandboxIntegrationHarness.js"), "utf8");
    const dbSource = readFileSync(path.resolve("server/lib/db.js"), "utf8");
    expect(harnessSource).not.toContain("importPipeline");
    expect(harnessSource).not.toContain("lib/db");
    expect(dbSource).not.toContain("supplier_offers");
  });
});
