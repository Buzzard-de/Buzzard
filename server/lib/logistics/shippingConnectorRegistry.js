/**
 * Carrier registry. A quote is local. No label is bought and no carrier API is called.
 */
const carrierOperations = require("./carrierOperations");

const CARRIER_IDS = ["dhl", "dpd", "ups", "gls", "hermes"];
const EXTENDED_CARRIER_IDS = [...CARRIER_IDS, "amazon"];

function carrierEnvNames(id) {
  if (id === "ups") return ["UPS_CLIENT_ID", "UPS_CLIENT_SECRET"];
  if (id === "amazon") return ["AMAZON_LOGISTICS_API_KEY"];
  return [`${String(id || "").toUpperCase()}_API_KEY`];
}

function knownCarrier(id) {
  return EXTENDED_CARRIER_IDS.includes(id);
}

function credentialsPresent(id) {
  return carrierEnvNames(id).every((name) => Boolean(process.env[name]));
}

function snapshot() {
  const missingEnv = CARRIER_IDS.flatMap((id) => carrierEnvNames(id)).filter((name) => !process.env[name]);
  return {
    carrierCount: CARRIER_IDS.length,
    brands: CARRIER_IDS,
    anyLive: false,
    liveShipment: false,
    live: false,
    dryRun: true,
    realMoneyMovement: false,
    labelPurchased: false,
    externalDependency: "EXTERNAL_DEPENDENCY",
    missingEnv,
    connectors: CARRIER_IDS.map((id) => ({
      id,
      configured: credentialsPresent(id),
      live: false,
      externalAccessRequired: !credentialsPresent(id),
    })),
  };
}

function quote({ carrierId = "dhl", country = "DE", weightKg = 1 } = {}) {
  const id = String(carrierId || "").toLowerCase();
  if (!knownCarrier(id)) {
    return { ok: false, code: "CARRIER_UNKNOWN", shipmentCreated: false, live: false, dryRun: true, labelPurchased: false };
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
    realMoneyMovement: false,
    trackingNumber: null,
  };
}

function purchaseLabel({ carrierId = "dhl", salesEnabled = false } = {}) {
  const id = String(carrierId || "").toLowerCase();
  const blocked = {
    ok: false,
    carrierId: knownCarrier(id) ? id : null,
    live: false,
    dryRun: true,
    realMoneyMovement: false,
    labelPurchased: false,
    requestSent: false,
    trackingNumber: null,
    mode: "MOCK",
  };
  if (!knownCarrier(id)) return { ...blocked, code: "CARRIER_UNKNOWN" };
  if (!salesEnabled) return { ...blocked, code: "SALES_LOCKED" };
  const configured = credentialsPresent(id);
  return {
    ...blocked,
    code: configured ? "ACCOUNT_NOT_LIVE" : "CARRIER_ACCOUNT_MISSING",
    externalAccessRequired: !configured,
    mode: configured ? "CONFIGURED_NOT_LIVE" : "MOCK",
    note: "Real labels are refused. labelPurchased stays false.",
  };
}

function track({ carrierId = "dhl", trackingNumber } = {}) {
  const id = String(carrierId || "").toLowerCase();
  if (!knownCarrier(id)) {
    return { ok: false, code: "CARRIER_UNKNOWN", live: false, dryRun: true, events: [], labelPurchased: false };
  }
  if (!String(trackingNumber || "").trim()) {
    return {
      ok: false,
      code: "TRACKING_NUMBER_REQUIRED",
      live: false,
      dryRun: true,
      events: [],
      shipmentCreated: false,
      labelPurchased: false,
    };
  }
  const completed = carrierOperations.track({ carrierId: id, trackingNumber });
  return {
    ok: completed.ok === true,
    carrierId: id,
    trackingNumber: String(trackingNumber),
    events: completed.events || [],
    live: false,
    dryRun: true,
    delivered: completed.delivered === true,
    shipmentCreated: false,
    labelPurchased: false,
    realMoneyMovement: false,
    code: completed.code || (completed.ok ? "STATUS_DRY" : "EXTERNAL_ACCESS_REQUIRED"),
    externalAccessRequired: completed.externalAccessRequired === true,
    source: completed.source || null,
  };
}

module.exports = { snapshot, quote, track, purchaseLabel, CARRIER_IDS, EXTENDED_CARRIER_IDS };
