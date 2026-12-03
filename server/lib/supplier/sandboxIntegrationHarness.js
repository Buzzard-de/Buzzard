/**
 * Disposable sandbox sequence for Batch 20.
 * Opens only :memory: or a file under the OS temp directory.
 * Does not import the shared catalog module and does not call the PIM writer.
 */
const os = require("os");
const path = require("path");
const Database = require("better-sqlite3");
const schema = require("../pricing/isolatedOfferSchema");
const market = require("../pricing/isolatedMarketPrices");
const flow = require("./sandboxPimOfferFlow");

function assertDisposable(db) {
  const name = String(db?.name || "");
  if (name === ":memory:") return;
  const resolved = path.resolve(name);
  if (resolved === schema.liveCatalogPath()) {
    const error = new Error("live_database_refused");
    error.code = "live_database_refused";
    throw error;
  }
  const tempRoot = path.resolve(os.tmpdir());
  if (resolved !== tempRoot && !resolved.startsWith(`${tempRoot}${path.sep}`)) {
    const error = new Error("disposable_path_required");
    error.code = "disposable_path_required";
    throw error;
  }
}

function createMemoryCatalog() {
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
      price REAL,
      currency TEXT,
      purchase_price REAL
    );
    CREATE TABLE products (
      id INTEGER PRIMARY KEY,
      sku TEXT,
      price_eur REAL NOT NULL,
      supplier_cost_eur REAL
    );
  `);
  return db;
}

function runSandboxSequence(db, options) {
  assertDisposable(db);
  if (options.sandboxAuthorization !== true) {
    return { ok: false, error: "sandbox_authorization_required", productionPipelinesInvoked: false, steps: [] };
  }
  const applied = schema.applyIsolatedOfferSchema(db, { isolated: true });
  const imported = flow.runSandboxOfferImport(db, options);
  const steps = [
    { step: "supplier_authorization", status: imported.error === "sandbox_authorization_required" ? "FAIL" : "PASS" },
    { step: "validation", status: imported.error === "invalid_price" || imported.error === "invalid_currency" || imported.error === "invalid_price_basis" ? "FAIL" : "PASS" },
    { step: "normalization", status: imported.error === "invalid_price" || imported.error === "invalid_currency" ? "FAIL" : "PASS" },
    { step: "product_matching", status: imported.ok ? "PASS" : imported.review ? "REVIEW" : "FAIL" },
    { step: "pim_staging", status: imported.persisted ? "STAGED" : "NOT_STAGED" },
    { step: "supplier_offer_persistence", status: imported.persisted ? "PASS" : "SKIPPED" },
  ];
  let marketRow = null;
  let marketError = null;
  if (imported.ok && options.market) {
    try {
      const vat = options.market.fractionTable
        ? market.resolveCountryVat(options.market.fractionTable, options.market.country)
        : { ok: true, vatStatus: options.market.vatStatus, vatRate: options.market.vatRate, basis: options.market.basis || null };
      if (!vat.ok) {
        marketError = vat.code;
        steps.push({ step: "market_price_resolution", status: "FAIL", error: vat.code, country: vat.country || null });
      } else {
        marketRow = market.saveMarketPrice(db, {
          productId: imported.productId,
          country: options.market.country,
          knownCountries: options.market.knownCountries,
          retailAmount: options.market.retailAmount,
          retailCurrency: options.market.retailCurrency,
          vatStatus: vat.vatStatus,
          vatRate: vat.vatStatus === "KNOWN" ? vat.vatRate : null,
          vatSource: vat.basis || options.market.vatSource || null,
          exemptEvidence: options.market.exemptEvidence,
          calculatedAt: options.market.calculatedAt,
        });
        steps.push({ step: "market_price_resolution", status: "PASS" });
      }
    } catch (error) {
      marketError = error.code || "market_failed";
      steps.push({ step: "market_price_resolution", status: "FAIL", error: marketError });
    }
  } else {
    steps.push({ step: "market_price_resolution", status: "SKIPPED" });
  }
  return {
    ok: imported.ok === true && !marketError,
    applied,
    imported,
    market: marketRow,
    marketError,
    steps,
    productionPipelinesInvoked: false,
    correlationId: imported.correlationId || null,
  };
}

module.exports = {
  assertDisposable,
  createMemoryCatalog,
  runSandboxSequence,
};
