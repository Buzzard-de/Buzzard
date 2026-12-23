/**
 * Part 8 — Tax calculation foundation (no hard-coded wrong VAT for go-live)
 */
const { roundMoney } = require("./commerceValidation");
const standardVat = require("../../../data/standard-vat.json");
const { resolveMarketCurrency } = require("./eu27ReadinessGates");

const VAT_BY_COUNTRY = Object.freeze({ ...standardVat });
const COUNTRY_ALIAS = Object.freeze({ GR: "EL" });
const TABLE_SOURCE = Object.freeze({
  id: "local-standard-vat",
  verified: false,
  chargeable: false,
});

function canonicalCountry(country) {
  const code = String(country || "DE").trim().toUpperCase();
  return COUNTRY_ALIAS[code] || code;
}

function getTaxRate(country) {
  return VAT_BY_COUNTRY[canonicalCountry(country)] ?? null;
}

function calculateTax({ country = "DE", subtotal = 0, discount = 0 } = {}) {
  const rate = getTaxRate(country);
  if (rate === null) {
    return {
      ok: false,
      code: "tax_rate_unknown",
      message: `No tax rate configured for country ${country}`,
      blocked: true,
    };
  }

  const base = roundMoney(Math.max(0, Number(subtotal) - Number(discount)));
  const tax = roundMoney((base * rate) / 100);

  return {
    ok: true,
    country: canonicalCountry(country),
    requestedCountry: String(country || "DE").toUpperCase(),
    rate,
    taxBase: base,
    tax,
    currency: resolveMarketCurrency(country, "UNKNOWN") || "UNKNOWN",
    provider: "foundation",
    dryRun: true,
    taxAdvice: false,
    liveService: false,
    chargeable: false,
    vatRateVerified: false,
    rateStatus: "UNVERIFIED_SNAPSHOT",
    estimateOnly: true,
    source: TABLE_SOURCE,
  };
}

function getProviderHealth() {
  return {
    provider: "foundation",
    status: "READY",
    countriesConfigured: Object.keys(VAT_BY_COUNTRY).length,
    note: "Replace with real tax engine before go-live",
  };
}

module.exports = {
  VAT_BY_COUNTRY,
  canonicalCountry,
  getTaxRate,
  calculateTax,
  getProviderHealth,
};
