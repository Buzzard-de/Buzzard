/**
 * Market VAT rules for the isolated Batch 19 database.
 * Does not read cart, checkout, or tax_rates. Does not default a country to DE.
 */
const crypto = require("crypto");

const VAT_STATUS = Object.freeze({
  KNOWN: "KNOWN",
  UNKNOWN: "UNKNOWN",
  EXEMPT: "EXEMPT",
});

function fail(code) {
  const error = new Error(code);
  error.code = code;
  return error;
}

function resolveCountryVat(marketRates, country) {
  if (country == null || String(country).trim() === "") {
    return { ok: false, code: "empty_country" };
  }
  const code = String(country).trim().toUpperCase();
  if (!Object.prototype.hasOwnProperty.call(marketRates, code)) {
    return { ok: false, code: "unknown_country", country: code };
  }
  const fraction = marketRates[code];
  if (typeof fraction !== "number" || !Number.isFinite(fraction)) {
    return { ok: false, code: "invalid_rate", country: code };
  }
  return {
    ok: true,
    country: code,
    vatStatus: VAT_STATUS.KNOWN,
    vatRate: fraction * 100,
    basis: "fraction_to_percent",
  };
}

function validateVat({ vatStatus, vatRate, exemptEvidence }) {
  if (!Object.values(VAT_STATUS).includes(vatStatus)) throw fail("invalid_vat_status");
  if (vatStatus === VAT_STATUS.UNKNOWN) {
    if (vatRate != null) throw fail("missing_rate_must_stay_null");
    return { vatStatus, vatRate: null };
  }
  if (vatStatus === VAT_STATUS.EXEMPT) {
    if (exemptEvidence !== true) throw fail("exempt_evidence_required");
    if (vatRate != null) throw fail("exempt_rate_must_stay_null");
    return { vatStatus, vatRate: null };
  }
  if (typeof vatRate !== "number" || !Number.isFinite(vatRate) || vatRate < 0 || vatRate > 100) {
    throw fail("invalid_rate");
  }
  return { vatStatus, vatRate };
}

function saveMarketPrice(db, input) {
  if (input.country == null || String(input.country).trim() === "") throw fail("empty_country");
  const country = String(input.country).trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(country)) throw fail("invalid_country");
  if (Array.isArray(input.knownCountries) && !input.knownCountries.includes(country)) {
    throw fail("unknown_country");
  }
  const vat = validateVat(input);
  const now = input.calculatedAt || new Date().toISOString();
  const existing = db.prepare(
    "SELECT * FROM market_prices WHERE product_id = ? AND country_code = ?"
  ).get(input.productId, country);
  const id = existing?.id || `mkt_${crypto.randomBytes(6).toString("hex")}`;
  if (existing) {
    db.prepare(`
      UPDATE market_prices
      SET retail_amount = ?, retail_currency = ?, vat_status = ?, vat_rate = ?, vat_source = ?, calculated_at = ?
      WHERE id = ?
    `).run(
      input.retailAmount ?? null,
      input.retailCurrency || null,
      vat.vatStatus,
      vat.vatRate,
      input.vatSource || null,
      now,
      id
    );
  } else {
    db.prepare(`
      INSERT INTO market_prices(
        id, product_id, country_code, retail_amount, retail_currency, vat_status, vat_rate, vat_source, calculated_at
      ) VALUES (?,?,?,?,?,?,?,?,?)
    `).run(
      id,
      input.productId,
      country,
      input.retailAmount ?? null,
      input.retailCurrency || null,
      vat.vatStatus,
      vat.vatRate,
      input.vatSource || null,
      now
    );
  }
  return db.prepare("SELECT * FROM market_prices WHERE id = ?").get(id);
}

function recordVatOverride(db, input) {
  if (!input.actorId || input.oldValue === undefined || input.newValue === undefined || !input.changedAt || !input.reason) {
    throw fail("incomplete_override");
  }
  if (input.country == null || String(input.country).trim() === "") throw fail("empty_country");
  const id = `ovr_${crypto.randomBytes(6).toString("hex")}`;
  db.prepare(`
    INSERT INTO vat_overrides(
      id, product_id, country_code, old_value_json, new_value_json, actor_id, changed_at, reason
    ) VALUES (?,?,?,?,?,?,?,?)
  `).run(
    id,
    input.productId,
    String(input.country).toUpperCase(),
    JSON.stringify(input.oldValue),
    JSON.stringify(input.newValue),
    input.actorId,
    input.changedAt,
    input.reason
  );
  return db.prepare("SELECT * FROM vat_overrides WHERE id = ?").get(id);
}

module.exports = {
  VAT_STATUS,
  resolveCountryVat,
  validateVat,
  saveMarketPrice,
  recordVatOverride,
};
