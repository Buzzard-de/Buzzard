/**
 * Isolated SQLite persistence for G10 payment and shipment dry-run status.
 * Uses the coordinator isolated store. Never opens a catalog database.
 */

const fs = require("fs");
const os = require("os");
const path = require("path");
const { openIsolatedStore } = require("../../finalWave/isolatedStore");

const DEFAULT_DIR = "/tmp/buzzard-final-c293/isolated-db";

let db = null;
let dbPath = null;

function defaultStorePath() {
  const fromEnv = String(process.env.G10_PAYLOG_STORE_PATH || "").trim();
  if (fromEnv) return fromEnv;
  const dir = fs.existsSync(DEFAULT_DIR) ? DEFAULT_DIR : os.tmpdir();
  return path.join(dir, `g10-paylog-${process.pid}.sqlite`);
}

function ensureSchema(handle) {
  handle.exec(`
    CREATE TABLE IF NOT EXISTS payments (
      payment_id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL,
      provider TEXT NOT NULL,
      state TEXT NOT NULL,
      amount REAL NOT NULL,
      currency TEXT NOT NULL,
      provider_payment_id TEXT,
      idempotency_key TEXT,
      last_reason TEXT,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS shipments (
      shipment_id TEXT PRIMARY KEY,
      tracking_number TEXT NOT NULL UNIQUE,
      order_id TEXT NOT NULL,
      carrier_id TEXT NOT NULL,
      status TEXT NOT NULL,
      recipient TEXT,
      postal_code TEXT,
      return_shipment INTEGER NOT NULL DEFAULT 0,
      events_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS returns (
      return_id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL,
      carrier_id TEXT NOT NULL,
      tracking_number TEXT NOT NULL,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS refunds (
      refund_id TEXT PRIMARY KEY,
      payment_id TEXT,
      order_id TEXT,
      provider TEXT,
      amount REAL,
      currency TEXT,
      state TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS audit_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      at TEXT NOT NULL,
      kind TEXT NOT NULL,
      payment_id TEXT,
      order_id TEXT,
      shipment_id TEXT,
      payload_json TEXT NOT NULL
    );
  `);
}

function getDb() {
  if (db) return db;
  dbPath = defaultStorePath();
  db = openIsolatedStore(dbPath);
  ensureSchema(db);
  return db;
}

function currentPath() {
  getDb();
  return dbPath;
}

function closeStore() {
  if (!db) return;
  try {
    db.close();
  } catch {
    /* already closed */
  }
  db = null;
}

function resetStore() {
  const handle = getDb();
  handle.exec(`
    DELETE FROM payments;
    DELETE FROM shipments;
    DELETE FROM returns;
    DELETE FROM refunds;
    DELETE FROM audit_events;
  `);
}

function reopen(nextPath) {
  closeStore();
  if (nextPath) process.env.G10_PAYLOG_STORE_PATH = nextPath;
  return getDb();
}

module.exports = {
  defaultStorePath,
  getDb,
  currentPath,
  closeStore,
  resetStore,
  reopen,
};
