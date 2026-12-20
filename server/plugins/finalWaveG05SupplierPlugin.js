/**
 * G05 final-wave supplier HTTP plugin.
 * Local dry-run only. live stays false. STOCK_BUY blocked. No live supplier call.
 */
const fs = require("fs");
const path = require("path");
const { envelope, fail } = require("../lib/finalWave/envelope");
const { openIsolatedStore } = require("../lib/finalWave/isolatedStore");

const ROOT = path.join(__dirname, "..", "..");
const DEFAULT_STORE = "/tmp/buzzard-final-c293/isolated-db/g05-supplier-http.sqlite";
const TEST_SUPPLIER_ID = "TEST_SUPPLIER_A";
const FIXTURE_SKU_MAP = {
  "TSA-TIRE-225-45-17": "reifen-pilot-sport",
  "TSA-OIL-5W30-5L": "motoroel-5w30",
  "TSA-DISC-280": "bremsscheibe-280",
  "TSA-PADS-FRONT": "bremsbelaege-vorder",
};

let db = null;

function storePath() {
  return process.env.BUZZARD_G05_HTTP_STORE_PATH || process.env.BUZZARD_G05_STORE_PATH || DEFAULT_STORE;
}

function getDb() {
  if (db) return db;
  db = openIsolatedStore(storePath());
  db.exec(`
    CREATE TABLE IF NOT EXISTS g05_http_feeds (
      feed_id TEXT PRIMARY KEY,
      supplier_id TEXT NOT NULL,
      format TEXT NOT NULL,
      record_count INTEGER NOT NULL,
      payload_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS g05_http_credit (
      supplier_id TEXT PRIMARY KEY,
      currency TEXT NOT NULL,
      credit_limit REAL NOT NULL,
      balance REAL NOT NULL,
      available REAL NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS g05_http_credit_entries (
      entry_id TEXT PRIMARY KEY,
      supplier_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      amount REAL NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS g05_http_errors (
      error_id TEXT PRIMARY KEY,
      code TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);
  return db;
}

function json(res, status, body) {
  if (typeof res.status === "function") {
    res.status(status).json(body);
    return;
  }
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}

function recordError(code, message) {
  try {
    getDb()
      .prepare("INSERT INTO g05_http_errors (error_id, code, message, created_at) VALUES (?, ?, ?, ?)")
      .run(`err-${Date.now()}-${Math.random().toString(16).slice(2)}`, code, message, new Date().toISOString());
  } catch {
    /* isolated store optional for error log */
  }
}

function persistFeed(supplierId, format, records) {
  getDb()
    .prepare(
      "INSERT OR REPLACE INTO g05_http_feeds (feed_id, supplier_id, format, record_count, payload_json, created_at) VALUES (?, ?, ?, ?, ?, ?)"
    )
    .run(
      `${format}-${supplierId}-${Date.now()}`,
      supplierId,
      format,
      records.length,
      JSON.stringify(records),
      new Date().toISOString()
    );
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function loadTestFeeds() {
  return readJson(path.join(ROOT, "data/global/test_supplier_feeds.json"));
}

function loadMasterSuppliers() {
  const raw = readJson(path.join(ROOT, "data/buzzard_suppliers.json"));
  return Array.isArray(raw.suppliers) ? raw.suppliers : [];
}

function loadProducts() {
  const raw = readJson(path.join(ROOT, "data/buzzard_products.json"));
  return Array.isArray(raw.products) ? raw.products : [];
}

function credentialsConfigured(supplierId) {
  const envName = `SUPPLIER_${String(supplierId || "").replace(/[^A-Za-z0-9]/g, "_")}_CREDENTIALS`;
  return Boolean(process.env[envName] || process.env.SUPPLIER_LIVE_CREDENTIALS || process.env.SUPPLIER_API_KEY);
}

function networkEnabled() {
  return process.env.SUPPLIER_NETWORK_ENABLED === "1" || process.env.SUPPLIER_ORDER_NETWORK_ENABLED === "1";
}

function assertXmlSafe(xml) {
  if (/<!ENTITY/i.test(xml) || /<!DOCTYPE/i.test(xml) || /SYSTEM\s+["']/i.test(xml) || /PUBLIC\s+["']/i.test(xml)) {
    const error = new Error("XXE_BLOCKED");
    error.code = "XXE_BLOCKED";
    throw error;
  }
}

function coerceValue(raw) {
  const value = String(raw ?? "").trim();
  if (value === "") return "";
  if (/^-?\d+(\.\d+)?$/.test(value)) return Number(value);
  if (value === "true") return true;
  if (value === "false") return false;
  return value;
}

function parseXml(xml) {
  if (!xml || !String(xml).trim()) return { ok: false, code: "FEED_EMPTY", records: [] };
  try {
    assertXmlSafe(String(xml));
  } catch {
    return { ok: false, code: "XXE_BLOCKED", records: [] };
  }
  const text = String(xml);
  if (!text.trim().startsWith("<")) return { ok: false, code: "MALFORMED_XML", records: [] };
  const records = [];
  const tags = ["product", "item", "article", "row", "offer"];
  for (const tag of tags) {
    const pattern = new RegExp(`<(${tag})(\\s[^>]*)?>([\\s\\S]*?)<\\/\\1>`, "gi");
    let match;
    while ((match = pattern.exec(text)) !== null) {
      const record = {};
      const attrPattern = /([A-Za-z_][\w:.-]*)\s*=\s*("([^"]*)"|'([^']*)')/g;
      let attr;
      const openTag = `<${match[1]}${match[2] || ""}>`;
      while ((attr = attrPattern.exec(openTag)) !== null) {
        record[attr[1]] = coerceValue(attr[3] ?? attr[4] ?? "");
      }
      const childPattern = /<([A-Za-z_][\w:.-]*)(?:\s[^>]*)?>([\s\S]*?)<\/\1>/g;
      let child;
      while ((child = childPattern.exec(match[3] || "")) !== null) {
        let inner = child[2].trim();
        if (inner.startsWith("<![CDATA[") && inner.endsWith("]]>")) inner = inner.slice(9, -3);
        if (/<[A-Za-z_]/.test(inner)) continue;
        record[child[1]] = coerceValue(inner);
      }
      if (Object.keys(record).length) records.push(record);
    }
    if (records.length) break;
  }
  if (!records.length) return { ok: false, code: "MALFORMED_XML", records: [] };
  return { ok: true, records };
}

function splitCsvLine(line, delimiter) {
  const cells = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
        continue;
      }
      inQuotes = !inQuotes;
      continue;
    }
    if (!inQuotes && ch === delimiter) {
      cells.push(current);
      current = "";
      continue;
    }
    current += ch;
  }
  cells.push(current);
  return cells;
}

function parseCsv(csv) {
  if (!csv || !String(csv).trim()) return { ok: false, code: "FEED_EMPTY", records: [] };
  const lines = String(csv).replace(/^\uFEFF/, "").split(/\r?\n/).filter((line) => line.trim());
  if (lines.length < 2) return { ok: false, code: "FEED_EMPTY", records: [] };
  const delimiter = lines[0].includes(";") && !lines[0].includes(",") ? ";" : ",";
  const headers = splitCsvLine(lines[0], delimiter).map((h) => h.trim());
  const records = [];
  for (let i = 1; i < lines.length; i += 1) {
    const values = splitCsvLine(lines[i], delimiter);
    const record = {};
    headers.forEach((header, idx) => {
      if (header) record[header] = coerceValue(values[idx] ?? "");
    });
    records.push(record);
  }
  return { ok: true, records };
}

function skuOf(record) {
  return String(record.supplierSku || record.supplier_sku || record.article_number || record.sku || "");
}

function costOf(record) {
  return Number(record.supplierPrice ?? record.price_net ?? record.cost ?? 0) || 0;
}

function stockOf(record) {
  return Number(record.stock ?? record.stock_qty ?? 0) || 0;
}

function toOffers(supplierId, records, source) {
  return records
    .map((record) => {
      const sku = skuOf(record);
      if (!sku) return null;
      return {
        supplierId,
        sku,
        cost: costOf(record),
        stock: stockOf(record),
        source,
        ean: record.ean_code || record.ean || undefined,
        productId: resolveProductId(sku, record.ean_code || record.ean),
      };
    })
    .filter(Boolean);
}

function resolveProductId(sku, ean) {
  if (sku && FIXTURE_SKU_MAP[sku]) return FIXTURE_SKU_MAP[sku];
  const products = loadProducts();
  const found = products.find((product) => product.sku === sku || product.ean_gtin === ean || product.id === sku);
  return found ? found.id : undefined;
}

function discover(query) {
  const feeds = loadTestFeeds();
  const rows = [];
  const test = feeds[TEST_SUPPLIER_ID];
  if (test) {
    rows.push({
      supplierId: TEST_SUPPLIER_ID,
      name: test.name,
      country: test.country || "DE",
      integrationTypes: test.integrationTypes || ["api", "xml", "csv", "manual"],
      supportedMarkets: test.supportedMarkets || ["DE"],
      live: false,
      source: "local",
    });
  }
  for (const raw of loadMasterSuppliers()) {
    rows.push({
      supplierId: String(raw.supplier_id),
      name: String(raw.supplier_name || raw.supplier_id),
      country: "DE",
      integrationTypes: [String(raw.feed_type || "manual") === "json" ? "api" : "manual"],
      supportedMarkets: ["DE"],
      live: false,
      source: "master",
    });
  }
  const q = String(query || "").trim().toLowerCase();
  const suppliers = rows.filter((row) => {
    if (!q) return true;
    return row.supplierId.toLowerCase().includes(q) || String(row.name).toLowerCase().includes(q);
  });
  return envelope(true, { suppliers, count: suppliers.length, source: "local", code: "DISCOVERY_LOCAL" });
}

function apiRecords(supplierId) {
  const feeds = loadTestFeeds();
  const entry = feeds[supplierId];
  return (entry && entry.apiProducts) || [];
}

function safety() {
  return envelope(true, {
    group: "G05",
    engine: "supplier",
    path: "/api/final-wave/suppliers",
    live: false,
    dryRun: true,
    salesEnabled: process.env.BUZZARD_SALES_ENABLED === "1",
    stockBuy: "BLOCKED",
    networkEnabled: networkEnabled(),
    accessStatus: "EXTERNAL ACCESS REQUIRED",
    adapters: ["api", "xml", "csv", "manual"],
    purchased: false,
    realMoneyMovement: false,
  });
}

function creditAccount(supplierId) {
  return getDb().prepare("SELECT * FROM g05_http_credit WHERE supplier_id = ?").get(supplierId);
}

function snapshotCredit(row) {
  if (!row) return null;
  return {
    supplierId: row.supplier_id,
    currency: row.currency,
    limit: row.credit_limit,
    balance: row.balance,
    available: row.available,
    live: false,
    dryRun: true,
    realMoneyMovement: false,
  };
}

function register(app) {
  app.get("/api/final-wave/suppliers", (req, res) => {
    json(res, 200, safety());
  });

  app.get("/api/final-wave/suppliers/health", (req, res) => {
    json(res, 200, safety());
  });

  app.get("/api/final-wave/suppliers/discovery", (req, res) => {
    json(res, 200, discover(req.query && req.query.query));
  });

  app.get("/api/final-wave/suppliers/access/:supplierId", (req, res) => {
    const supplierId = req.params.supplierId;
    const configured = credentialsConfigured(supplierId);
    json(
      res,
      200,
      envelope(true, {
        supplierId,
        adapter: "api",
        dryRunAvailable: true,
        credentialsConfigured: configured,
        accessStatus: configured ? "DRY_RUN" : "EXTERNAL ACCESS REQUIRED",
        live: false,
      })
    );
  });

  app.post("/api/final-wave/suppliers/adapters/api", (req, res) => {
    if (networkEnabled()) {
      json(res, 409, fail("LIVE_SUPPLIER_CALL_BLOCKED"));
      return;
    }
    const supplierId = (req.body && req.body.supplierId) || TEST_SUPPLIER_ID;
    const records = apiRecords(supplierId);
    persistFeed(supplierId, "api", records);
    json(
      res,
      200,
      envelope(true, {
        supplierId,
        source: "api",
        records,
        accessStatus: credentialsConfigured(supplierId) ? "DRY_RUN" : "EXTERNAL ACCESS REQUIRED",
        code: "API_ADAPTER_DRY_RUN",
      })
    );
  });

  app.post("/api/final-wave/suppliers/adapters/xml", (req, res) => {
    const supplierId = (req.body && req.body.supplierId) || TEST_SUPPLIER_ID;
    const xml = (req.body && req.body.xml) || (loadTestFeeds()[supplierId] && loadTestFeeds()[supplierId].xmlFeed) || "";
    const parsed = parseXml(xml);
    if (!parsed.ok) {
      recordError(parsed.code, parsed.code);
      json(res, 400, fail(parsed.code));
      return;
    }
    persistFeed(supplierId, "xml", parsed.records);
    json(res, 200, envelope(true, { supplierId, source: "xml", records: parsed.records, code: "XML_INGEST_DRY_RUN" }));
  });

  app.post("/api/final-wave/suppliers/adapters/csv", (req, res) => {
    const supplierId = (req.body && req.body.supplierId) || TEST_SUPPLIER_ID;
    const csv = (req.body && req.body.csv) || (loadTestFeeds()[supplierId] && loadTestFeeds()[supplierId].csvFeed) || "";
    const parsed = parseCsv(csv);
    if (!parsed.ok) {
      recordError(parsed.code, parsed.code);
      json(res, 400, fail(parsed.code));
      return;
    }
    persistFeed(supplierId, "csv", parsed.records);
    json(res, 200, envelope(true, { supplierId, source: "csv", records: parsed.records, code: "CSV_INGEST_DRY_RUN" }));
  });

  app.post("/api/final-wave/suppliers/adapters/manual", (req, res) => {
    const supplierId = (req.body && req.body.supplierId) || TEST_SUPPLIER_ID;
    const records = (req.body && req.body.records) || [];
    if (!Array.isArray(records) || !records.length) {
      json(res, 400, fail("MANUAL_RECORDS_REQUIRED"));
      return;
    }
    persistFeed(supplierId, "manual", records);
    json(res, 200, envelope(true, { supplierId, source: "manual", records, code: "MANUAL_INGEST_DRY_RUN" }));
  });

  app.post("/api/final-wave/suppliers/select", (req, res) => {
    const offers = ((req.body && req.body.offers) || []).filter((offer) => Number(offer.stock) > 0 && Number(offer.cost) >= 0);
    if (!offers.length) {
      json(res, 400, fail("NO_SELECTABLE_SUPPLIER"));
      return;
    }
    const ranked = [...offers].sort((a, b) => Number(a.cost) - Number(b.cost) || Number(b.stock) - Number(a.stock));
    json(res, 200, envelope(true, { selected: ranked[0], code: "SUPPLIER_SELECTED_DRY_RUN" }));
  });

  app.post("/api/final-wave/suppliers/price-sync", (req, res) => {
    if (networkEnabled()) {
      json(res, 409, fail("LIVE_SUPPLIER_CALL_BLOCKED"));
      return;
    }
    const supplierId = (req.body && req.body.supplierId) || TEST_SUPPLIER_ID;
    const format = (req.body && req.body.integrationType) || "api";
    let records = apiRecords(supplierId);
    if (format === "xml") records = parseXml((loadTestFeeds()[supplierId] || {}).xmlFeed || "").records;
    if (format === "csv") records = parseCsv((loadTestFeeds()[supplierId] || {}).csvFeed || "").records;
    if (format === "manual") records = (req.body && req.body.records) || [];
    const offers = toOffers(supplierId, records, `${format}:dry-run`);
    persistFeed(supplierId, `price-${format}`, offers);
    json(
      res,
      200,
      envelope(true, {
        supplierId,
        offers,
        chargeable: false,
        purchased: false,
        code: "PRICE_SYNC_DRY_RUN",
      })
    );
  });

  app.post("/api/final-wave/suppliers/stock-sync", (req, res) => {
    if (networkEnabled()) {
      json(res, 409, fail("LIVE_SUPPLIER_CALL_BLOCKED"));
      return;
    }
    const supplierId = (req.body && req.body.supplierId) || TEST_SUPPLIER_ID;
    const format = (req.body && req.body.integrationType) || "api";
    let records = apiRecords(supplierId);
    if (format === "xml") records = parseXml((loadTestFeeds()[supplierId] || {}).xmlFeed || "").records;
    if (format === "csv") records = parseCsv((loadTestFeeds()[supplierId] || {}).csvFeed || "").records;
    const offers = toOffers(supplierId, records, `${format}:dry-run`);
    persistFeed(supplierId, `stock-${format}`, offers);
    json(
      res,
      200,
      envelope(true, {
        supplierId,
        offers,
        purchased: false,
        stockBuy: "BLOCKED",
        code: "STOCK_SYNC_DRY_RUN",
      })
    );
  });

  app.post("/api/final-wave/suppliers/credit/open", (req, res) => {
    const supplierId = (req.body && req.body.supplierId) || TEST_SUPPLIER_ID;
    const limit = Number((req.body && req.body.limit) || 0);
    const now = new Date().toISOString();
    getDb()
      .prepare(
        "INSERT OR REPLACE INTO g05_http_credit (supplier_id, currency, credit_limit, balance, available, updated_at) VALUES (?, ?, ?, ?, ?, ?)"
      )
      .run(supplierId, "EUR", limit, 0, limit, now);
    json(res, 200, envelope(true, { account: snapshotCredit(creditAccount(supplierId)), code: "CREDIT_ACCOUNT_OPENED" }));
  });

  app.post("/api/final-wave/suppliers/credit/apply", (req, res) => {
    const supplierId = (req.body && req.body.supplierId) || TEST_SUPPLIER_ID;
    const amount = Number((req.body && req.body.amount) || 0);
    const row = creditAccount(supplierId);
    if (!row) {
      json(res, 400, fail("CREDIT_ACCOUNT_MISSING"));
      return;
    }
    if (!(amount > 0)) {
      json(res, 400, fail("INVALID_CREDIT_AMOUNT"));
      return;
    }
    if (row.credit_limit > 0 && amount > row.available) {
      json(res, 400, fail("CREDIT_LIMIT_EXCEEDED"));
      return;
    }
    const balance = row.balance + amount;
    const available = Math.max(0, row.credit_limit - balance);
    getDb()
      .prepare("UPDATE g05_http_credit SET balance = ?, available = ?, updated_at = ? WHERE supplier_id = ?")
      .run(balance, available, new Date().toISOString(), supplierId);
    json(res, 200, envelope(true, { account: snapshotCredit(creditAccount(supplierId)), code: "CREDIT_APPLIED_DRY_RUN" }));
  });

  app.get("/api/final-wave/suppliers/credit/:supplierId", (req, res) => {
    const row = creditAccount(req.params.supplierId);
    if (!row) {
      json(res, 404, fail("CREDIT_ACCOUNT_MISSING"));
      return;
    }
    json(res, 200, envelope(true, { account: snapshotCredit(row) }));
  });

  app.post("/api/final-wave/suppliers/bridges", (req, res) => {
    const sku = (req.body && (req.body.sku || req.body.supplierSku)) || "";
    const ean = (req.body && req.body.ean) || "";
    const productId = resolveProductId(sku, ean);
    json(
      res,
      200,
      envelope(true, {
        product: { found: Boolean(productId), productId, sku },
        inventory: { found: Boolean(productId), productId, supplierOfferId: sku },
        order: { found: false, orderId: (req.body && req.body.orderId) || null },
        code: "IDENTITY_BRIDGE",
      })
    );
  });

  app.post("/api/final-wave/suppliers/stock-buy", (req, res) => {
    json(res, 409, fail("STOCK_BUY_BLOCKED", { purchased: false, stockBuy: "BLOCKED" }));
  });

  app.post("/api/final-wave/suppliers/purchase", (req, res) => {
    json(res, 409, fail("REAL_PURCHASE_BLOCKED", { purchased: false, realMoneyMovement: false }));
  });

  app.post("/api/final-wave/suppliers/live", (req, res) => {
    const supplierId = (req.body && req.body.supplierId) || TEST_SUPPLIER_ID;
    if (!credentialsConfigured(supplierId)) {
      json(res, 403, fail("EXTERNAL ACCESS REQUIRED", { liveCall: false, accessStatus: "EXTERNAL ACCESS REQUIRED" }));
      return;
    }
    json(res, 409, fail("LIVE_SUPPLIER_CALL_BLOCKED", { liveCall: false }));
  });
}

module.exports = { register, parseXml, parseCsv, safety };
