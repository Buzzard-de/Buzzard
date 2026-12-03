/**
 * Isolated supplier-offer schema for Batch 19.
 * Not required by server/lib/db.js. Refuses the live catalog file.
 * CREATE TABLE IF NOT EXISTS does not change an existing table; a column
 * mismatch fails closed instead of running ALTER TABLE.
 */
const path = require("path");

const NEW_TABLES = Object.freeze([
  "supplier_offers",
  "market_prices",
  "vat_overrides",
  "sandbox_offer_stage",
  "sandbox_import_audit",
  "sandbox_idempotency",
]);

const EXPECTED_COLUMNS = Object.freeze({
  supplier_offers: [
    "id", "product_id", "supplier_id", "supplier_sku", "purchase_amount", "purchase_currency",
    "price_basis", "recommended_amount", "recommended_currency", "source", "recorded_at", "offer_status",
  ],
  market_prices: [
    "id", "product_id", "country_code", "retail_amount", "retail_currency",
    "vat_status", "vat_rate", "vat_source", "calculated_at",
  ],
  vat_overrides: [
    "id", "product_id", "country_code", "old_value_json", "new_value_json",
    "actor_id", "changed_at", "reason",
  ],
  sandbox_offer_stage: ["id", "idempotency_key", "payload_json", "status", "created_at"],
  sandbox_import_audit: ["id", "correlation_id", "idempotency_key", "supplier_id", "result", "detail_json", "created_at"],
  sandbox_idempotency: ["idempotency_key", "result_json", "created_at"],
});

const CREATE_SQL = Object.freeze({
  supplier_offers: `
    CREATE TABLE supplier_offers (
      id TEXT PRIMARY KEY,
      product_id TEXT,
      supplier_id TEXT NOT NULL,
      supplier_sku TEXT NOT NULL,
      purchase_amount REAL,
      purchase_currency TEXT,
      price_basis TEXT NOT NULL DEFAULT 'UNKNOWN' CHECK (price_basis IN ('NET','GROSS','UNKNOWN')),
      recommended_amount REAL,
      recommended_currency TEXT,
      source TEXT,
      recorded_at TEXT,
      offer_status TEXT NOT NULL DEFAULT 'STAGED' CHECK (offer_status IN ('STAGED','ACTIVE','REJECTED','REVIEW')),
      UNIQUE (supplier_id, supplier_sku)
    )`,
  market_prices: `
    CREATE TABLE market_prices (
      id TEXT PRIMARY KEY,
      product_id TEXT NOT NULL,
      country_code TEXT NOT NULL,
      retail_amount REAL,
      retail_currency TEXT,
      vat_status TEXT NOT NULL DEFAULT 'UNKNOWN' CHECK (vat_status IN ('KNOWN','UNKNOWN','EXEMPT')),
      vat_rate REAL,
      vat_source TEXT,
      calculated_at TEXT,
      UNIQUE (product_id, country_code)
    )`,
  vat_overrides: `
    CREATE TABLE vat_overrides (
      id TEXT PRIMARY KEY,
      product_id TEXT NOT NULL,
      country_code TEXT NOT NULL,
      old_value_json TEXT NOT NULL,
      new_value_json TEXT NOT NULL,
      actor_id TEXT NOT NULL,
      changed_at TEXT NOT NULL,
      reason TEXT NOT NULL
    )`,
  sandbox_offer_stage: `
    CREATE TABLE sandbox_offer_stage (
      id TEXT PRIMARY KEY,
      idempotency_key TEXT,
      payload_json TEXT NOT NULL,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL
    )`,
  sandbox_import_audit: `
    CREATE TABLE sandbox_import_audit (
      id TEXT PRIMARY KEY,
      correlation_id TEXT NOT NULL,
      idempotency_key TEXT,
      supplier_id TEXT,
      result TEXT NOT NULL,
      detail_json TEXT,
      created_at TEXT NOT NULL
    )`,
  sandbox_idempotency: `
    CREATE TABLE sandbox_idempotency (
      idempotency_key TEXT PRIMARY KEY,
      result_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    )`,
});

function liveCatalogPath() {
  return path.resolve(path.join(__dirname, "..", "..", "data", "buzzard.db"));
}

function assertIsolated(db, options) {
  if (options.isolated !== true) {
    const error = new Error("isolated_flag_required");
    error.code = "isolated_flag_required";
    throw error;
  }
  const name = String(db?.name || "");
  if (!name) {
    const error = new Error("database_name_required");
    error.code = "database_name_required";
    throw error;
  }
  if (name === ":memory:") return;
  const resolved = path.resolve(name);
  if (resolved === liveCatalogPath()) {
    const error = new Error("live_database_refused");
    error.code = "live_database_refused";
    throw error;
  }
}

function tableColumns(db, table) {
  if (!NEW_TABLES.includes(table)) {
    const error = new Error("unknown_table");
    error.code = "unknown_table";
    throw error;
  }
  const exists = db.prepare(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?"
  ).get(table);
  if (!exists) return null;
  return db.prepare(`PRAGMA table_info(${table})`).all().map((column) => column.name);
}

function sameColumns(actual, expected) {
  return actual.length === expected.length && expected.every((name, index) => actual[index] === name);
}

function tableExists(db, table) {
  return Boolean(db.prepare(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?"
  ).get(table));
}

function snapshotProductPrices(db) {
  const snapshot = {};
  if (tableExists(db, "pim_core_products")) {
    snapshot.pim_core_products = db.prepare(
      "SELECT id, sku, ean, price, currency, purchase_price FROM pim_core_products ORDER BY id"
    ).all();
  }
  if (tableExists(db, "products")) {
    snapshot.products = db.prepare(
      "SELECT id, sku, price_eur, supplier_cost_eur FROM products ORDER BY id"
    ).all();
  }
  return snapshot;
}

function applyIsolatedOfferSchema(db, options = {}) {
  assertIsolated(db, options);
  const run = db.transaction(() => {
    const before = snapshotProductPrices(db);
    for (const table of NEW_TABLES) {
      const columns = tableColumns(db, table);
      if (columns && !sameColumns(columns, EXPECTED_COLUMNS[table])) {
        const error = new Error(`schema_mismatch:${table}`);
        error.code = "schema_mismatch";
        error.table = table;
        throw error;
      }
    }
    for (const table of NEW_TABLES) {
      if (!tableColumns(db, table)) db.exec(CREATE_SQL[table]);
    }
    const after = snapshotProductPrices(db);
    if (JSON.stringify(before) !== JSON.stringify(after)) {
      const error = new Error("product_snapshot_changed");
      error.code = "product_snapshot_changed";
      throw error;
    }
    return { ok: true, before, after, tables: NEW_TABLES.slice() };
  });
  return run();
}

function rollbackIsolatedOfferSchema(db, options = {}) {
  assertIsolated(db, options);
  const run = db.transaction(() => {
    const before = snapshotProductPrices(db);
    for (const table of NEW_TABLES) {
      if (!tableExists(db, table)) continue;
      const count = db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n;
      if (count > 0 && options.discardSandboxRows !== true) {
        const error = new Error(`rollback_refused_nonempty:${table}`);
        error.code = "rollback_refused_nonempty";
        error.table = table;
        throw error;
      }
    }
    for (const table of [...NEW_TABLES].reverse()) {
      db.exec(`DROP TABLE IF EXISTS ${table}`);
    }
    const after = snapshotProductPrices(db);
    if (JSON.stringify(before) !== JSON.stringify(after)) {
      const error = new Error("product_snapshot_changed");
      error.code = "product_snapshot_changed";
      throw error;
    }
    return { ok: true, before, after, dropped: NEW_TABLES.slice() };
  });
  return run();
}

module.exports = {
  NEW_TABLES,
  EXPECTED_COLUMNS,
  liveCatalogPath,
  snapshotProductPrices,
  applyIsolatedOfferSchema,
  rollbackIsolatedOfferSchema,
};
