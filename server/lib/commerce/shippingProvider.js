/**
 * Part 8 — Shipping provider abstraction (no real shipment creation in Part 8)
 */
const { quoteCountryShipping, resolveCartWeightKg } = require("./countryShippingQuote");

const METHODS = Object.freeze({
  STANDARD: { id: "standard", name: "Standard Shipping", baseDays: 3, basePrice: null },
  EXPRESS: { id: "express", name: "Express Shipping", baseDays: 1, basePrice: null },
  PICKUP: { id: "pickup", name: "Pickup", baseDays: 0, basePrice: 0 },
});

function listMethods() {
  return Object.values(METHODS);
}

function calculateShipping({
  methodId = "standard",
  country = "DE",
  subtotal = 0,
  itemCount = 0,
  weightKg,
  items,
} = {}) {
  const method = METHODS[String(methodId || "standard").toUpperCase()] || METHODS.STANDARD;
  const resolvedWeight = weightKg != null ? weightKg : resolveCartWeightKg(items);
  const quote = quoteCountryShipping({
    methodId: method.id,
    country,
    subtotal,
    weightKg: resolvedWeight,
    itemCount,
  });

  return {
    methodId: method.id,
    methodName: method.name,
    ...quote,
  };
}

function getProviderHealth() {
  return {
    provider: "foundation",
    status: "READY",
    realShipmentEnabled: false,
    adapters: ["DHL", "DPD", "Hermes"],
    note: "Adapter stubs only — no live shipment creation",
  };
}

module.exports = {
  METHODS,
  listMethods,
  calculateShipping,
  getProviderHealth,
};
