/**
 * AB27 standard VAT snapshot. Filing stays human-approved.
 * Snapshot is not a live tax authority feed.
 */
const { roundMoney } = require("./commerceValidation");
const { checkVatId, liveViesAdapter } = require("./viesAdapter");

const SNAPSHOT = Object.freeze({
  retrievedAt: "2026-10-22",
  source: "https://taxation-customs.ec.europa.eu/vat-rates_en",
  note: "Standard rates only. Reduced rates and filings require a licensed tax engine + human review.",
  table: "data/standard-vat.json",
  status: "data/vat-rate-status.json",
});

const STANDARD_VAT = Object.freeze(require("../../../data/standard-vat.json"));
const RATE_STATUS = Object.freeze(require("../../../data/vat-rate-status.json"));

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
    rateStatus: "UNVERIFIED_SNAPSHOT",
    verified: false,
    verifiedLive: false,
    chargeable: false,
    vatRateVerified: false,
    filingReady: false,
  };
}

function vatCollectionDecision(source = {}) {
  const chargeable = source.chargeable === true;
  const vatRateVerified = source.vatRateVerified === true;
  const rateStatus = source.rateStatus || "UNVERIFIED_SNAPSHOT";
  if (!chargeable || !vatRateVerified || rateStatus !== "VERIFIED") {
    return {
      ok: false,
      code: source.code === "VAT_UNKNOWN" ? "VAT_UNKNOWN" : "RATE_WAITING",
      chargeable: false,
      vatRateVerified: false,
      rateStatus,
      vat: null,
      gross: null,
      advantageApplied: false,
      treatedMissingAsZero: false,
      collectable: false,
    };
  }
  return {
    ok: true,
    code: "VERIFIED",
    chargeable: true,
    vatRateVerified: true,
    rateStatus,
    vat: source.vat,
    gross: source.gross,
    advantageApplied: source.advantageApplied === true,
    treatedMissingAsZero: false,
    collectable: true,
  };
}

function assessRateWindow({ validFrom, validUntil, onDate } = {}) {
  if (!validFrom || !validUntil) return { ok: false, code: "RATE_WINDOW_MISSING", chargeable: false };
  const day = String(onDate || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return { ok: false, code: "RATE_DATE_INVALID", chargeable: false };
  if (day < validFrom) return { ok: false, code: "RATE_NOT_YET_VALID", chargeable: false };
  if (day > validUntil) return { ok: false, code: "RATE_EXPIRED", chargeable: false };
  return { ok: true, code: "RATE_WINDOW_OPEN", chargeable: false };
}

function calculateVatAmount({ net, rate } = {}) {
  const netAmount = Number(net);
  const rateAmount = Number(rate);
  if (!Number.isFinite(netAmount) || netAmount < 0 || !Number.isFinite(rateAmount) || rateAmount < 0) {
    return { ok: false, code: "AMOUNT_INVALID", vat: null, gross: null, treatedMissingAsZero: false, appliesCountryRate: false };
  }
  const roundedNet = roundMoney(netAmount);
  const vat = roundMoney((roundedNet * rateAmount) / 100);
  return {
    ok: true,
    code: "ROUNDED",
    rounding: "HALF_UP_CENT",
    net: roundedNet,
    vat,
    gross: roundMoney(roundedNet + vat),
    currency: "EUR",
    appliesCountryRate: false,
    verifiedLive: false,
  };
}

function rateRecord(country, taxClass) {
  if (taxClass === "reduced") {
    return {
      country,
      taxClass,
      rate: null,
      snapshotRate: null,
      status: RATE_STATUS.reduced.status,
      source: RATE_STATUS.source,
      retrievedAt: RATE_STATUS.retrievedAt,
      validFrom: RATE_STATUS.reduced.validFrom,
      validUntil: RATE_STATUS.reduced.validUntil,
      verified: false,
      chargeable: false,
    };
  }
  return {
    country,
    taxClass: "standard",
    rate: null,
    snapshotRate: getStandardVat(country),
    status: RATE_STATUS.standard.status,
    source: RATE_STATUS.source,
    retrievedAt: RATE_STATUS.retrievedAt,
    validFrom: RATE_STATUS.standard.validFrom,
    validUntil: RATE_STATUS.standard.validUntil,
    verified: RATE_STATUS.standard.verified === true,
    chargeable: false,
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
  if (input.productClass && input.productClass !== input.taxClass) {
    return { ok: false, code: "CLASS_MISMATCH", country, rate: null, verifiedLive: false, filed: false, chargeable: false };
  }
  if (input.taxClass !== "standard" && input.taxClass !== "reduced") {
    return { ok: false, code: "TAX_CLASS_UNKNOWN", rate: null, verifiedLive: false, filed: false };
  }
  const record = rateRecord(country, input.taxClass);
  const window = assessRateWindow({ validFrom: record.validFrom, validUntil: record.validUntil, onDate: input.onDate });
  const customerType = input.customerType === "B2B" ? "B2B" : "B2C";
  let vies = null;
  if (customerType === "B2B") {
    vies = checkVatId({ country, vatId: input.vatId, adapter: input.adapter || liveViesAdapter(), at: input.onDate });
  }
  const waiting = record.taxClass === "reduced" || record.status !== "VERIFIED" || record.verified !== true || window.code !== "RATE_WINDOW_OPEN";
  const row = {
    ok: false,
    code: record.taxClass === "reduced" ? "REDUCED_RATE_UNVERIFIED" : (window.code === "RATE_EXPIRED" ? "RATE_EXPIRED" : "RATE_WAITING"),
    country,
    germanySeparate: country === "DE",
    customerType,
    taxClass: record.taxClass,
    productClass: input.productClass || null,
    rate: null,
    snapshotRate: record.snapshotRate,
    rateStatus: record.status,
    source: record.source,
    retrievedAt: record.retrievedAt,
    validFrom: record.validFrom,
    validUntil: record.validUntil,
    windowCode: window.code,
    net: roundMoney(Number(input.netAmount)),
    vat: null,
    gross: null,
    currency: "EUR",
    chargeable: false,
    verified: false,
    verifiedLive: false,
    filed: false,
    elsterLive: false,
    paymentAuthority: false,
    viesCode: vies ? vies.code : null,
    advantageApplied: false,
    vatIdVerified: false,
  };
  if (waiting) row.chargeable = false;
  quoteHistory.push({ country, code: row.code, customerType, net: row.net, vat: null, at: new Date().toISOString() });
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
  vatCollectionDecision,
  assessRateWindow,
  calculateVatAmount,
  rateRecord,
  quoteLocalTax,
  taxQuoteReport,
  clearTaxQuotes,
  RATE_STATUS,
};
