/**
 * EU-27 P1 local software gates.
 * Diagnostic and fail-closed only. Does not invent tariffs, identity, law,
 * payment methods, FX, profit, or staff. Does not enable sales.
 */
const marketCountries = require("../../../data/buzzard_europe_countries.json");
const shippingRules = require("../../../data/buzzard_europe_shipping.json");
const { EU27, resolveMarketCurrency, getSalesSafetySnapshot } = require("./eu27ReadinessGates");
const { evaluateNetProfit } = require("../pricing");
const { quoteCountryShipping } = require("./countryShippingQuote");
const { calculateTax } = require("./taxProvider");
const { isSalesEnabled } = require("../salesMode");
const { getCountryShippingSchema, listEu27ShippingSchemas } = require("./eu27CountryShippingSchema");
const supplierReturnTerms = require("./supplierReturnTerms");

const NON_EUR_COLLECTION_COUNTRIES = Object.freeze(["PL", "CZ", "HU", "RO", "DK", "SE"]);
const EU_CONSUMER_BASELINE = Object.freeze({
  withdrawalDays: 14,
  minimumWarrantyYears: 2,
  source: "previously documented EU baseline; not a national confirmation",
});

function marketRow(code) {
  const country = String(code || "").trim().toUpperCase();
  return marketCountries.find((row) => row.code === country) || null;
}

function getCountryConfigStatus(code) {
  const country = String(code || "").trim().toUpperCase();
  const row = marketRow(country);
  const currency = resolveMarketCurrency(country, null);
  const tax = calculateTax({ country, subtotal: 100 });
  const shipping = quoteCountryShipping({ country, subtotal: 20, weightKg: 2 });
  return {
    country,
    configured: Boolean(row),
    language: row?.language || "UNKNOWN",
    currency: currency || "UNKNOWN",
    taxRate: tax.ok ? tax.rate : null,
    taxBlocked: tax.ok !== true,
    taxCurrency: tax.ok ? tax.currency : "UNKNOWN",
    shippingTablePresent: Boolean(shippingRules[country]),
    shippingSchema: getCountryShippingSchema(country),
    shippingBlocked: shipping.blocked === true,
    shippingCurrency: shipping.currency,
    consumerLaw: getConsumerLawStatus(country),
    payment: getPaymentMethodMatrix(country),
    support: getCountrySupportOperations(country),
    salesEnabled: isSalesEnabled(),
  };
}

function listEu27CountryConfigStatus() {
  return EU27.map((code) => getCountryConfigStatus(code));
}

function evaluateProfitGate(input = {}) {
  return evaluateNetProfit(input);
}

function getConsumerLawStatus(code) {
  const country = String(code || "").trim().toUpperCase();
  return {
    country,
    euWithdrawalDays: EU_CONSUMER_BASELINE.withdrawalDays,
    euMinimumWarrantyYears: EU_CONSUMER_BASELINE.minimumWarrantyYears,
    euBaselineDocumented: true,
    nationalWithdrawalExtra: "UNKNOWN",
    nationalWarrantyExtra: "UNKNOWN",
    nationalConfirmation: "UNKNOWN",
    legalApproval: false,
    closed: false,
  };
}

function listEu27ConsumerLawStatus() {
  return EU27.map((code) => getConsumerLawStatus(code));
}

function getPaymentMethodMatrix(code) {
  const country = String(code || "").trim().toUpperCase();
  return {
    country,
    currency: resolveMarketCurrency(country, "UNKNOWN") || "UNKNOWN",
    methods: "UNKNOWN",
    fees: "UNKNOWN",
    providerCountryList: "UNKNOWN",
    liveVerified: false,
    collectionEnabled: false,
    mockPaymentIsLive: false,
    closed: false,
  };
}

function listEu27PaymentMethodMatrix() {
  return EU27.map((code) => getPaymentMethodMatrix(code));
}

function getSellerIdentityStatus({ street = "", vatId = "", registerNumber = "" } = {}) {
  const streetValue = String(street || "").trim();
  const vatValue = String(vatId || "").trim();
  const registerValue = String(registerNumber || "").trim();
  return {
    street: streetValue || "UNKNOWN",
    vatId: vatValue || "UNKNOWN",
    registerNumber: registerValue || "UNKNOWN",
    streetPublished: Boolean(streetValue),
    vatIdPublished: Boolean(vatValue),
    registerNumberPublished: Boolean(registerValue),
    complete: Boolean(streetValue && vatValue && registerValue),
    invented: false,
    closed: false,
  };
}

function getNonEurCollectionStatus(code) {
  const country = String(code || "").trim().toUpperCase();
  const currency = resolveMarketCurrency(country, "UNKNOWN") || "UNKNOWN";
  const tax = calculateTax({ country, subtotal: 100 });
  return {
    country,
    marketCurrency: currency,
    taxCurrency: tax.ok ? tax.currency : "UNKNOWN",
    roundingRule: "UNKNOWN",
    fxSource: "UNKNOWN",
    collectionEnabled: false,
    alignedQuoteCurrency: tax.ok === true && tax.currency === currency,
    liveCollectionVerified: false,
    closed: false,
  };
}

function listNonEurCollectionStatus() {
  return NON_EUR_COLLECTION_COUNTRIES.map((code) => getNonEurCollectionStatus(code));
}

function getShippingTableStatus(code) {
  const country = String(code || "").trim().toUpperCase();
  const table = shippingRules[country] || null;
  return {
    country,
    countryTablePresent: Boolean(table),
    currency: table?.currency || (table ? resolveMarketCurrency(country, "UNKNOWN") : "UNKNOWN"),
    sourcedTariff: false,
    defaultIsCountryTariff: false,
    liveCarrier: false,
    invented: false,
    closed: false,
  };
}

function listMissingEu27ShippingTables() {
  return EU27.filter((code) => !shippingRules[code]).map((code) => getShippingTableStatus(code));
}

function getSupplierReturnAlignment() {
  const terms = supplierReturnTerms.getSupplierReturnTerms();
  return {
    consumerWithdrawalDays: 14,
    consumerWarrantyYears: 2,
    supplierReturnWindow: terms.returnWindow,
    supplierWarranty: terms.warranty,
    writtenSupplierConfirmation: terms.writtenSupplierConfirmation === true,
    customerReturnTrackedSeparately: true,
    supplierCreditTrackedSeparately: true,
    customerReturnAccepted: false,
    supplierCreditCreated: false,
    aligned: false,
    legalOpinion: false,
    closed: false,
  };
}

function getCountrySupportOperations(code) {
  const country = String(code || "").trim().toUpperCase();
  const row = marketRow(country);
  return {
    country,
    language: row?.language || "UNKNOWN",
    hours: "UNKNOWN",
    owner: "UNKNOWN",
    staff: "UNKNOWN",
    supportAddress: "UNKNOWN",
    liveStaff: false,
    responseSla: "UNKNOWN",
    humanApprovalSeparated: true,
    autoReplyLimited: true,
    operationsRecordComplete: false,
    closed: false,
  };
}

function listEu27SupportOperations() {
  return EU27.map((code) => getCountrySupportOperations(code));
}

function getP1SafetySnapshot() {
  return {
    ...getSalesSafetySnapshot(),
    salesLock: "0",
    salesEnabled: isSalesEnabled(),
  };
}

module.exports = {
  NON_EUR_COLLECTION_COUNTRIES,
  EU_CONSUMER_BASELINE,
  getCountryConfigStatus,
  listEu27CountryConfigStatus,
  evaluateProfitGate,
  getConsumerLawStatus,
  listEu27ConsumerLawStatus,
  getPaymentMethodMatrix,
  listEu27PaymentMethodMatrix,
  getSellerIdentityStatus,
  getNonEurCollectionStatus,
  listNonEurCollectionStatus,
  getShippingTableStatus,
  listMissingEu27ShippingTables,
  getCountryShippingSchema,
  listEu27ShippingSchemas,
  getSupplierReturnAlignment,
  getCountrySupportOperations,
  listEu27SupportOperations,
  getP1SafetySnapshot,
};
