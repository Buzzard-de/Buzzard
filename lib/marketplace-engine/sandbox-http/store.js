/**
 * Isolated SQLite persistence for G06 sandbox HTTP adapters.
 * Never opens buzzard.db or any protected catalog.
 */

const fs = module.require("fs");
const os = module.require("os");
const path = module.require("path");
const { openIsolatedStore } = module.require("../../../server/lib/finalWave/isolatedStore");
const { fail } = module.require("./errors");

let db = null;
let dbPath = null;

function defaultDbPath() {
  if (process.env.G06_MARKETPLACE_SANDBOX_DB) {
    return process.env.G06_MARKETPLACE_SANDBOX_DB;
  }
  const isolated = "/tmp/buzzard-final-c293/isolated-db/g06-marketplace-sandbox.sqlite";
  try {
    fs.mkdirSync(path.dirname(isolated), { recursive: true });
    return isolated;
  } catch {
    return path.join(os.tmpdir(), "g06-marketplace-sandbox.sqlite");
  }
}

function migrate(database) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS g06_channel_mode (
      channel TEXT PRIMARY KEY,
      mode TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS g06_products (
      channel TEXT NOT NULL,
      sku TEXT NOT NULL,
      title TEXT,
      ean TEXT,
      payload_json TEXT NOT NULL,
      live INTEGER NOT NULL DEFAULT 0,
      published INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (channel, sku)
    );
    CREATE TABLE IF NOT EXISTS g06_prices (
      channel TEXT NOT NULL,
      sku TEXT NOT NULL,
      price REAL NOT NULL,
      currency TEXT NOT NULL,
      live INTEGER NOT NULL DEFAULT 0,
      published INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (channel, sku)
    );
    CREATE TABLE IF NOT EXISTS g06_stock (
      channel TEXT NOT NULL,
      sku TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      live INTEGER NOT NULL DEFAULT 0,
      published INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (channel, sku)
    );
    CREATE TABLE IF NOT EXISTS g06_orders (
      channel TEXT NOT NULL,
      marketplace_order_id TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      status TEXT NOT NULL,
      live INTEGER NOT NULL DEFAULT 0,
      published INTEGER NOT NULL DEFAULT 0,
      imported_at TEXT NOT NULL,
      PRIMARY KEY (channel, marketplace_order_id)
    );
    CREATE TABLE IF NOT EXISTS g06_http_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      channel TEXT NOT NULL,
      mode TEXT NOT NULL,
      method TEXT NOT NULL,
      host TEXT NOT NULL,
      path TEXT NOT NULL,
      status INTEGER NOT NULL,
      code TEXT,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS g06_sync_jobs (
      job_id TEXT PRIMARY KEY,
      channel TEXT NOT NULL,
      sync_type TEXT NOT NULL,
      status TEXT NOT NULL,
      items_processed INTEGER NOT NULL,
      error TEXT,
      live INTEGER NOT NULL DEFAULT 0,
      published INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      completed_at TEXT
    );
  `);
}

function getStore(customPath) {
  const nextPath = customPath || dbPath || defaultDbPath();
  if (db && dbPath === nextPath) return db;
  if (db) {
    try {
      db.close();
    } catch {
      /* ignore close errors on reset */
    }
    db = null;
  }
  dbPath = nextPath;
  db = openIsolatedStore(dbPath);
  migrate(db);
  return db;
}

function closeStore() {
  if (db) {
    try {
      db.close();
    } catch {
      /* ignore */
    }
  }
  db = null;
}

function resetStoreForTests(customPath) {
  closeStore();
  const target = customPath || path.join(os.tmpdir(), `g06-marketplace-sandbox-${process.pid}-${Date.now()}.sqlite`);
  dbPath = target;
  if (fs.existsSync(target)) fs.unlinkSync(target);
  return getStore(target);
}

function nowIso() {
  return new Date().toISOString();
}

function getChannelMode(channel) {
  const row = getStore().prepare("SELECT mode FROM g06_channel_mode WHERE channel = ?").get(channel);
  return row?.mode || "sandbox";
}

function setChannelMode(channel, mode) {
  getStore()
    .prepare(
      `INSERT INTO g06_channel_mode (channel, mode, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(channel) DO UPDATE SET mode = excluded.mode, updated_at = excluded.updated_at`
    )
    .run(channel, mode, nowIso());
}

function upsertProduct(row) {
  getStore()
    .prepare(
      `INSERT INTO g06_products (channel, sku, title, ean, payload_json, live, published, updated_at)
       VALUES (@channel, @sku, @title, @ean, @payload_json, 0, 0, @updated_at)
       ON CONFLICT(channel, sku) DO UPDATE SET
         title = excluded.title,
         ean = excluded.ean,
         payload_json = excluded.payload_json,
         live = 0,
         published = 0,
         updated_at = excluded.updated_at`
    )
    .run({ ...row, updated_at: nowIso() });
}

function upsertPrice(row) {
  getStore()
    .prepare(
      `INSERT INTO g06_prices (channel, sku, price, currency, live, published, updated_at)
       VALUES (@channel, @sku, @price, @currency, 0, 0, @updated_at)
       ON CONFLICT(channel, sku) DO UPDATE SET
         price = excluded.price,
         currency = excluded.currency,
         live = 0,
         published = 0,
         updated_at = excluded.updated_at`
    )
    .run({ ...row, updated_at: nowIso() });
}

function upsertStock(row) {
  getStore()
    .prepare(
      `INSERT INTO g06_stock (channel, sku, quantity, live, published, updated_at)
       VALUES (@channel, @sku, @quantity, 0, 0, @updated_at)
       ON CONFLICT(channel, sku) DO UPDATE SET
         quantity = excluded.quantity,
         live = 0,
         published = 0,
         updated_at = excluded.updated_at`
    )
    .run({ ...row, updated_at: nowIso() });
}

function upsertOrder(row) {
  getStore()
    .prepare(
      `INSERT INTO g06_orders (channel, marketplace_order_id, payload_json, status, live, published, imported_at)
       VALUES (@channel, @marketplace_order_id, @payload_json, @status, 0, 0, @imported_at)
       ON CONFLICT(channel, marketplace_order_id) DO UPDATE SET
         payload_json = excluded.payload_json,
         status = excluded.status,
         live = 0,
         published = 0`
    )
    .run({ ...row, imported_at: row.imported_at || nowIso() });
}

function listProducts(channel) {
  const rows = channel
    ? getStore().prepare("SELECT * FROM g06_products WHERE channel = ? ORDER BY sku").all(channel)
    : getStore().prepare("SELECT * FROM g06_products ORDER BY channel, sku").all();
  return rows.map((row) => ({
    ...JSON.parse(row.payload_json),
    channel: row.channel,
    sku: row.sku,
    live: false,
    published: false,
    updatedAt: row.updated_at,
  }));
}

function getProduct(channel, sku) {
  const row = getStore().prepare("SELECT * FROM g06_products WHERE channel = ? AND sku = ?").get(channel, sku);
  if (!row) return null;
  return {
    ...JSON.parse(row.payload_json),
    channel: row.channel,
    sku: row.sku,
    live: false,
    published: false,
    updatedAt: row.updated_at,
  };
}

function listPrices(channel) {
  const rows = channel
    ? getStore().prepare("SELECT * FROM g06_prices WHERE channel = ? ORDER BY sku").all(channel)
    : getStore().prepare("SELECT * FROM g06_prices ORDER BY channel, sku").all();
  return rows.map((row) => ({
    channel: row.channel,
    sku: row.sku,
    price: row.price,
    currency: row.currency,
    live: false,
    published: false,
    chargeable: false,
    updatedAt: row.updated_at,
  }));
}

function listStock(channel) {
  const rows = channel
    ? getStore().prepare("SELECT * FROM g06_stock WHERE channel = ? ORDER BY sku").all(channel)
    : getStore().prepare("SELECT * FROM g06_stock ORDER BY channel, sku").all();
  return rows.map((row) => ({
    channel: row.channel,
    sku: row.sku,
    quantity: row.quantity,
    publishedQuantity: 0,
    live: false,
    published: false,
    updatedAt: row.updated_at,
  }));
}

function listOrders(channel) {
  const rows = channel
    ? getStore().prepare("SELECT * FROM g06_orders WHERE channel = ? ORDER BY imported_at").all(channel)
    : getStore().prepare("SELECT * FROM g06_orders ORDER BY channel, imported_at").all();
  return rows.map((row) => ({
    ...JSON.parse(row.payload_json),
    channel: row.channel,
    marketplaceOrderId: row.marketplace_order_id,
    status: row.status,
    live: false,
    published: false,
    importedAt: row.imported_at,
  }));
}

function logHttp(entry) {
  getStore()
    .prepare(
      `INSERT INTO g06_http_log (channel, mode, method, host, path, status, code, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      entry.channel,
      entry.mode,
      entry.method,
      entry.host,
      entry.path,
      entry.status,
      entry.code || null,
      nowIso()
    );
}

function listHttpLog(channel, limit = 50) {
  const rows = channel
    ? getStore()
        .prepare("SELECT * FROM g06_http_log WHERE channel = ? ORDER BY id DESC LIMIT ?")
        .all(channel, limit)
    : getStore().prepare("SELECT * FROM g06_http_log ORDER BY id DESC LIMIT ?").all(limit);
  return rows.map((row) => ({
    id: row.id,
    channel: row.channel,
    mode: row.mode,
    method: row.method,
    host: row.host,
    path: row.path,
    status: row.status,
    code: row.code,
    createdAt: row.created_at,
    live: false,
    published: false,
  }));
}

function saveSyncJob(job) {
  getStore()
    .prepare(
      `INSERT INTO g06_sync_jobs
        (job_id, channel, sync_type, status, items_processed, error, live, published, created_at, completed_at)
       VALUES (@job_id, @channel, @sync_type, @status, @items_processed, @error, 0, 0, @created_at, @completed_at)
       ON CONFLICT(job_id) DO UPDATE SET
         status = excluded.status,
         items_processed = excluded.items_processed,
         error = excluded.error,
         live = 0,
         published = 0,
         completed_at = excluded.completed_at`
    )
    .run(job);
}

function listSyncJobs(channel) {
  const rows = channel
    ? getStore().prepare("SELECT * FROM g06_sync_jobs WHERE channel = ? ORDER BY created_at DESC").all(channel)
    : getStore().prepare("SELECT * FROM g06_sync_jobs ORDER BY created_at DESC").all();
  return rows.map((row) => ({
    jobId: row.job_id,
    channel: row.channel,
    type: row.sync_type,
    status: row.status,
    itemsProcessed: row.items_processed,
    error: row.error,
    live: false,
    published: false,
    createdAt: row.created_at,
    completedAt: row.completed_at,
  }));
}

function storeError(error) {
  return fail("STORE_ERROR", error instanceof Error ? error.message : "STORE_ERROR");
}

module.exports = {
  defaultDbPath,
  getStore,
  closeStore,
  resetStoreForTests,
  getChannelMode,
  setChannelMode,
  upsertProduct,
  upsertPrice,
  upsertStock,
  upsertOrder,
  listProducts,
  getProduct,
  listPrices,
  listStock,
  listOrders,
  logHttp,
  listHttpLog,
  saveSyncJob,
  listSyncJobs,
  storeError,
};
