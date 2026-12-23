/**
 * EU-27 country shipping configuration schema.
 * Completes the schema for every EU-27 country without inventing tariffs.
 * DEFAULT is never a country tariff. Missing price, method, and delivery stay UNKNOWN.
 */
const shippingRules = require("../../../data/buzzard_europe_shipping.json");
const { EU27, resolveMarketCurrency } = require("./eu27ReadinessGates");

const SOURCED_TABLE_COUNTRIES = Object.freeze(["DE", "FR", "NL", "PL"]);

function hasSourcedTariff(table) {
  if (!table || !Array.isArray(table.rates) || table.rates.length === 0) return false;
  return table.rates.every((rate) => typeof rate?.price === "number" && Number.isFinite(rate.price));
}

function getCountryShippingSchema(code) {
  const country = String(code || "").trim().toUpperCase();
  const table = country && country !== "DEFAULT" ? shippingRules[country] || null : null;
  const sourcedTariff = hasSourcedTariff(table);
  const marketCurrency = resolveMarketCurrency(country, "UNKNOWN") || "UNKNOWN";
  const tableCurrency = table?.currency ? String(table.currency).toUpperCase() : null;
  return {
    country,
    schemaComplete: EU27.includes(country),
    currency: tableCurrency || marketCurrency,
    marketCurrency,
    currencyAligned: Boolean((tableCurrency || marketCurrency) && (tableCurrency || marketCurrency) === marketCurrency),
    sourcedTariff,
    countryTablePresent: sourcedTariff,
    methods: sourcedTariff ? ["standard"] : "UNKNOWN",
    expressMethod: "UNKNOWN",
    price: sourcedTariff ? "TABLE" : "UNKNOWN",
    freeShippingFrom: sourcedTariff && typeof table.freeShippingFrom === "number" ? table.freeShippingFrom : "UNKNOWN",
    estimatedDelivery: "UNKNOWN",
    liveCarrier: false,
    deliveryCalculationBlocked: true,
    deliveryPromise: false,
    defaultIsCountryTariff: false,
    invented: false,
  };
}

function listEu27ShippingSchemas() {
  return EU27.map((code) => getCountryShippingSchema(code));
}

module.exports = {
  SOURCED_TABLE_COUNTRIES,
  hasSourcedTariff,
  getCountryShippingSchema,
  listEu27ShippingSchemas,
};
