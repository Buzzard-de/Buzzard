/**
 * Legacy shipping quote entry. Uses the shared country table.
 * DEFAULT, missing tables, and unknown methods stay blocked.
 * Does not invent a delivery date or a live carrier fee.
 */
const { quoteCountryShipping, resolveCartWeightKg } = require("./commerce/countryShippingQuote");

function loadRules() {
  return {
    source: "countryShippingQuote",
    defaultIsCountryTariff: false,
    liveCarrier: false,
  };
}

function lineWeightKg(line, product) {
  const qty = line.qty || 1;
  const perUnit = product?.shipping?.weight_kg ?? 1;
  return perUnit * qty;
}

function lineShippingClass(line, product) {
  return product?.shipping?.class || line.shippingClass || "standard";
}

function calculateShipping({
  lines = [],
  methodId = "standard",
  country = "DE",
  subtotal = 0,
  productsById = new Map(),
} = {}) {
  let totalWeight = 0;
  for (const line of lines) {
    const product = productsById.get(line.productId);
    totalWeight += lineWeightKg(line, product);
  }
  const quote = quoteCountryShipping({
    country,
    methodId,
    subtotal,
    weightKg: totalWeight > 0 ? totalWeight : resolveCartWeightKg(lines),
    itemCount: lines.length,
  });
  if (quote.blocked || quote.price == null) {
    return {
      shipping: null,
      methodId: quote.methodId,
      blocked: true,
      errorKey: "logistics.shipping.unavailable",
      reason: quote.reason,
      estimatedDelivery: "UNKNOWN",
      liveCarrier: false,
      deliveryPromise: false,
      currency: quote.currency,
      freeShippingRemaining: 0,
      breakdown: {},
    };
  }
  return {
    shipping: quote.price,
    methodId: quote.methodId,
    blocked: false,
    estimatedDelivery: "UNKNOWN",
    liveCarrier: false,
    deliveryPromise: false,
    currency: quote.currency,
    freeShippingRemaining: quote.freeShippingFrom
      ? Math.max(0, Number(quote.freeShippingFrom) - Number(subtotal))
      : 0,
    breakdown: {
      countryTableDryRun: true,
      totalWeight: quote.weightKg,
    },
  };
}

function listMethods(country = "DE") {
  const quote = quoteCountryShipping({ country, methodId: "standard", subtotal: 20, weightKg: 2 });
  if (quote.blocked) return [];
  return [
    {
      id: "standard",
      baseCost: null,
      etaDays: "UNKNOWN",
      labelKey: "checkout.shippingStandard",
    },
  ];
}

module.exports = {
  loadRules,
  calculateShipping,
  listMethods,
  lineWeightKg,
  lineShippingClass,
};
