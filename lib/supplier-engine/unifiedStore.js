/**
 * Single isolated SQLite access layer for G05 HTTP and TypeScript supplier engines.
 * Canonical tables are g05_*. Legacy g05_http_* rows are copied in, never deleted.
 * Never opens buzzard.db. STOCK_BUY stays BLOCKED.
 */
const fs = module.require("fs");
const path = module.require("path");
const { openIsolatedStore } = module.require("../../server/lib/finalWave/isolatedStore");
const { assertIsolatedPath } = module.require("../../server/lib/finalWave/pathGuard");

const DEFAULT_STORE_PATH = "/tmp/buzzard-final-c293/isolated-db/g05-supplier.sqlite";
const FIXTURE_SKU_MAP = {
  "TSA-TIRE-225-45-17": "reifen-pilot-sport",
  "TSA-OIL-5W30-5L": "motoroel-5w30",
  "TSA-DISC-280": "bremsscheibe-280",
  "TSA-PADS-FRONT": "bremsbelaege-vorder",
};

let db = null;
let openedPath = null;

function envPath(name) {
  const value = String(process.env[name] || "").trim();
  return value ? path.resolve(value) : "";
}

function resolveUnifiedStorePath(explicit) {
  if (explicit) return assertIsolatedPath(path.resolve(String(explicit)));
  const canonical = envPath("BUZZARD_G05_STORE_PATH");
  const httpAlias = envPath("BUZZARD_G05_HTTP_STORE_PATH");
  const waveAlias = envPath("BUZZARD_FINAL_WAVE_STORE_PATH");
  if (canonical && httpAlias && canonical !== httpAlias) {
    const error = new Error("G05_STORE_PATH_CONFLICT");
    error.code = "G05_STORE_PATH_CONFLICT";
    throw error;
  }
  return assertIsolatedPath(canonical || httpAlias || waveAlias || DEFAULT_STORE_PATH);
}

function tableExists(store, name) {
  const row = store.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?").get(name);
  return Boolean(row);
}

function columnExists(store, table, column) {
  if (!tableExists(store, table)) return false;
  const rows = store.prepare(`PRAGMA table_info(${table})`).all();
  return rows.some((row) => row.name === column);
}

function ensureSchema(store) {
  store.exec(`
    CREATE TABLE IF NOT EXISTS g05_feeds (
      feed_id TEXT PRIMARY KEY,
      supplier_id TEXT NOT NULL,
      format TEXT NOT NULL,
      source TEXT NOT NULL,
      record_count INTEGER NOT NULL,
      payload_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS g05_offers (
      supplier_id TEXT NOT NULL,
      sku TEXT NOT NULL,
      cost REAL NOT NULL,
      stock REAL NOT NULL,
      source TEXT NOT NULL,
      product_id TEXT,
      ean TEXT,
      currency TEXT,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (supplier_id, sku)
    );
    CREATE TABLE IF NOT EXISTS g05_credit_accounts (
      supplier_id TEXT PRIMARY KEY,
      currency TEXT NOT NULL,
      credit_limit REAL NOT NULL,
      balance REAL NOT NULL,
      available REAL NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS g05_credit_entries (
      entry_id TEXT PRIMARY KEY,
      supplier_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      amount REAL NOT NULL,
      currency TEXT NOT NULL,
      order_id TEXT,
      sku TEXT,
      reason TEXT,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS g05_errors (
      error_id TEXT PRIMARY KEY,
      supplier_id TEXT,
      code TEXT NOT NULL,
      message TEXT NOT NULL,
      retryable INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS g05_sync_jobs (
      job_id TEXT PRIMARY KEY,
      supplier_id TEXT NOT NULL,
      job_type TEXT NOT NULL,
      status TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);
}

function skuOf(record) {
  return String(record.supplierSku || record.supplier_sku || record.article_number || record.sku || "").trim();
}

function costOf(record) {
  return Number(record.supplierPrice ?? record.price_net ?? record.cost ?? record.price ?? 0) || 0;
}

function stockOf(record) {
  return Number(record.stock ?? record.stock_qty ?? record.quantity ?? 0) || 0;
}

function resolveProductId(sku, ean, record) {
  const explicit = record && (record.productId || record.product_id);
  if (explicit) return String(explicit).trim();
  if (sku && FIXTURE_SKU_MAP[sku]) return FIXTURE_SKU_MAP[sku];
  return undefined;
}

function offersFromRecords(supplierId, records, source) {
  return (Array.isArray(records) ? records : [])
    .map((record) => {
      const sku = skuOf(record);
      if (!sku) return null;
      const ean = record.ean_code || record.ean || undefined;
      const productId = resolveProductId(sku, ean, record);
      return {
        supplierId,
        sku,
        cost: costOf(record),
        stock: stockOf(record),
        source,
        ean,
        productId,
        productIdResolved: Boolean(productId),
        currency: record.currency || "EUR",
      };
    })
    .filter(Boolean);
}

function legacyCreditCurrency(store, row) {
  if (row && row.currency) return String(row.currency).trim();
  if (row && row.supplier_id && tableExists(store, "g05_http_credit") && columnExists(store, "g05_http_credit", "currency")) {
    const account = store.prepare("SELECT currency FROM g05_http_credit WHERE supplier_id = ?").get(row.supplier_id);
    if (account && account.currency) return String(account.currency).trim();
  }
  if (row && row.supplier_id && tableExists(store, "g05_credit_accounts")) {
    const account = store.prepare("SELECT currency FROM g05_credit_accounts WHERE supplier_id = ?").get(row.supplier_id);
    if (account && account.currency) return String(account.currency).trim();
  }
  return "EUR";
}

function persistOffersOn(store, offers) {
  const stmt = store.prepare(
    `INSERT OR REPLACE INTO g05_offers
      (supplier_id, sku, cost, stock, source, product_id, ean, currency, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const now = new Date().toISOString();
  for (const offer of offers) {
    stmt.run(
      offer.supplierId,
      offer.sku,
      offer.cost,
      offer.stock,
      offer.source,
      offer.productId || null,
      offer.ean || null,
      offer.currency || null,
      now
    );
  }
}

function migrateLegacyHttpTables(store) {
  if (tableExists(store, "g05_http_feeds")) {
    const rows = store.prepare("SELECT * FROM g05_http_feeds").all();
    const insert = store.prepare(
      `INSERT OR IGNORE INTO g05_feeds
        (feed_id, supplier_id, format, source, record_count, payload_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    for (const row of rows) {
      insert.run(
        row.feed_id,
        row.supplier_id,
        row.format,
        `legacy-http:${row.format}`,
        row.record_count,
        row.payload_json,
        row.created_at
      );
      try {
        const records = JSON.parse(row.payload_json || "[]");
        persistOffersOn(store, offersFromRecords(row.supplier_id, records, `legacy-http:${row.format}`));
      } catch {
        /* keep the feed row even if payload cannot be parsed */
      }
    }
  }
  if (tableExists(store, "g05_http_credit")) {
    const rows = store.prepare("SELECT * FROM g05_http_credit").all();
    const insert = store.prepare(
      `INSERT OR IGNORE INTO g05_credit_accounts
        (supplier_id, currency, credit_limit, balance, available, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    );
    for (const row of rows) {
      insert.run(row.supplier_id, row.currency, row.credit_limit, row.balance, row.available, row.updated_at);
    }
  }
  if (tableExists(store, "g05_http_credit_entries")) {
    const rows = store.prepare("SELECT * FROM g05_http_credit_entries").all();
    const insert = store.prepare(
      `INSERT OR IGNORE INTO g05_credit_entries
        (entry_id, supplier_id, kind, amount, currency, order_id, sku, reason, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const row of rows) {
      insert.run(
        row.entry_id,
        row.supplier_id,
        row.kind,
        row.amount,
        legacyCreditCurrency(store, row),
        null,
        null,
        "legacy-http",
        row.created_at
      );
    }
  }
  if (tableExists(store, "g05_http_errors")) {
    const rows = store.prepare("SELECT * FROM g05_http_errors").all();
    const insert = store.prepare(
      `INSERT OR IGNORE INTO g05_errors
        (error_id, supplier_id, code, message, retryable, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    );
    for (const row of rows) {
      insert.run(row.error_id, null, row.code, row.message, 0, row.created_at);
    }
  }
}

function openUnifiedStore(explicitPath) {
  const resolved = resolveUnifiedStorePath(explicitPath);
  if (db && openedPath === resolved) return db;
  closeUnifiedStore();
  fs.mkdirSync(path.dirname(resolved), { recursive: true });
  db = openIsolatedStore(resolved);
  ensureSchema(db);
  migrateLegacyHttpTables(db);
  openedPath = resolved;
  return db;
}

function getUnifiedStore() {
  if (db) return db;
  return openUnifiedStore();
}

function closeUnifiedStore() {
  if (db) {
    try {
      db.close();
    } catch {
      /* already closed */
    }
  }
  db = null;
  openedPath = null;
}

function resetUnifiedStore(explicitPath) {
  closeUnifiedStore();
  const resolved = resolveUnifiedStorePath(explicitPath);
  for (const suffix of ["", "-wal", "-shm"]) {
    const file = `${resolved}${suffix}`;
    if (fs.existsSync(file)) fs.unlinkSync(file);
  }
  return openUnifiedStore(explicitPath);
}

function persistFeed(input) {
  const store = getUnifiedStore();
  const records = Array.isArray(input.records) ? input.records : [];
  store
    .prepare(
      `INSERT OR REPLACE INTO g05_feeds
        (feed_id, supplier_id, format, source, record_count, payload_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      input.feedId,
      input.supplierId,
      input.format,
      input.source || `${input.format}:dry-run`,
      records.length,
      JSON.stringify(records),
      new Date().toISOString()
    );
  persistOffersOn(store, offersFromRecords(input.supplierId, records, input.source || `${input.format}:dry-run`));
  return true;
}

function persistOffers(offers) {
  persistOffersOn(getUnifiedStore(), offers);
  return true;
}

function listOffers(supplierId) {
  const store = getUnifiedStore();
  if (supplierId) {
    return store.prepare("SELECT * FROM g05_offers WHERE supplier_id = ? ORDER BY sku").all(supplierId);
  }
  return store.prepare("SELECT * FROM g05_offers ORDER BY supplier_id, sku").all();
}

function listFeeds(supplierId) {
  const store = getUnifiedStore();
  if (supplierId) {
    return store.prepare("SELECT * FROM g05_feeds WHERE supplier_id = ? ORDER BY created_at").all(supplierId);
  }
  return store.prepare("SELECT * FROM g05_feeds ORDER BY created_at").all();
}

function persistCreditAccount(account) {
  getUnifiedStore()
    .prepare(
      `INSERT OR REPLACE INTO g05_credit_accounts
        (supplier_id, currency, credit_limit, balance, available, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(account.supplierId, account.currency, account.limit, account.balance, account.available, account.updatedAt);
  return true;
}

function persistCreditEntry(entry) {
  getUnifiedStore()
    .prepare(
      `INSERT OR REPLACE INTO g05_credit_entries
        (entry_id, supplier_id, kind, amount, currency, order_id, sku, reason, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      entry.entryId,
      entry.supplierId,
      entry.kind,
      entry.amount,
      entry.currency,
      entry.orderId || null,
      entry.sku || null,
      entry.reason || null,
      entry.createdAt
    );
  return true;
}

function readCreditAccount(supplierId) {
  return getUnifiedStore().prepare("SELECT * FROM g05_credit_accounts WHERE supplier_id = ?").get(supplierId);
}

function persistError(entry) {
  getUnifiedStore()
    .prepare(
      `INSERT OR REPLACE INTO g05_errors
        (error_id, supplier_id, code, message, retryable, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(
      entry.errorId,
      entry.supplierId || null,
      entry.code,
      entry.message,
      entry.retryable ? 1 : 0,
      new Date().toISOString()
    );
  return true;
}

function listErrors(limit = 50) {
  return getUnifiedStore().prepare("SELECT * FROM g05_errors ORDER BY created_at DESC LIMIT ?").all(limit);
}

function persistSyncJob(input) {
  getUnifiedStore()
    .prepare(
      `INSERT OR REPLACE INTO g05_sync_jobs
        (job_id, supplier_id, job_type, status, payload_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(input.jobId, input.supplierId, input.jobType, input.status, JSON.stringify(input.payload), new Date().toISOString());
  return true;
}

function compareOfferConsistency(supplierId) {
  const offers = listOffers(supplierId);
  const mismatches = [];
  const unresolved = [];
  for (const offer of offers) {
    if (!offer.product_id) {
      unresolved.push({
        supplierId: offer.supplier_id,
        sku: offer.sku,
        productId: null,
        reason: "PRODUCT_ID_UNRESOLVED",
      });
    }
    if (offer.product_id && FIXTURE_SKU_MAP[offer.sku] && offer.product_id !== FIXTURE_SKU_MAP[offer.sku]) {
      mismatches.push({
        supplierId: offer.supplier_id,
        sku: offer.sku,
        productId: offer.product_id,
        expectedProductId: FIXTURE_SKU_MAP[offer.sku],
        reason: "PRODUCT_ID_MISMATCH",
      });
    }
    if (!Number.isFinite(Number(offer.cost)) || Number(offer.cost) < 0) {
      mismatches.push({ supplierId: offer.supplier_id, sku: offer.sku, reason: "COST_INVALID" });
    }
    if (!Number.isFinite(Number(offer.stock)) || Number(offer.stock) < 0) {
      mismatches.push({ supplierId: offer.supplier_id, sku: offer.sku, reason: "STOCK_INVALID" });
    }
  }
  return {
    ok: mismatches.length === 0 && unresolved.length === 0,
    offerCount: offers.length,
    mismatches,
    unresolved,
    live: false,
    dryRun: true,
  };
}

module.exports = {
  DEFAULT_STORE_PATH,
  FIXTURE_SKU_MAP,
  resolveUnifiedStorePath,
  openUnifiedStore,
  getUnifiedStore,
  closeUnifiedStore,
  resetUnifiedStore,
  persistFeed,
  persistOffers,
  listOffers,
  listFeeds,
  persistCreditAccount,
  persistCreditEntry,
  readCreditAccount,
  persistError,
  listErrors,
  persistSyncJob,
  offersFromRecords,
  resolveProductId,
  compareOfferConsistency,
  migrateLegacyHttpTables,
};
