/**
 * AB27 standard VAT snapshot. Filing stays human-approved.
 * Snapshot is not a live tax authority feed.
 */
const { roundMoney } = require("./commerceValidation");

const SNAPSHOT = Object.freeze({
  retrievedAt: "2026-10-22",
  source: "https://taxation-customs.ec.europa.eu/vat-rates_en",
  note: "Standard rates only. Reduced rates and filings require a licensed tax engine + human review.",
  table: "data/standard-vat.json",
});

const STANDARD_VAT = Object.freeze(require("../../../data/standard-vat.json"));

const AB27 = Object.freeze(Object.keys(STANDARD_VAT));
const quoteHistory = [];

function getStandardVat(country) {
  const code = String(country || "").toUpperCase();
  const mapped = code === "GR" ? "EL" : code;
  return STANDARD_VAT[mapped] ?? null;
}

function estimateVat({ country, netAmount = 0 } = {}) {
  const rate = getStandardVat(country);
  if (rate == null) {
    return { ok: false, code: "VAT_UNKNOWN", blocked: true, country };
  }
  const net = roundMoney(Math.max(0, Number(netAmount) || 0));
  const vat = roundMoney((net * rate) / 100);
  return {
    ok: true,
    country: String(country).toUpperCase(),
    rate,
    net,
    vat,
    gross: roundMoney(net + vat),
    currency: "EUR",
    snapshot: SNAPSHOT,
    filingReady: false,
  };
}

function countryOf(value) {
  const code = String(value || "").trim().toUpperCase();
  return code === "GR" ? "EL" : code;
}

function quoteLocalTax(input = {}) {
  const country = countryOf(input.country);
  const deliveryCountry = countryOf(input.deliveryCountry || input.country);
  if (!AB27.includes(country) || !AB27.includes(deliveryCountry)) {
    return { ok: false, code: "COUNTRY_UNSUPPORTED", rate: null, verifiedLive: false, filed: false };
  }
  if (!input.postalCode || country !== deliveryCountry) {
    return { ok: false, code: country === deliveryCountry ? "DELIVERY_INCOMPLETE" : "ADDRESS_MISMATCH", rate: null, verifiedLive: false, filed: false };
  }
  if (input.netAmount == null || input.netAmount === "" || !Number.isFinite(Number(input.netAmount)) || Number(input.netAmount) < 0) {
    return { ok: false, code: "MISSING_NET", rate: null, verifiedLive: false, filed: false, treatedMissingAsZero: false };
  }
  if (!input.taxClass) return { ok: false, code: "TAX_CLASS_REQUIRED", rate: null, verifiedLive: false, filed: false };
  if (input.taxClass === "reduced") {
    return {
      ok: false,
      code: "REDUCED_RATE_UNVERIFIED",
      country,
      rate: null,
      source: SNAPSHOT.source,
      retrievedAt: SNAPSHOT.retrievedAt,
      verifiedLive: false,
      filed: false,
      elsterLive: false,
    };
  }
  if (input.customerType === "B2B") {
    return { ok: false, code: "VIES_UNVERIFIED", country, vat: null, rate: null, verifiedLive: false, filed: false, elsterLive: false };
  }
  if (input.taxClass !== "standard") return { ok: false, code: "TAX_CLASS_UNKNOWN", rate: null, verifiedLive: false, filed: false };
  const estimate = estimateVat({ country, netAmount: input.netAmount });
  const row = {
    ok: estimate.ok,
    code: "SNAPSHOT_ESTIMATE",
    country,
    germanySeparate: country === "DE",
    customerType: "B2C",
    taxClass: "standard",
    rate: estimate.rate,
    rateStatus: "UNVERIFIED_SNAPSHOT",
    source: SNAPSHOT.source,
    retrievedAt: SNAPSHOT.retrievedAt,
    net: estimate.net,
    vat: estimate.vat,
    gross: estimate.gross,
    currency: "EUR",
    verifiedLive: false,
    filed: false,
    elsterLive: false,
    paymentAuthority: false,
  };
  quoteHistory.push({ country, code: row.code, net: row.net, vat: row.vat, at: new Date().toISOString() });
  return row;
}

function taxQuoteReport() {
  const germany = quoteHistory.filter((row) => row.country === "DE");
  const other = quoteHistory.filter((row) => row.country !== "DE");
  return {
    verifiedLive: false,
    filed: false,
    germanyCount: germany.length,
    otherCount: other.length,
    mixed: false,
    rows: quoteHistory.map((row) => ({ ...row })),
  };
}

function clearTaxQuotes() {
  quoteHistory.length = 0;
}

module.exports = {
  SNAPSHOT,
  STANDARD_VAT,
  AB27,
  getStandardVat,
  estimateVat,
  quoteLocalTax,
  taxQuoteReport,
  clearTaxQuotes,
};
