/**
 * Isolated persistent product store. Opens SQLite only through isolatedStore.js.
 * Never opens buzzard.db or any protected catalog.
 */
const path = module.require("path");
const { openIsolatedStore } = module.require("../../server/lib/finalWave/isolatedStore");
const { assertIsolatedPath } = module.require("../../server/lib/finalWave/pathGuard");
const { normalizeEan, normalizeSku } = module.require("./finalWaveIdentifiers");

const DEFAULT_STORE_PATH = path.join("/tmp/buzzard-final-c293/isolated-db", "g01-product.sqlite");

let db = null;
let storePath = null;

function defaultStorePath() {
  return process.env.BUZZARD_G01_PRODUCT_STORE || DEFAULT_STORE_PATH;
}

function skuKey(sku) {
  return normalizeSku(sku).toUpperCase();
}

function eanKey(ean) {
  return normalizeEan(ean);
}

function ensureSchema(database) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS products (
      product_id TEXT PRIMARY KEY,
      sku TEXT NOT NULL,
      ean TEXT,
      status TEXT NOT NULL,
      payload TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_g01_products_sku ON products(sku);
    CREATE INDEX IF NOT EXISTS idx_g01_products_ean ON products(ean);
  `);
}

function parseRow(row) {
  if (!row) return undefined;
  return JSON.parse(row.payload);
}

function openProductStore(filePath) {
  const resolved = assertIsolatedPath(filePath || defaultStorePath());
  if (db && storePath === resolved) return { db, storePath };
  if (db) closeProductStore();
  db = openIsolatedStore(resolved);
  storePath = resolved;
  ensureSchema(db);
  return { db, storePath };
}

function closeProductStore() {
  if (db) {
    try {
      db.close();
    } catch {
      /* already closed */
    }
  }
  db = null;
  storePath = null;
}

function requireDb() {
  if (!db) openProductStore();
  return db;
}

function getStorePath() {
  return storePath;
}

function listStoredProducts() {
  return requireDb()
    .prepare("SELECT payload FROM products ORDER BY updated_at DESC, product_id ASC")
    .all()
    .map(parseRow);
}

function getStoredProduct(productId) {
  const row = requireDb().prepare("SELECT payload FROM products WHERE product_id = ?").get(String(productId || ""));
  return parseRow(row);
}

function getStoredProductBySku(sku) {
  const row = requireDb().prepare("SELECT payload FROM products WHERE sku = ?").get(skuKey(sku));
  return parseRow(row);
}

function getStoredProductByEan(ean) {
  const key = eanKey(ean);
  if (!key) return undefined;
  const row = requireDb().prepare("SELECT payload FROM products WHERE ean = ?").get(key);
  return parseRow(row);
}

function findSkuOwner(sku) {
  const row = requireDb().prepare("SELECT product_id FROM products WHERE sku = ?").get(skuKey(sku));
  return row?.product_id;
}

function findEanOwner(ean) {
  const key = eanKey(ean);
  if (!key) return undefined;
  const row = requireDb().prepare("SELECT product_id FROM products WHERE ean = ?").get(key);
  return row?.product_id;
}

function upsertStoredProduct(product) {
  const database = requireDb();
  const now = new Date().toISOString();
  const next = {
    ...product,
    sku: skuKey(product.sku),
    updatedAt: now,
    createdAt: product.createdAt || now,
  };
  const ean = eanKey(next.ean || next.gtin) || null;
  database
    .prepare(
      `INSERT INTO products (product_id, sku, ean, status, payload, created_at, updated_at)
       VALUES (@product_id, @sku, @ean, @status, @payload, @created_at, @updated_at)
       ON CONFLICT(product_id) DO UPDATE SET
         sku = excluded.sku,
         ean = excluded.ean,
         status = excluded.status,
         payload = excluded.payload,
         updated_at = excluded.updated_at`
    )
    .run({
      product_id: next.productId,
      sku: next.sku,
      ean,
      status: next.status,
      payload: JSON.stringify(next),
      created_at: next.createdAt,
      updated_at: next.updatedAt,
    });
  return next;
}

function removeStoredProduct(productId) {
  const result = requireDb().prepare("DELETE FROM products WHERE product_id = ?").run(String(productId || ""));
  return result.changes > 0;
}

function countStoredProducts() {
  return requireDb().prepare("SELECT COUNT(*) AS n FROM products").get().n;
}

module.exports = {
  DEFAULT_STORE_PATH,
  defaultStorePath,
  openProductStore,
  closeProductStore,
  getStorePath,
  listStoredProducts,
  getStoredProduct,
  getStoredProductBySku,
  getStoredProductByEan,
  findSkuOwner,
  findEanOwner,
  upsertStoredProduct,
  removeStoredProduct,
  countStoredProducts,
};
