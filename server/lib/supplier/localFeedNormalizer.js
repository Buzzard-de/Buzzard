/**
 * Local supplier feed check. Rows stay in memory. Nothing is imported or ordered.
 */
const { validateGtin, validateMpn } = require("./supplierIdentity");

function parseCsv(text) {
  const lines = String(text || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (!lines.length) return { ok: false, code: "FEED_EMPTY", rows: [], written: false, liveImport: false };
  const headers = lines[0].split(",").map((cell) => cell.trim().toLowerCase());
  const rows = lines.slice(1).map((line) => {
    const cells = line.split(",");
    const row = {};
    headers.forEach((header, index) => {
      row[header] = String(cells[index] || "").trim();
    });
    const gtin = validateGtin(row.gtin || row.ean || "");
    const mpn = validateMpn(row.mpn || "");
    return {
      sku: row.sku || "",
      title: row.title || row.name || "",
      gtinOk: gtin.ok === true,
      mpnOk: mpn.ok === true,
      accepted: Boolean(row.sku) && gtin.ok === true,
    };
  });
  return {
    ok: true,
    written: false,
    liveImport: false,
    orderSubmitted: false,
    rowCount: rows.length,
    accepted: rows.filter((row) => row.accepted).length,
    rows,
  };
}

function pickTag(block, tag) {
  const match = block.match(new RegExp(`<${tag}[^>]*>([^<]*)</${tag}>`, "i"));
  return match ? match[1].trim() : "";
}

function parseXml(text) {
  const blocks = String(text || "").match(/<(item|product)\b[^>]*>[\s\S]*?<\/\1>/gi) || [];
  if (!blocks.length) return { ok: false, code: "FEED_EMPTY", rows: [], written: false, liveImport: false };
  const rows = blocks.map((block) => {
    const sku = pickTag(block, "sku");
    const gtin = validateGtin(pickTag(block, "gtin") || pickTag(block, "ean"));
    const mpn = validateMpn(pickTag(block, "mpn"));
    return {
      sku,
      title: pickTag(block, "title") || pickTag(block, "name"),
      gtinOk: gtin.ok === true,
      mpnOk: mpn.ok === true,
      accepted: Boolean(sku) && gtin.ok === true,
    };
  });
  return {
    ok: true,
    written: false,
    liveImport: false,
    orderSubmitted: false,
    rowCount: rows.length,
    accepted: rows.filter((row) => row.accepted).length,
    rows,
  };
}

function parseJson(text) {
  let parsed;
  try {
    parsed = JSON.parse(String(text || ""));
  } catch {
    return { ok: false, code: "FEED_INVALID", rows: [], written: false, liveImport: false, orderSubmitted: false };
  }
  const list = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed?.items)
      ? parsed.items
      : Array.isArray(parsed?.products)
        ? parsed.products
        : null;
  if (!list || !list.length) {
    return { ok: false, code: "FEED_EMPTY", rows: [], written: false, liveImport: false, orderSubmitted: false };
  }
  const rows = list.map((record) => {
    const source = record && typeof record === "object" ? record : {};
    const sku = String(source.sku || "").trim();
    const gtin = validateGtin(source.gtin || source.ean || "");
    const mpn = validateMpn(source.mpn || "");
    return {
      sku,
      title: String(source.title || source.name || "").trim(),
      gtinOk: gtin.ok === true,
      mpnOk: mpn.ok === true,
      accepted: Boolean(sku) && gtin.ok === true,
    };
  });
  return {
    ok: true,
    written: false,
    liveImport: false,
    orderSubmitted: false,
    rowCount: rows.length,
    accepted: rows.filter((row) => row.accepted).length,
    rows,
  };
}

module.exports = { parseCsv, parseXml, parseJson };
