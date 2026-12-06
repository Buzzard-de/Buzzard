/**
 * Part 8 — Tax calculation foundation (no hard-coded wrong VAT for go-live)
 */
const { roundMoney } = require("./commerceValidation");
const { STANDARD_VAT, getStandardVat } = require("./ab27Tax");

const VAT_BY_COUNTRY = STANDARD_VAT;

function getTaxRate(country) {
  return getStandardVat(country);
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
    country: String(country).toUpperCase(),
    rate,
    taxBase: base,
    tax,
    currency: "EUR",
    provider: "foundation",
    dryRun: true,
    taxAdvice: false,
    liveService: false,
    chargeable: false,
    vatRateVerified: false,
    rateStatus: "UNVERIFIED_SNAPSHOT",
    estimateOnly: true,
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
  getTaxRate,
  calculateTax,
  getProviderHealth,
};
