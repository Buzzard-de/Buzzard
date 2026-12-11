"use strict";

const { validateGtin } = require("../../supplier/supplierIdentity");

function parseXml(xml) {
  const rows = [];
  const blocks = String(xml || "").match(/<item\b[^>]*>[\s\S]*?<\/item>/gi) || [];
  for (const block of blocks) {
    const row = {};
    for (const tag of block.matchAll(/<([a-zA-Z0-9_]+)>([^<]*)<\/\1>/g)) {
      row[tag[1].toLowerCase()] = tag[2].trim();
    }
    rows.push(row);
  }
  return rows;
}

function parseCsv(text) {
  const lines = String(text || "").trim().split(/\r?\n/).filter(Boolean);
  if (lines.length < 2) return [];
  const headers = lines[0].split(",").map((cell) => cell.trim());
  return lines.slice(1).map((line) => {
    const cells = line.split(",");
    const row = {};
    headers.forEach((header, index) => {
      row[header] = String(cells[index] || "").trim();
    });
    return row;
  });
}

function rowsFrom(input) {
  if (input.format === "csv") return { ok: true, rows: parseCsv(input.body) };
  if (input.format === "xml") return { ok: true, rows: parseXml(input.body) };
  if (input.format === "json" || input.format === "rest") {
    const body = input.body;
    const rows = Array.isArray(body) ? body : body && Array.isArray(body.items) ? body.items : null;
    if (!rows) return { ok: false, code: "SCHEMA_INVALID", rows: [] };
    return { ok: true, rows };
  }
  if (input.format === "manual") return { ok: true, rows: Array.isArray(input.rows) ? input.rows : [] };
  return { ok: false, code: "FORMAT_UNSUPPORTED", rows: [] };
}

const ALIASES = {
  ean: "gtin",
  artikelnummer: "sku",
  hersteller: "mpn",
  herstellernummer: "mpn",
  bestand: "qty",
  menge: "qty",
  preis: "price",
  waehrung: "currency",
  währung: "currency",
  lieferzeit: "delivery",
  variante: "variant",
};

function mapRow(row, mapping = {}) {
  const next = {};
  for (const [key, value] of Object.entries(row || {})) {
    const lower = String(key).toLowerCase();
    next[lower] = value;
    const alias = ALIASES[lower];
    if (alias && next[alias] == null) next[alias] = value;
  }
  for (const [target, source] of Object.entries(mapping)) {
    if (next[String(source).toLowerCase()] != null) next[target] = next[String(source).toLowerCase()];
  }
  return next;
}

function normalizeSupplierRow(row) {
  const mapped = mapRow(row);
  if (!mapped.sku && !mapped.gtin) {
    return { ok: false, code: "ROW_IDENTITY_MISSING", row: mapped, network: false, catalogWrite: false, orderSent: false };
  }
  return { ok: true, code: "SUPPLIER_NORMALIZED", row: mapped, network: false, catalogWrite: false, orderSent: false, chargeable: false, commercialStarted: false };
}

const DAY_MS = 24 * 60 * 60 * 1000;
const FORMATS = new Set(["csv", "xml", "json", "rest", "manual"]);

function createSupplierProfile(input = {}) {
  if (input.credentials || input.secret || input.apiKey || input.endpoint) {
    return { ok: false, code: "LIVE_SUPPLIER_BLOCKED", network: false, paidApi: false, catalogWrite: false };
  }
  const id = String(input.id || "").trim();
  const format = String(input.format || "").trim();
  if (!id || !FORMATS.has(format)) return { ok: false, code: "PROFILE_INVALID", network: false, catalogWrite: false };
  return {
    ok: true,
    code: "SUPPLIER_PROFILE",
    profile: { id, format, currency: input.currency || "EUR", network: false, credentials: null },
    catalogWrite: false,
  };
}

function matchSupplierPrice(record, quote) {
  if (!record || !quote || record.sku !== quote.sku) {
    return { ok: false, code: "SUPPLIER_SKU_MISMATCH", chargeable: false, catalogWrite: false };
  }
  if (record.variant && quote.variant && record.variant !== quote.variant) {
    return { ok: false, code: "SUPPLIER_VARIANT_MISMATCH", chargeable: false, catalogWrite: false };
  }
  return { ok: true, code: "SUPPLIER_PRICE_MATCHED", chargeable: false, catalogWrite: false };
}

function intakeSupplierFeed(input = {}) {
  const supplierId = String(input.supplierId || "").trim();
  const kind = String(input.kind || "product");
  const allowed = new Set(["product", "stock", "price", "order-status"]);
  if (input.credentials || input.secret || input.apiKey || input.endpoint) {
    return { ok: false, code: "LIVE_SUPPLIER_BLOCKED", network: false, paidApi: false, orderSent: false, catalogWrite: false, commercialStarted: false, shownAsExact: false };
  }
  if (!supplierId) {
    return { ok: false, code: "SUPPLIER_REQUIRED", network: false, paidApi: false, orderSent: false, catalogWrite: false, commercialStarted: false };
  }
  if (!allowed.has(kind)) {
    return { ok: false, code: "FEED_KIND_UNSUPPORTED", network: false, paidApi: false, orderSent: false, catalogWrite: false, commercialStarted: false };
  }
  const parsed = rowsFrom(input);
  const errors = [];
  const applied = [];
  const duplicates = [];
  const seen = new Set();
  const known = new Map((input.known || []).map((row) => [String(row.sku), String(row.gtin)]));
  const skuGtin = new Map();
  const conflicts = [];
  const now = Date.now();
  if (!parsed.ok) errors.push({ code: parsed.code });
  for (const raw of parsed.rows) {
    const row = mapRow(raw, input.mapping);
    const gtin = validateGtin(row.gtin || row.ean);
    if (!gtin.ok) {
      errors.push({ code: gtin.code || "GTIN_INVALID", sku: row.sku || null });
      continue;
    }
    const key = `${supplierId}:${kind}:${gtin.value}`;
    if (seen.has(key)) {
      duplicates.push({ gtin: gtin.value, sku: row.sku || null });
      continue;
    }
    seen.add(key);
    if (row.sku && known.has(String(row.sku)) && known.get(String(row.sku)) !== gtin.value) {
      errors.push({ code: "GTIN_MISMATCH", sku: row.sku });
      continue;
    }
    if (row.sku && skuGtin.has(String(row.sku)) && skuGtin.get(String(row.sku)) !== gtin.value) {
      conflicts.push({ code: "SUPPLIER_CONFLICT", sku: row.sku });
      errors.push({ code: "SUPPLIER_CONFLICT", sku: row.sku });
      continue;
    }
    if (row.sku) skuGtin.set(String(row.sku), gtin.value);
    const updatedAt = Number(row.updatedat || row.updated_at || row.updatedAt);
    const fresh = Number.isFinite(updatedAt) && updatedAt <= now && now - updatedAt <= DAY_MS;
    applied.push({
      supplierId,
      kind,
      sku: row.sku || null,
      mpn: row.mpn || row.manufacturer_code || null,
      gtin: gtin.value,
      variant: row.variant || null,
      qty: row.qty != null && row.qty !== "" ? Number(row.qty) : null,
      price: row.price != null && row.price !== "" ? Number(row.price) : null,
      currency: row.currency || input.currency || "EUR",
      delivery: row.delivery || null,
      updatedAt: Number.isFinite(updatedAt) ? updatedAt : null,
      stale: !fresh,
      definitive: false,
      shownAsExact: false,
      status: row.status || null,
      chargeable: false,
      orderSent: false,
      catalogWrite: false,
    });
  }
  const attempts = Number(input.attempts || 0) + (errors.length ? 1 : 0);
  const ok = parsed.ok && errors.length === 0;
  return {
    ok,
    code: ok ? "SUPPLIER_FEED_DRAFT" : attempts >= 3 ? "EXPERT_REVIEW" : "SUPPLIER_FEED_ERROR",
    supplierId,
    kind,
    format: input.format || "unknown",
    profile: { id: supplierId, format: input.format || "unknown", network: false, credentials: null },
    applied,
    normalized: applied,
    duplicates,
    conflicts,
    errors,
    attempts,
    queue: ok ? "READY" : attempts >= 3 ? "EXPERT_REVIEW" : "RETRY",
    network: false,
    paidApi: false,
    health: { network: false, paidApi: false, status: ok ? "LOCAL_FIXTURE" : "DEGRADED" },
    orderSent: false,
    shownAsExact: false,
    catalogWrite: false,
    commercialStarted: false,
  };
}

module.exports = { intakeSupplierFeed, parseCsv, parseXml, createSupplierProfile, matchSupplierPrice, normalizeSupplierRow, mapRow };
