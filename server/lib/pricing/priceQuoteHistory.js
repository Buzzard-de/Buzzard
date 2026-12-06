/**
 * Product price-quote history. Records the commercial quote. Does not write a customer price.
 */
const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { createRequire } = require("module");
const { assertNotGuardian } = require("../pusat/durableTaskQueue");
const { quoteCommercialPrice } = require("../commerce/commercialCore");

function loadSqlite() {
  const root = path.join(__dirname, "..", "..", "..");
  try {
    return createRequire(path.join(root, "server", "package.json"))("better-sqlite3");
  } catch {
    return require("better-sqlite3");
  }
}

function cents(amount) {
  if (amount == null || !Number.isFinite(Number(amount))) return null;
  return Math.round(Number(amount) * 100);
}

function createPriceQuoteStore({ dbPath } = {}) {
  const resolved = dbPath || path.join(os.tmpdir(), `buzzard-price-quote-${crypto.randomBytes(4).toString("hex")}.sqlite`);
  assertNotGuardian(resolved);
  fs.mkdirSync(path.dirname(resolved), { recursive: true });
  const Database = loadSqlite();
  const db = new Database(resolved);
  db.pragma("busy_timeout = 8000");
  db.exec(`
    CREATE TABLE IF NOT EXISTS price_quote_history (
      id TEXT PRIMARY KEY,
      product_key TEXT NOT NULL,
      code TEXT NOT NULL,
      recommended_cents INTEGER,
      payload_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);
  return { db, dbPath: resolved };
}

function quoteProduct(store, input = {}) {
  const productKey = String(input.sku || input.productId || "").trim();
  if (!productKey) {
    return { ok: false, code: "PRODUCT_REQUIRED", livePriceWrite: false, customerPriceChanged: false, written: false };
  }
  const quote = quoteCommercialPrice(input);
  const recommendedCents = cents(quote.finalRecommendedPrice);
  const previous = store.db
    .prepare(`SELECT id, recommended_cents FROM price_quote_history WHERE product_key = ? ORDER BY created_at DESC, id DESC LIMIT 1`)
    .get(productKey);
  const id = `pq_${crypto.randomBytes(6).toString("hex")}`;
  const row = {
    id,
    productKey,
    code: quote.code,
    recommendedCents,
    previousRecommendedCents: previous ? previous.recommended_cents : null,
    priceChanged: Boolean(previous) && previous.recommended_cents !== recommendedCents,
    customerPriceChanged: false,
    livePriceWrite: false,
    written: false,
    currency: "EUR",
    rounding: "HALF_UP_CENT",
    quote,
  };
  store.db
    .prepare(`INSERT INTO price_quote_history(id, product_key, code, recommended_cents, payload_json, created_at) VALUES (?,?,?,?,?,?)`)
    .run(id, productKey, quote.code || "UNKNOWN", recommendedCents, JSON.stringify(row), new Date().toISOString());
  return { ...quote, ...row };
}

function listPriceHistory(store, productKey) {
  return store.db
    .prepare(`SELECT id, product_key, code, recommended_cents, created_at FROM price_quote_history WHERE product_key = ? ORDER BY created_at, id`)
    .all(String(productKey || ""));
}

module.exports = { createPriceQuoteStore, quoteProduct, listPriceHistory };
