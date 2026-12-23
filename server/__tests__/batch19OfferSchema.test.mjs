import { describe, it, expect } from "vitest";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import path from "node:path";

const require = createRequire(import.meta.url);
const Database = require("better-sqlite3");
const schema = require("../lib/pricing/isolatedOfferSchema.js");
const market = require("../lib/pricing/isolatedMarketPrices.js");
const flow = require("../lib/supplier/sandboxPimOfferFlow.js");

const registry = JSON.parse(readFileSync(
  path.resolve("docs/catalog-expansion/b2b-supplier-research/SUPPLIER_REGISTRY.json"),
  "utf8"
));
const researchSupplierIds = registry.suppliers.map((supplier) => supplier.id);
const knownLiveSupplierIds = ["mock", "api-supplier-dry", "xml-supplier-dry", "csv-supplier-dry", "REAL-WHOLESALER-001"];

function openCatalog() {
  const db = new Database(":memory:");
  db.exec(`
    CREATE TABLE pim_core_products (
      id TEXT PRIMARY KEY,
      sku TEXT NOT NULL,
      ean TEXT,
      gtin TEXT,
      mpn TEXT,
      manufacturer TEXT,
      title TEXT,
      price REAL DEFAULT 0,
      currency TEXT DEFAULT 'EUR',
      purchase_price REAL
    );
    CREATE TABLE products (
      id INTEGER PRIMARY KEY,
      sku TEXT,
      price_eur REAL NOT NULL,
      supplier_cost_eur REAL DEFAULT 0
    );
  `);
  db.prepare("INSERT INTO products(id, sku, price_eur, supplier_cost_eur) VALUES (1, 'LEGACY', 12, 0)").run();
  flow.insertShelfProduct(db, {
    id: "prod-1",
    sku: "BUZ-1",
    ean: "4006381333931",
    title: "Shelf item",
    price: 49,
    currency: "EUR",
  });
  schema.applyIsolatedOfferSchema(db, { isolated: true });
  return db;
}

function importOffer(db, record, extra = {}) {
  return flow.runSandboxOfferImport(db, {
    sandboxAuthorization: true,
    supplierId: "mock",
    researchSupplierIds,
    knownLiveSupplierIds,
    authorizedSupplierIds: ["mock"],
    idempotencyKey: extra.idempotencyKey || `key-${record.supplierSku}-${record.purchaseAmount}`,
    record,
    ...extra,
  });
}

describe("Batch 19 isolated offer schema", () => {
  it("refuses the live catalog and a table that already has a different shape", () => {
    expect(() => schema.applyIsolatedOfferSchema(
      { name: schema.liveCatalogPath() },
      { isolated: true }
    )).toThrow(/live_database_refused/);
    expect(() => schema.applyIsolatedOfferSchema(new Database(":memory:"), {})).toThrow(/isolated_flag_required/);

    const db = new Database(":memory:");
    db.exec("CREATE TABLE supplier_offers (id TEXT)");
    expect(() => schema.applyIsolatedOfferSchema(db, { isolated: true })).toThrow(/schema_mismatch/);
    const columns = db.prepare("PRAGMA table_info(supplier_offers)").all().map((column) => column.name);
    expect(columns).toEqual(["id"]);
    expect(db.prepare("SELECT name FROM sqlite_master WHERE name = 'market_prices'").get()).toBeUndefined();
  });

  it("keeps product ids, prices, and the unused purchase price through apply and rollback", () => {
    const db = openCatalog();
    const before = schema.snapshotProductPrices(db);
    const second = schema.applyIsolatedOfferSchema(db, { isolated: true });
    expect(second.after).toEqual(before);
    expect(before.pim_core_products[0].price).toBe(49);
    expect(before.pim_core_products[0].purchase_price).toBeNull();
    expect(before.products[0].supplier_cost_eur).toBe(0);

    importOffer(db, {
      supplierSku: "A-1",
      ean: "4006381333931",
      purchaseAmount: 20,
      purchaseCurrency: "EUR",
    });
    expect(() => schema.rollbackIsolatedOfferSchema(db, { isolated: true })).toThrow(/rollback_refused_nonempty/);
    const rolled = schema.rollbackIsolatedOfferSchema(db, { isolated: true, discardSandboxRows: true });
    expect(rolled.after.pim_core_products[0].price).toBe(49);
    expect(db.prepare("SELECT name FROM sqlite_master WHERE name = 'supplier_offers'").get()).toBeUndefined();
  });

  it("stores two offers and two markets without changing the 49 EUR shelf price", () => {
    const db = openCatalog();
    const first = importOffer(db, {
      supplierSku: "A-1",
      ean: "4006381333931",
      purchaseAmount: 20,
      purchaseCurrency: "EUR",
      priceBasis: "UNKNOWN",
      price: 5,
    });
    const second = importOffer(db, {
      supplierSku: "B-9",
      ean: "4006381333931",
      purchaseAmount: 22,
      purchaseCurrency: "EUR",
      priceBasis: "NET",
      recommendedAmount: 48,
      recommendedCurrency: "EUR",
    }, { supplierId: "sandbox-b", authorizedSupplierIds: ["mock", "sandbox-b"], idempotencyKey: "offer-b" });
    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);
    expect(db.prepare("SELECT purchase_amount FROM supplier_offers ORDER BY purchase_amount").all())
      .toEqual([{ purchase_amount: 20 }, { purchase_amount: 22 }]);
    expect(db.prepare("SELECT price, purchase_price FROM pim_core_products").get()).toEqual({
      price: 49,
      purchase_price: null,
    });
    expect(db.prepare("SELECT purchase_amount FROM supplier_offers WHERE supplier_sku = 'A-1'").get().purchase_amount).toBe(20);

    const de = market.resolveCountryVat({ DE: 0.19, AT: 0.2 }, "DE");
    const at = market.resolveCountryVat({ DE: 0.19, AT: 0.2 }, "AT");
    market.saveMarketPrice(db, {
      productId: "prod-1",
      country: "DE",
      knownCountries: ["DE", "AT"],
      retailAmount: 49,
      retailCurrency: "EUR",
      vatStatus: "KNOWN",
      vatRate: de.vatRate,
      vatSource: "fraction_to_percent",
    });
    market.saveMarketPrice(db, {
      productId: "prod-1",
      country: "AT",
      knownCountries: ["DE", "AT"],
      retailAmount: 49,
      retailCurrency: "EUR",
      vatStatus: "KNOWN",
      vatRate: at.vatRate,
      vatSource: "fraction_to_percent",
    });
    expect(de.vatRate).toBe(19);
    expect(at.vatRate).toBe(20);
    expect(db.prepare("SELECT price FROM pim_core_products").get().price).toBe(49);
  });

  it("keeps unknown, zero, and exempt VAT distinct and blocks bad countries", () => {
    const db = openCatalog();
    market.saveMarketPrice(db, {
      productId: "prod-1", country: "DE", vatStatus: "UNKNOWN", retailAmount: 49, retailCurrency: "EUR",
    });
    market.saveMarketPrice(db, {
      productId: "prod-1", country: "AT", vatStatus: "KNOWN", vatRate: 0, retailAmount: 49, retailCurrency: "EUR",
    });
    market.saveMarketPrice(db, {
      productId: "prod-1", country: "FR", vatStatus: "EXEMPT", exemptEvidence: true, retailAmount: 49, retailCurrency: "EUR",
    });
    const rows = db.prepare("SELECT country_code, vat_status, vat_rate FROM market_prices ORDER BY country_code").all();
    expect(rows).toEqual([
      { country_code: "AT", vat_status: "KNOWN", vat_rate: 0 },
      { country_code: "DE", vat_status: "UNKNOWN", vat_rate: null },
      { country_code: "FR", vat_status: "EXEMPT", vat_rate: null },
    ]);
    expect(() => market.saveMarketPrice(db, {
      productId: "prod-1", country: "FR", vatStatus: "EXEMPT", retailAmount: 49,
    })).toThrow(/exempt_evidence_required/);
    expect(() => market.saveMarketPrice(db, {
      productId: "prod-1", country: "DE", vatStatus: "KNOWN", retailAmount: 49,
    })).toThrow(/invalid_rate/);
    expect(() => market.saveMarketPrice(db, {
      productId: "prod-1", country: "DE", vatStatus: "KNOWN", vatRate: "19",
    })).toThrow(/invalid_rate/);
    expect(() => market.saveMarketPrice(db, {
      productId: "prod-1", country: "", vatStatus: "UNKNOWN",
    })).toThrow(/empty_country/);
    expect(() => market.saveMarketPrice(db, {
      productId: "prod-1", country: "SE", knownCountries: ["DE", "AT"], vatStatus: "KNOWN", vatRate: 25,
    })).toThrow(/unknown_country/);
    expect(market.resolveCountryVat({ DE: 0.19 }, "SE")).toEqual({ ok: false, code: "unknown_country", country: "SE" });
    expect(market.resolveCountryVat({ DE: 0.19 }, "").code).toBe("empty_country");
    expect(db.prepare("SELECT COUNT(*) AS n FROM market_prices WHERE country_code = 'SE'").get().n).toBe(0);

    const override = market.recordVatOverride(db, {
      productId: "prod-1",
      country: "DE",
      actorId: "person-1",
      oldValue: { vatStatus: "UNKNOWN", vatRate: null },
      newValue: { vatStatus: "KNOWN", vatRate: 19 },
      changedAt: "2026-12-03T21:00:00+01:00",
      reason: "Checked the tax table",
    });
    expect(override.actor_id).toBe("person-1");
    expect(override.reason).toBe("Checked the tax table");
    expect(db.prepare("SELECT price FROM pim_core_products").get().price).toBe(49);
  });

  it("matches supplier SKU and shared EAN, and sends names and brand-MPN to review", () => {
    const db = openCatalog();
    flow.insertShelfProduct(db, {
      id: "prod-2",
      sku: "BUZ-2",
      ean: "4006381333999",
      manufacturer: "Reckmann",
      mpn: "RM-1",
      title: "Brake pad",
      price: 10,
      currency: "EUR",
    });
    flow.insertShelfProduct(db, {
      id: "prod-3",
      sku: "BUZ-3",
      ean: "4006381333888",
      title: "Brake pads",
      price: 11,
      currency: "EUR",
    });
    const updated = importOffer(db, {
      supplierSku: "A-1",
      ean: "4006381333931",
      purchaseAmount: 21,
      purchaseCurrency: "EUR",
    }, { idempotencyKey: "sku-update" });
    expect(updated.matchedBy).toBe("ean");
    const again = importOffer(db, {
      supplierSku: "A-1",
      ean: "4006381333931",
      purchaseAmount: 23,
      purchaseCurrency: "EUR",
    }, {
      idempotencyKey: "sku-update-2",
      updateOffer: true,
      expectedPurchaseAmount: 21,
      expectedPurchaseCurrency: "EUR",
    });
    expect(again.matchedBy).toBe("supplier_sku");
    expect(again.action).toBe("updated");
    expect(db.prepare("SELECT COUNT(*) AS n FROM supplier_offers").get().n).toBe(1);
    expect(db.prepare("SELECT purchase_amount FROM supplier_offers").get().purchase_amount).toBe(23);
    expect(db.prepare("SELECT purchase_amount FROM sandbox_offer_revisions WHERE version = 1").get().purchase_amount).toBe(21);

    const otherCurrency = importOffer(db, {
      supplierSku: "USD-1",
      ean: "4006381333931",
      purchaseAmount: 18,
      purchaseCurrency: "USD",
    }, { supplierId: "sandbox-b", authorizedSupplierIds: ["mock", "sandbox-b"], idempotencyKey: "usd" });
    expect(otherCurrency.currencyMismatch).toBe(true);
    expect(otherCurrency.productId).toBe("prod-1");
    expect(db.prepare("SELECT price, currency FROM pim_core_products WHERE id = 'prod-1'").get()).toEqual({
      price: 49,
      currency: "EUR",
    });

    const byName = importOffer(db, { name: "Brake pads", purchaseAmount: 4, purchaseCurrency: "EUR" }, { idempotencyKey: "name" });
    expect(byName.error).toBe("missing_identifier");
    const byMpn = importOffer(db, {
      brand: "Reckmann",
      mpn: "RM-1",
      purchaseAmount: 4,
      purchaseCurrency: "EUR",
    }, { idempotencyKey: "mpn" });
    expect(byMpn.error).toBe("candidate_brand_mpn");
    expect(byMpn.candidates).toEqual([{ id: "prod-2", sku: "BUZ-2" }]);
    expect(db.prepare("SELECT price FROM pim_core_products WHERE id = 'prod-2'").get().price).toBe(10);

    const conflict = importOffer(db, {
      supplierSku: "A-1",
      ean: "4006381333999",
      purchaseAmount: 9,
      purchaseCurrency: "EUR",
    }, { idempotencyKey: "conflict" });
    expect(conflict.error).toBe("conflicting_identifiers");
    expect(db.prepare("SELECT product_id FROM supplier_offers WHERE supplier_sku = 'A-1'").get().product_id).toBe("prod-1");
  });

  it("rejects research ids, unknown suppliers, bad currency, and a repeated key", () => {
    const db = openCatalog();
    expect(researchSupplierIds).toHaveLength(85);
    for (const supplierId of researchSupplierIds) {
      const rejected = flow.runSandboxOfferImport(db, {
        sandboxAuthorization: true,
        supplierId,
        researchSupplierIds,
        knownLiveSupplierIds,
        authorizedSupplierIds: [supplierId],
        idempotencyKey: supplierId,
        record: { supplierSku: "A-1", ean: "4006381333931", purchaseAmount: 1, purchaseCurrency: "EUR" },
      });
      expect(rejected.error).toBe("research_supplier_rejected");
    }
    expect(flow.runSandboxOfferImport(db, {
      sandboxAuthorization: false,
      supplierId: "mock",
      knownLiveSupplierIds,
      authorizedSupplierIds: ["mock"],
      idempotencyKey: "locked",
      record: {},
    }).error).toBe("sandbox_authorization_required");
    expect(flow.runSandboxOfferImport(db, {
      sandboxAuthorization: true,
      supplierId: "mock",
      knownLiveSupplierIds,
      authorizedSupplierIds: [],
      idempotencyKey: "unauth",
      record: {},
    }).error).toBe("supplier_not_authorized");
    expect(importOffer(db, {
      supplierSku: "A-1", ean: "4006381333931", purchaseAmount: 1, purchaseCurrency: "EUR",
    }, { supplierId: "not-a-supplier", authorizedSupplierIds: [], idempotencyKey: "unknown" }).error).toBe("unknown_supplier");
    expect(importOffer(db, {
      supplierSku: "A-1", ean: "4006381333931", purchaseAmount: 1, purchaseCurrency: "EURO",
    }, { idempotencyKey: "bad-currency" }).error).toBe("invalid_currency");

    const first = importOffer(db, {
      supplierSku: "A-1", ean: "4006381333931", purchaseAmount: 20, purchaseCurrency: "EUR",
    }, { idempotencyKey: "same-key" });
    const repeat = importOffer(db, {
      supplierSku: "A-1", ean: "4006381333931", purchaseAmount: 99, purchaseCurrency: "EUR",
    }, { idempotencyKey: "same-key" });
    expect(first.ok).toBe(true);
    expect(repeat.idempotent).toBe(true);
    expect(db.prepare("SELECT purchase_amount FROM supplier_offers").get().purchase_amount).toBe(20);

    const failed = importOffer(db, { simulateFailure: true }, { idempotencyKey: "fail" });
    expect(failed.error).toBe("import_failed");
    expect(failed.persisted).toBe(false);
    const recovered = importOffer(db, {
      supplierSku: "A-1", ean: "4006381333931", purchaseAmount: 21, purchaseCurrency: "EUR",
    }, {
      idempotencyKey: "recover",
      updateOffer: true,
      expectedPurchaseAmount: 20,
      expectedPurchaseCurrency: "EUR",
    });
    expect(recovered.ok).toBe(true);
    expect(recovered.action).toBe("updated");
    expect(db.prepare("SELECT purchase_amount FROM supplier_offers").get().purchase_amount).toBe(21);
    expect(db.prepare("SELECT purchase_amount FROM sandbox_offer_revisions WHERE version = 1").get().purchase_amount).toBe(20);
    expect(db.prepare("SELECT price FROM pim_core_products").get().price).toBe(49);
    expect(recovered.productionPipelinesInvoked).toBe(false);
  });

  it("leaves production VAT, checkout, and pipeline wiring unchanged", () => {
    const root = path.resolve("server");
    const dbSource = readFileSync(path.join(root, "lib/db.js"), "utf8");
    const core = readFileSync(path.join(root, "lib/pim/productCore.js"), "utf8");
    const supplier = readFileSync(path.join(root, "lib/supplier/supplierImportPipeline.js"), "utf8");
    const pim = readFileSync(path.join(root, "lib/pim/importPipeline.js"), "utf8");
    expect(dbSource).not.toContain("supplier_offers");
    expect(dbSource).not.toContain("market_prices");
    expect(core).toContain("Number(input.price) || 0");
    expect(core).not.toContain("vat_rate");
    expect(supplier).not.toContain("importPipeline.runPipeline");
    expect(supplier).toContain('require("../pim/importPipeline")');
    expect(pim).toContain("productCore.createProduct");
    expect(readFileSync(path.join(root, "lib/importPipeline.js"), "utf8")).toContain("vat_rate: base.vat_rate ?? null");
    expect(readFileSync(path.join(root, "lib/importPipeline.js"), "utf8")).not.toContain("vat_rate: base.vat_rate || 19");
    expect(readFileSync(path.join(root, "lib/cartCheckout.js"), "utf8")).toContain('country || "DE"');
    expect(readFileSync(path.join(root, "lib/commerce/taxProvider.js"), "utf8")).toContain('country = "DE"');
  });
});
