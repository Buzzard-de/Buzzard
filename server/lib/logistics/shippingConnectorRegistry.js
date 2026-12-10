/**
 * Carrier registry. A quote is local. No label is bought and no carrier API is called.
 */
const CARRIER_IDS = ["dhl", "dpd", "ups", "gls", "hermes"];

function snapshot() {
  const missingEnv = CARRIER_IDS.map((id) => `CARRIER_${id.toUpperCase()}_API_KEY`).filter(
    (name) => !process.env[name]
  );
  return {
    carrierCount: CARRIER_IDS.length,
    brands: CARRIER_IDS,
    anyLive: false,
    liveShipment: false,
    externalDependency: "EXTERNAL_DEPENDENCY",
    missingEnv,
    connectors: CARRIER_IDS.map((id) => ({ id, configured: false, live: false })),
  };
}

function quote({ carrierId = "dhl", country = "DE", weightKg = 1 } = {}) {
  const id = String(carrierId || "").toLowerCase();
  if (!CARRIER_IDS.includes(id)) {
    return { ok: false, code: "CARRIER_UNKNOWN", shipmentCreated: false, live: false };
  }
  const shipping = require("../commerce/shippingProvider").calculateShipping({
    methodId: "standard",
    country,
    subtotal: 0,
    itemCount: 1,
  });
  const weight = Number(weightKg);
  const surcharge = Number.isFinite(weight) && weight > 5 ? 3 : 0;
  return {
    ok: true,
    carrierId: id,
    price: Math.round((shipping.price + surcharge) * 100) / 100,
    currency: "EUR",
    dryRun: true,
    shipmentCreated: false,
    labelPurchased: false,
    live: false,
    trackingNumber: null,
  };
}

function track({ carrierId = "dhl", trackingNumber } = {}) {
  const id = String(carrierId || "").toLowerCase();
  if (!CARRIER_IDS.includes(id)) {
    return { ok: false, code: "CARRIER_UNKNOWN", live: false, events: [] };
  }
  if (!String(trackingNumber || "").trim()) {
    return { ok: false, code: "TRACKING_NUMBER_REQUIRED", live: false, events: [], shipmentCreated: false };
  }
  return {
    ok: true,
    carrierId: id,
    trackingNumber: String(trackingNumber),
    events: [],
    live: false,
    delivered: false,
    shipmentCreated: false,
    labelPurchased: false,
  };
}

module.exports = { snapshot, quote, track, CARRIER_IDS };
