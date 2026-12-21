/**
 * Isolated persistent stock store for the final completion wave.
 * Opens SQLite only through server/lib/finalWave/isolatedStore.js.
 * Never opens buzzard.db or any protected catalog.
 */
const path = module.require("path");
const { openIsolatedStore } = module.require("../../server/lib/finalWave/isolatedStore");

const DEFAULT_STORE_PATH = "/tmp/buzzard-final-c293/isolated-db/g03-inventory.sqlite";

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS stock_records (
  product_id TEXT NOT NULL,
  supplier_id TEXT NOT NULL,
  supplier_offer_id TEXT NOT NULL,
  supplier_sku TEXT NOT NULL,
  ean TEXT,
  quantity INTEGER NOT NULL DEFAULT 0,
  available_quantity INTEGER NOT NULL DEFAULT 0,
  saleable_quantity INTEGER NOT NULL DEFAULT 0,
  reserved_quantity INTEGER NOT NULL DEFAULT 0,
  buffer_type TEXT NOT NULL DEFAULT 'absolute',
  buffer_value INTEGER NOT NULL DEFAULT 5,
  stock_status TEXT NOT NULL DEFAULT 'UNKNOWN',
  last_synced_at TEXT,
  last_successful_sync_at TEXT,
  last_sync_failed INTEGER NOT NULL DEFAULT 0,
  manually_paused INTEGER NOT NULL DEFAULT 0,
  manually_discontinued INTEGER NOT NULL DEFAULT 0,
  is_stale INTEGER NOT NULL DEFAULT 0,
  stale_after_ms INTEGER NOT NULL DEFAULT 14400000,
  stale_policy TEXT NOT NULL DEFAULT 'BLOCK_SALE',
  source TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (product_id, supplier_id, supplier_offer_id)
);

CREATE TABLE IF NOT EXISTS reservations (
  reservation_id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL,
  supplier_id TEXT NOT NULL,
  supplier_offer_id TEXT NOT NULL,
  quantity INTEGER NOT NULL,
  order_id TEXT,
  status TEXT NOT NULL,
  is_supplier_confirmed INTEGER NOT NULL DEFAULT 0,
  reconciled INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_reservations_offer
  ON reservations (product_id, supplier_id, supplier_offer_id, status);
CREATE INDEX IF NOT EXISTS idx_reservations_order
  ON reservations (order_id, status);

CREATE TABLE IF NOT EXISTS stock_ledger (
  ledger_id TEXT PRIMARY KEY,
  change_type TEXT NOT NULL,
  product_id TEXT NOT NULL,
  supplier_id TEXT,
  supplier_offer_id TEXT,
  previous_quantity INTEGER,
  new_quantity INTEGER,
  delta INTEGER,
  reserved_before INTEGER,
  reserved_after INTEGER,
  reservation_id TEXT,
  order_id TEXT,
  source TEXT,
  reason TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_ledger_product
  ON stock_ledger (product_id, created_at);

CREATE TABLE IF NOT EXISTS identity_links (
  link_id TEXT PRIMARY KEY,
  link_type TEXT NOT NULL,
  product_id TEXT,
  sku TEXT,
  ean TEXT,
  supplier_id TEXT,
  supplier_offer_id TEXT,
  order_id TEXT,
  reservation_id TEXT,
  created_at TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_identity_unique
  ON identity_links (
    link_type,
    IFNULL(product_id, ''),
    IFNULL(sku, ''),
    IFNULL(ean, ''),
    IFNULL(supplier_id, ''),
    IFNULL(supplier_offer_id, ''),
    IFNULL(order_id, ''),
    IFNULL(reservation_id, '')
  );

CREATE TABLE IF NOT EXISTS sync_runs (
  sync_id TEXT PRIMARY KEY,
  supplier_id TEXT NOT NULL,
  sync_type TEXT NOT NULL,
  products_processed INTEGER NOT NULL,
  products_updated INTEGER NOT NULL,
  products_failed INTEGER NOT NULL,
  live INTEGER NOT NULL DEFAULT 0,
  dry_run INTEGER NOT NULL DEFAULT 1,
  purchased INTEGER NOT NULL DEFAULT 0,
  started_at TEXT NOT NULL,
  completed_at TEXT NOT NULL
);
`;

let cached = null;

function resolveStorePath(filePath) {
  return path.resolve(
    String(filePath || process.env.BUZZARD_FINAL_WAVE_G03_DB || DEFAULT_STORE_PATH)
  );
}

function applySchema(db) {
  db.exec(SCHEMA_SQL);
}

function openPersistentStore(filePath) {
  const resolved = resolveStorePath(filePath);
  if (cached && cached.path === resolved) {
    return cached.db;
  }
  if (cached) {
    closePersistentStore();
  }
  const db = openIsolatedStore(resolved);
  db.pragma("busy_timeout = 8000");
  db.pragma("synchronous = NORMAL");
  applySchema(db);
  cached = { path: resolved, db };
  return db;
}

function getPersistentStorePath() {
  return cached ? cached.path : resolveStorePath();
}

function closePersistentStore() {
  if (!cached) return;
  try {
    cached.db.close();
  } catch {
    /* already closed */
  }
  cached = null;
}

function withImmediateTransaction(db, fn) {
  const run = db.transaction(fn);
  return run.immediate();
}

module.exports = {
  DEFAULT_STORE_PATH,
  resolveStorePath,
  openPersistentStore,
  getPersistentStorePath,
  closePersistentStore,
  withImmediateTransaction,
};
