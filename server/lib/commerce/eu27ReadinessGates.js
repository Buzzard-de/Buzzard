/**
 * EU-27 P0 software gates.
 * Diagnostic and fail-closed only. Does not enable sales, payment, tax collection,
 * supplier orders, or live carriers.
 */
const marketCountries = require("../../../data/buzzard_europe_countries.json");
const shippingRules = require("../../../data/buzzard_europe_shipping.json");
const standardVat = require("../../../data/standard-vat.json");
const { isDemoOrTestProduct } = require("../pim/demoProductGuard");
const { isTestOnlySupplier } = require("../supplier/supplierProductionGuard");
const { isSalesEnabled } = require("../salesMode");
const { getEffectiveFlags } = require("./commerceFeatureFlags");

const EU27 = Object.freeze([
  "AT", "BE", "BG", "CY", "CZ", "DE", "DK", "EE", "ES", "FI", "FR", "GR", "HR",
  "HU", "IE", "IT", "LT", "LU", "LV", "MT", "NL", "PL", "PT", "RO", "SE", "SI", "SK",
]);

/** Your Europe standard VAT snapshot, last checked 13/07/2026. Not a chargeable rate. */
const OFFICIAL_STANDARD_VAT = Object.freeze({
  AT: 20, BE: 21, BG: 20, CY: 19, CZ: 21, DE: 19, DK: 25, EE: 24, EL: 24, ES: 21,
  FI: 25.5, FR: 20, HR: 25, HU: 27, IE: 23, IT: 22, LT: 21, LU: 17, LV: 21, MT: 18,
  NL: 21, PL: 23, PT: 23, RO: 21, SE: 25, SI: 22, SK: 23,
});

const EURO_AREA = Object.freeze([
  "AT", "BE", "BG", "CY", "DE", "EE", "ES", "FI", "FR", "GR", "HR", "IE", "IT",
  "LT", "LU", "LV", "MT", "NL", "PT", "SI", "SK",
]);

const SUPPORTED_STOREFRONT_LOCALES = Object.freeze([
  "de", "en", "tr", "ar", "bg", "bs", "cs", "da", "el", "es", "et", "fi", "fr",
  "ga", "hr", "hu", "it", "lb", "lt", "lv", "mk", "mt", "nl", "no", "pl", "pt", "ro", "sk", "sl",
  "sq", "sr", "sv", "uk",
]);

function canonicalVatCountry(code) {
  const country = String(code || "").trim().toUpperCase();
  return country === "GR" ? "EL" : country;
}

function marketCountry(code) {
  const country = String(code || "").trim().toUpperCase();
  return marketCountries.find((row) => row.code === country) || null;
}

function expectedCurrency(code) {
  const country = String(code || "").trim().toUpperCase();
  if (EURO_AREA.includes(country)) return "EUR";
  const row = marketCountry(country);
  return row?.currency || null;
}

function resolveMarketCurrency(code, fallback = "EUR") {
  const country = String(code || "").trim().toUpperCase();
  if (country === "BG") return "EUR";
  const row = marketCountry(country);
  return row?.currency || fallback;
}

function getCountryCurrencyStatus(code) {
  const country = String(code || "").trim().toUpperCase();
  const row = marketCountry(country);
  const expected = expectedCurrency(country);
  return {
    country,
    configuredCurrency: row?.currency || null,
    officialCurrency: expected,
    aligned: Boolean(row && expected && row.currency === expected),
    salesEnabled: isSalesEnabled(),
  };
}

function getCountryTaxStatus(code) {
  const requested = String(code || "").trim().toUpperCase();
  const vatCountry = canonicalVatCountry(requested);
  const row = marketCountry(requested);
  const official = OFFICIAL_STANDARD_VAT[vatCountry] ?? null;
  const server = standardVat[vatCountry] ?? null;
  const storefrontPercent = row ? Math.round(Number(row.taxRate) * 1000) / 10 : null;
  const storefrontMatchesOfficial = official != null && storefrontPercent === official;
  const serverMatchesOfficial = official != null && Number(server) === official;
  return {
    country: requested,
    vatCountry,
    officialStandardRate: official,
    officialSource: "https://europa.eu/youreurope/business/taxation/vat/vat-rules-rates/index_en.htm",
    officialLastChecked: "13/07/2026",
    serverSnapshotRate: server,
    storefrontRatePercent: storefrontPercent,
    storefrontMatchesOfficial,
    serverMatchesOfficial,
    productRate: "UNKNOWN",
    legalApproval: false,
    vatRateVerified: false,
    chargeable: false,
    appliedAsChargeableRate: false,
    mismatch: official == null || !storefrontMatchesOfficial || !serverMatchesOfficial,
  };
}

function listEu27TaxStatus() {
  return EU27.map((code) => getCountryTaxStatus(code));
}

function getShippingCoverage(code) {
  const country = String(code || "").trim().toUpperCase();
  const countryTable = Boolean(shippingRules[country]);
  return {
    country,
    countryTablePresent: countryTable,
    usedDefaultFallback: !countryTable,
    defaultIsCountryTariff: false,
    liveCarrier: false,
    deliveryPromise: false,
    trackingNumber: null,
    realCarrierPrice: "UNKNOWN",
  };
}

function listEu27ShippingCoverage() {
  return EU27.map((code) => getShippingCoverage(code));
}

function evaluateProductSaleGate(product = {}) {
  const demo = isDemoOrTestProduct(product);
  const supplierId = product.supplier_id || product.supplierId || product.supplier_code || product.supplierCode;
  const testSupplier = supplierId ? isTestOnlySupplier({ supplierId }) : false;
  const complianceEvidence = product.complianceEvidence || product.compliance_evidence || null;
  const sanctionsChecked = product.sanctionsChecked === true;
  const purchasePrice = product.purchasePrice ?? product.purchase_price ?? product.supplier_cost_eur ?? null;
  const stockTimestamp = product.stockTimestamp || product.stock_timestamp || null;
  return {
    demoOrTest: demo,
    testOnlySupplier: testSupplier,
    complianceEvidencePresent: Boolean(complianceEvidence),
    sanctionsChecked,
    purchasePrice: purchasePrice == null || purchasePrice === "" ? "UNKNOWN" : purchasePrice,
    stockTimestamp: stockTimestamp || "UNKNOWN",
    sellable: false,
    saleBlocked: true,
    reasons: [
      demo ? "demo_or_test_product" : null,
      testSupplier ? "test_only_supplier" : null,
      !complianceEvidence ? "compliance_evidence_missing" : null,
      !sanctionsChecked ? "sanctions_check_missing" : null,
      purchasePrice == null || purchasePrice === "" ? "purchase_price_unknown" : null,
      !stockTimestamp ? "stock_timestamp_unknown" : null,
      !isSalesEnabled() ? "sales_disabled" : null,
    ].filter(Boolean),
  };
}

function getOssRegistrationStatus() {
  return {
    registered: false,
    status: "UNKNOWN",
    legalApproval: false,
    evidenceClass: "UNKNOWN",
    salesEnabled: isSalesEnabled(),
  };
}

function getPrivacyOperationalStatus() {
  const { listCountryPrivacyGates, evaluateRetentionGate } = require("../customer/customerPrivacyControl");
  const retention = evaluateRetentionGate();
  return {
    eu27Scope: EU27.slice(),
    accountExport: true,
    deletionRequest: true,
    humanApprovalRequired: true,
    autoErasurePipeline: false,
    deletionIsFlagOnly: true,
    inventPii: false,
    operationalClosure: false,
    retentionPolicy: retention.retentionPolicy,
    retentionDays: retention.retentionDays,
    legalBasis: retention.legalBasis,
    exportRedactsSecrets: true,
    unauthorizedAccessBlocked: true,
    countryGates: listCountryPrivacyGates(),
    salesEnabled: isSalesEnabled(),
  };
}

function evaluateCountrySupportGate(code) {
  const status = getSupportLanguageStatus();
  const country = String(code || "").trim().toUpperCase();
  const coverage = status.marketLanguageCoverage.find((row) => row.country === country) || null;
  const missingOfficial = status.missingOfficialLocales.find((row) => row.country === country) || null;
  return {
    country,
    marketLanguage: coverage?.marketLanguage || null,
    localePresent: Boolean(coverage?.localePresent),
    officialLocaleMissing: Boolean(missingOfficial),
    liveStaff: false,
    responseSla: "UNKNOWN",
    saleAllowed: false,
    reasons: [
      "live_staff_unknown",
      coverage?.localePresent ? null : "market_locale_missing",
      missingOfficial ? "official_locale_missing" : null,
    ].filter(Boolean),
  };
}

function evaluateCountryComplianceGate(code) {
  const country = String(code || "").trim().toUpperCase();
  const { evaluateCountryCheckpoint } = require("../compliance/complianceControl");
  const screen = evaluateCountryCheckpoint(country, {
    product: "country-checkpoint",
    endUser: "country-checkpoint",
  });
  return {
    country,
    sanctionsChecked: false,
    productSafetyEvidence: "UNKNOWN",
    saleAllowed: false,
    decision: screen.decision,
    clear: false,
    hold: true,
    liveLists: false,
    checkSucceeded: false,
    historyRecorded: screen.historyRecorded === true,
    reasons: ["sanctions_check_missing", "product_safety_unknown", "live_sanctions_list_missing"],
  };
}

function getSupportLanguageStatus() {
  const missingOfficialLocales = [
    { country: "IE", locale: "ga" },
    { country: "MT", locale: "mt" },
    { country: "LU", locale: "lb" },
  ].filter((row) => !SUPPORTED_STOREFRONT_LOCALES.includes(row.locale));

  return {
    supportModule: true,
    liveStaff: false,
    responseSla: "UNKNOWN",
    missingOfficialLocales,
    marketLanguageCoverage: EU27.map((code) => {
      const row = marketCountry(code);
      return {
        country: code,
        marketLanguage: row?.language || null,
        localePresent: Boolean(row?.language && SUPPORTED_STOREFRONT_LOCALES.includes(row.language)),
      };
    }),
    salesEnabled: isSalesEnabled(),
  };
}

function getSalesSafetySnapshot() {
  const flags = getEffectiveFlags();
  return {
    salesEnabled: flags.salesEnabled,
    paymentEnabled: flags.paymentEnabled,
    supplierOrdersEnabled: flags.supplierOrdersEnabled,
    stripeEnabled: flags.stripeEnabled,
    paypalEnabled: flags.paypalEnabled,
    mockPaymentOnly: flags.mockPaymentOnly,
    checkoutDryRunOnly: flags.checkoutDryRunOnly,
    realMoneyMovement: false,
    realOrderCreation: false,
  };
}

module.exports = {
  EU27,
  OFFICIAL_STANDARD_VAT,
  EURO_AREA,
  canonicalVatCountry,
  expectedCurrency,
  resolveMarketCurrency,
  getCountryCurrencyStatus,
  getCountryTaxStatus,
  listEu27TaxStatus,
  getShippingCoverage,
  listEu27ShippingCoverage,
  evaluateProductSaleGate,
  getPrivacyOperationalStatus,
  getSupportLanguageStatus,
  evaluateCountrySupportGate,
  evaluateCountryComplianceGate,
  getSalesSafetySnapshot,
  getOssRegistrationStatus,
  SUPPORTED_STOREFRONT_LOCALES,
};
