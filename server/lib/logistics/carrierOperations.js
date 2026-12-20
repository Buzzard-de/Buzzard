/**
 * Dry-run carrier operations for DHL, DPD, GLS, Hermes, and UPS.
 * Quotes, tracking, labels, and returns stay local. No carrier HTTP.
 */

const crypto = require("crypto");
const {
  envelope,
  fail,
  externalAccessRequired,
  missingEnv,
} = require("../commerce/providers/contractEnvelope");

const CARRIERS = Object.freeze({
  dhl: { id: "dhl", name: "DHL", env: ["DHL_API_KEY"] },
  dpd: { id: "dpd", name: "DPD", env: ["DPD_API_KEY"] },
  gls: { id: "gls", name: "GLS", env: ["GLS_API_KEY"] },
  hermes: { id: "hermes", name: "Hermes", env: ["HERMES_API_KEY"] },
  ups: { id: "ups", name: "UPS", env: ["UPS_CLIENT_ID", "UPS_CLIENT_SECRET"] },
});

const shipments = new Map();

function resetStore() {
  shipments.clear();
}

function normalizeCarrierId(raw) {
  return String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "");
}

function resolveCarrier(raw) {
  const id = normalizeCarrierId(raw);
  const aliases = { dhlpaket: "dhl", dpdde: "dpd" };
  const resolved = CARRIERS[id] || CARRIERS[aliases[id]];
  if (!resolved) return fail("CARRIER_UNKNOWN", { carrierId: id || null });
  return { ok: true, carrier: resolved };
}

function credentialsPresent(carrier) {
  return missingEnv(carrier.env).length === 0;
}

function publicShipment(row) {
  if (!row) return null;
  return {
    shipmentId: row.shipmentId,
    orderId: row.orderId,
    carrierId: row.carrierId,
    trackingNumber: row.trackingNumber,
    status: row.status,
    recipient: row.recipient,
    postalCode: row.postalCode,
    returnShipment: row.returnShipment === true,
    labelPurchased: false,
    live: false,
    dryRun: true,
  };
}

function listCarriers() {
  return envelope({
    ok: true,
    carriers: Object.values(CARRIERS).map((carrier) => ({
      id: carrier.id,
      name: carrier.name,
      credentialsPresent: credentialsPresent(carrier),
      missingEnv: missingEnv(carrier.env),
      live: false,
      externalAccessRequired: !credentialsPresent(carrier),
    })),
  });
}

function quote(input = {}) {
  const resolved = resolveCarrier(input.carrierId || input.carrier || "dhl");
  if (!resolved.ok) return resolved;
  const weightKg = Number(input.weightKg == null ? 1 : input.weightKg);
  if (!Number.isFinite(weightKg) || weightKg <= 0) return fail("WEIGHT_INVALID");
  const country = String(input.country || "DE").toUpperCase();
  const base = 4.99;
  const countrySurcharge = country === "DE" ? 0 : 5;
  const weightSurcharge = weightKg > 5 ? 3 : 0;
  return envelope({
    ok: true,
    carrierId: resolved.carrier.id,
    price: Math.round((base + countrySurcharge + weightSurcharge) * 100) / 100,
    currency: "EUR",
    chargeable: false,
    shipmentCreated: false,
    labelPurchased: false,
    trackingNumber: null,
  });
}

function createShipmentDryRun(input = {}) {
  const resolved = resolveCarrier(input.carrierId || input.carrier || "dhl");
  if (!resolved.ok) return resolved;
  const orderId = String(input.orderId || "").trim();
  const recipient = String(input.recipient || input.address?.name || "").trim();
  const postalCode = String(input.postalCode || input.address?.postalCode || "").trim();
  if (!orderId || !recipient || !postalCode) {
    return fail("MISSING_SHIPMENT_DATA", {
      missing: [!orderId ? "orderId" : null, !recipient ? "recipient" : null, !postalCode ? "postalCode" : null].filter(Boolean),
    });
  }
  const shipmentId = `shp_${crypto.randomBytes(5).toString("hex")}`;
  const trackingNumber = `DRY${resolved.carrier.id.toUpperCase()}${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
  const row = {
    shipmentId,
    orderId,
    carrierId: resolved.carrier.id,
    trackingNumber,
    status: "CREATED",
    recipient,
    postalCode,
    returnShipment: input.returnShipment === true,
    events: [{ status: "CREATED", at: new Date().toISOString(), simulated: true }],
  };
  shipments.set(shipmentId, row);
  shipments.set(trackingNumber, row);
  return envelope({
    ok: true,
    simulated: true,
    shipmentCreated: false,
    liveShipment: false,
    labelPurchased: false,
    shipment: publicShipment(row),
    trackingNumber,
    code: credentialsPresent(resolved.carrier) ? "SHIPMENT_DRY_RUN" : "EXTERNAL_ACCESS_REQUIRED",
    externalAccessRequired: !credentialsPresent(resolved.carrier),
    note: "Local dry-run shipment only. No carrier booking.",
  });
}

function track(input = {}) {
  const resolved = resolveCarrier(input.carrierId || input.carrier || "dhl");
  if (!resolved.ok) return resolved;
  const trackingNumber = String(input.trackingNumber || "").trim().toUpperCase();
  if (!trackingNumber) return fail("TRACKING_NUMBER_REQUIRED", { events: [] });

  const local = shipments.get(trackingNumber);
  if (local && local.carrierId === resolved.carrier.id) {
    return envelope({
      ok: true,
      carrierId: resolved.carrier.id,
      trackingNumber,
      status: local.status,
      events: local.events.slice(),
      delivered: local.status === "DELIVERED",
      shipmentCreated: false,
      labelPurchased: false,
      source: "LOCAL_DRY_RUN",
      liveTracking: false,
    });
  }

  if (!credentialsPresent(resolved.carrier)) {
    return externalAccessRequired({
      carrierId: resolved.carrier.id,
      trackingNumber,
      events: [],
      delivered: false,
      shipmentCreated: false,
      labelPurchased: false,
      missingEnv: missingEnv(resolved.carrier.env),
      liveTracking: false,
      note: "Carrier tracking needs credentials. Empty events are not a delivery proof.",
    });
  }

  return fail("LIVE_HTTP_BLOCKED", {
    carrierId: resolved.carrier.id,
    trackingNumber,
    events: [],
    delivered: false,
    liveTracking: false,
    note: "Live carrier tracking HTTP stays blocked.",
  });
}

function generateLabel(input = {}) {
  const resolved = resolveCarrier(input.carrierId || input.carrier || "dhl");
  if (!resolved.ok) return resolved;
  const missing = missingEnv(resolved.carrier.env);
  return fail(missing.length ? "EXTERNAL_ACCESS_REQUIRED" : "REAL_LABEL_REFUSED", {
    carrierId: resolved.carrier.id,
    labelPurchased: false,
    labelUrl: null,
    trackingNumber: null,
    requestSent: false,
    purchased: false,
    externalAccessRequired: missing.length > 0,
    missingEnv: missing,
    note: "Real shipping labels are refused. labelPurchased stays false.",
  });
}

function recordLocalScan(input = {}) {
  const trackingNumber = String(input.trackingNumber || "").trim().toUpperCase();
  const row = shipments.get(trackingNumber);
  if (!row) return fail("SHIPMENT_NOT_FOUND", { trackingNumber });
  const status = String(input.status || "IN_TRANSIT").toUpperCase();
  row.status = status;
  row.events.push({ status, at: new Date().toISOString(), simulated: true });
  return envelope({
    ok: true,
    shipment: publicShipment(row),
    events: row.events.slice(),
    source: "LOCAL_DRY_RUN",
  });
}

module.exports = {
  CARRIERS,
  resetStore,
  listCarriers,
  quote,
  createShipmentDryRun,
  track,
  generateLabel,
  recordLocalScan,
  resolveCarrier,
  credentialsPresent,
};
