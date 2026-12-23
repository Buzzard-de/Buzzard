/**
 * Shared country shipping quote.
 * Uses only a sourced country table. DEFAULT is not a country tariff.
 * Does not create shipments or promise delivery.
 */
const shippingRules = require("../../../data/buzzard_europe_shipping.json");
const marketCountries = require("../../../data/buzzard_europe_countries.json");
const { roundMoney } = require("./commerceValidation");

const DEFAULT_QUOTE_WEIGHT_KG = 2;
const MISSING_ITEM_WEIGHT_KG = 0.5;

function marketCurrency(countryCode) {
  const code = String(countryCode || "").trim().toUpperCase();
  if (code === "BG") return "EUR";
  const row = marketCountries.find((country) => country.code === code);
  return row?.currency || "UNKNOWN";
}

function tableCurrency(countryCode, rules) {
  if (rules?.currency) return String(rules.currency).toUpperCase();
  return marketCurrency(countryCode);
}

function hasSourcedTariff(table) {
  if (!table || !Array.isArray(table.rates) || table.rates.length === 0) return false;
  return table.rates.every((rate) => typeof rate?.price === "number" && Number.isFinite(rate.price));
}

function getCountryShippingTable(countryCode) {
  const country = String(countryCode || "").trim().toUpperCase();
  if (!country || country === "DEFAULT") return null;
  const table = shippingRules[country] || null;
  return hasSourcedTariff(table) ? table : null;
}

function resolveCartWeightKg(items = []) {
  if (!Array.isArray(items) || items.length === 0) return DEFAULT_QUOTE_WEIGHT_KG;
  let productCore = null;
  let productStore = null;
  try {
    productCore = require("../pim/productCore");
  } catch {
    productCore = null;
  }
  try {
    productStore = require("../productStore");
  } catch {
    productStore = null;
  }

  let total = 0;
  for (const item of items) {
    const productId = item.productId || item.product_id;
    const qty = Number(item.quantity || item.qty || 1);
    const product =
      (productCore && productId ? productCore.getProduct(productId) : null) ||
      (productStore && productId ? productStore.getProductById(productId) : null);
    const recorded = Number(product?.shipping?.weight_kg ?? product?.weight_kg ?? item.weightKg);
    const unit = Number.isFinite(recorded) && recorded > 0 ? recorded : MISSING_ITEM_WEIGHT_KG;
    total += unit * (Number.isFinite(qty) && qty > 0 ? qty : 1);
  }
  return Math.max(MISSING_ITEM_WEIGHT_KG, Math.round(total * 100) / 100);
}

function quoteCountryShipping({
  country = "DE",
  methodId = "standard",
  subtotal = 0,
  weightKg = DEFAULT_QUOTE_WEIGHT_KG,
  itemCount = 0,
} = {}) {
  const countryCode = String(country || "").trim().toUpperCase();
  const method = String(methodId || "standard").toLowerCase();
  const rules = getCountryShippingTable(countryCode);
  const currency = rules ? tableCurrency(countryCode, rules) : marketCurrency(countryCode);
  const weight = Number(weightKg);
  const safeWeight = Number.isFinite(weight) && weight > 0 ? weight : DEFAULT_QUOTE_WEIGHT_KG;

  const base = {
    country: countryCode,
    methodId: method,
    currency,
    estimatedDelivery: "UNKNOWN",
    dryRun: true,
    shipmentCreated: false,
    liveCarrier: false,
    deliveryPromise: false,
    deliveryCalculationBlocked: true,
    defaultIsCountryTariff: false,
    realCarrierPrice: "UNKNOWN",
    trackingNumber: null,
    itemCount,
    weightKg: safeWeight,
  };

  if (!rules) {
    return {
      ...base,
      price: null,
      amount: null,
      countryTablePresent: false,
      usedDefaultFallback: true,
      blocked: true,
      reason: "country_shipping_table_missing",
    };
  }

  if (method === "express") {
    return {
      ...base,
      price: null,
      amount: null,
      countryTablePresent: true,
      usedDefaultFallback: false,
      blocked: true,
      reason: "express_tariff_unknown",
    };
  }

  if (method !== "standard" && method !== "pickup") {
    return {
      ...base,
      price: null,
      amount: null,
      countryTablePresent: true,
      usedDefaultFallback: false,
      blocked: true,
      reason: "shipping_method_unknown",
    };
  }

  if (method === "pickup") {
    return {
      ...base,
      price: 0,
      amount: 0,
      countryTablePresent: true,
      usedDefaultFallback: false,
      countryTableDryRun: true,
      blocked: false,
      reason: null,
    };
  }

  let price = null;
  if (Number(subtotal) <= 0) {
    price = 0;
  } else if (rules.freeShippingFrom && Number(subtotal) >= Number(rules.freeShippingFrom)) {
    price = 0;
  } else {
    const tier = (rules.rates || []).find((rate) => safeWeight <= rate.maxKg) ?? (rules.rates || []).at(-1);
    price = tier?.price ?? null;
  }

  if (price == null) {
    return {
      ...base,
      price: null,
      amount: null,
      countryTablePresent: true,
      usedDefaultFallback: false,
      blocked: true,
      reason: "country_shipping_rate_missing",
    };
  }

  return {
    ...base,
    price: roundMoney(price),
    amount: roundMoney(price),
    countryTablePresent: true,
    usedDefaultFallback: false,
    countryTableDryRun: true,
    blocked: false,
    reason: null,
    freeShippingFrom: rules.freeShippingFrom ?? null,
  };
}

module.exports = {
  DEFAULT_QUOTE_WEIGHT_KG,
  getCountryShippingTable,
  hasSourcedTariff,
  resolveCartWeightKg,
  quoteCountryShipping,
  marketCurrency,
};
