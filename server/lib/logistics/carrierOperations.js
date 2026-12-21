/**
 * Dry-run carrier operations for DHL, DPD, GLS, Hermes, UPS, and Amazon Logistics.
 * Quotes, tracking, labels, and returns stay local. No carrier HTTP.
 */

const crypto = require("crypto");
const {
  envelope,
  fail,
  externalAccessRequired,
  missingEnv,
} = require("../commerce/providers/contractEnvelope");
const isolated = require("../commerce/providers/paylogIsolatedStore");
const paymentAudit = require("../commerce/providers/paymentAudit");

const WAVE1_CARRIERS = Object.freeze({
  dhl: { id: "dhl", name: "DHL", env: ["DHL_API_KEY"] },
  dpd: { id: "dpd", name: "DPD", env: ["DPD_API_KEY"] },
  gls: { id: "gls", name: "GLS", env: ["GLS_API_KEY"] },
  hermes: { id: "hermes", name: "Hermes", env: ["HERMES_API_KEY"] },
  ups: { id: "ups", name: "UPS", env: ["UPS_CLIENT_ID", "UPS_CLIENT_SECRET"] },
});

const CARRIERS = Object.freeze({
  ...WAVE1_CARRIERS,
  amazon: { id: "amazon", name: "Amazon Logistics", env: ["AMAZON_LOGISTICS_API_KEY"] },
});

const shipments = new Map();

function persistShipment(row) {
  isolated
    .getDb()
    .prepare(
      `INSERT INTO shipments (
         shipment_id, tracking_number, order_id, carrier_id, status,
         recipient, postal_code, return_shipment, events_json, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(shipment_id) DO UPDATE SET
         status = excluded.status,
         events_json = excluded.events_json`
    )
    .run(
      row.shipmentId,
      row.trackingNumber,
      row.orderId,
      row.carrierId,
      row.status,
      row.recipient,
      row.postalCode,
      row.returnShipment ? 1 : 0,
      JSON.stringify(row.events || []),
      row.createdAt
    );
}

function rowFromSql(sqlRow) {
  if (!sqlRow) return null;
  return {
    shipmentId: sqlRow.shipment_id,
    orderId: sqlRow.order_id,
    carrierId: sqlRow.carrier_id,
    trackingNumber: sqlRow.tracking_number,
    status: sqlRow.status,
    recipient: sqlRow.recipient,
    postalCode: sqlRow.postal_code,
    returnShipment: sqlRow.return_shipment === 1,
    events: JSON.parse(sqlRow.events_json || "[]"),
    createdAt: sqlRow.created_at,
  };
}

function hydrate() {
  shipments.clear();
  const rows = isolated.getDb().prepare(`SELECT * FROM shipments`).all();
  for (const sqlRow of rows) {
    const row = rowFromSql(sqlRow);
    shipments.set(row.shipmentId, row);
    shipments.set(row.trackingNumber, row);
  }
}

function resetStore() {
  shipments.clear();
  isolated.getDb().prepare(`DELETE FROM shipments`).run();
}

function normalizeCarrierId(raw) {
  return String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, "");
}

function resolveCarrier(raw) {
  const id = normalizeCarrierId(raw);
  const aliases = {
    dhlpaket: "dhl",
    dpdde: "dpd",
    amazonlogistics: "amazon",
    amazonshipping: "amazon",
    amzl: "amazon",
  };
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

function describeCarrier(carrier) {
  return {
    id: carrier.id,
    name: carrier.name,
    credentialsPresent: credentialsPresent(carrier),
    missingEnv: missingEnv(carrier.env),
    live: false,
    externalAccessRequired: !credentialsPresent(carrier),
  };
}

function listCarriers() {
  return envelope({
    ok: true,
    carriers: Object.values(WAVE1_CARRIERS).map(describeCarrier),
  });
}

function listSupportedCarriers() {
  return envelope({
    ok: true,
    carriers: Object.values(CARRIERS).map(describeCarrier),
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
  hydrate();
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
    createdAt: new Date().toISOString(),
  };
  shipments.set(shipmentId, row);
  shipments.set(trackingNumber, row);
  persistShipment(row);
  paymentAudit.record("shipment.dry_run", {
    orderId,
    shipmentId,
    carrierId: row.carrierId,
    trackingNumber,
    labelPurchased: false,
  });
  return envelope({
    ok: true,
    simulated: true,
    shipmentCreated: false,
    liveShipment: false,
    labelPurchased: false,
    shipment: publicShipment(row),
    trackingNumber,
    persisted: true,
    code: credentialsPresent(resolved.carrier) ? "SHIPMENT_DRY_RUN" : "EXTERNAL_ACCESS_REQUIRED",
    externalAccessRequired: !credentialsPresent(resolved.carrier),
    note: "Local dry-run shipment only. No carrier booking.",
  });
}

function track(input = {}) {
  hydrate();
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
      persisted: true,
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
  paymentAudit.record("label.refused", {
    carrierId: resolved.carrier.id,
    orderId: input.orderId || null,
    labelPurchased: false,
  });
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
  hydrate();
  const trackingNumber = String(input.trackingNumber || "").trim().toUpperCase();
  const row = shipments.get(trackingNumber);
  if (!row) return fail("SHIPMENT_NOT_FOUND", { trackingNumber });
  const status = String(input.status || "IN_TRANSIT").toUpperCase();
  row.status = status;
  row.events.push({ status, at: new Date().toISOString(), simulated: true });
  persistShipment(row);
  paymentAudit.record("shipment.scan", {
    orderId: row.orderId,
    shipmentId: row.shipmentId,
    trackingNumber,
    status,
  });
  return envelope({
    ok: true,
    shipment: publicShipment(row),
    events: row.events.slice(),
    source: "LOCAL_DRY_RUN",
    persisted: true,
  });
}

function listByOrder(orderId) {
  hydrate();
  const wanted = String(orderId || "").trim();
  const rows = [...new Map([...shipments.values()].map((row) => [row.shipmentId, row])).values()].filter(
    (row) => row.orderId === wanted
  );
  return rows.map(publicShipment);
}

module.exports = {
  CARRIERS,
  WAVE1_CARRIERS,
  resetStore,
  listCarriers,
  listSupportedCarriers,
  quote,
  createShipmentDryRun,
  track,
  generateLabel,
  recordLocalScan,
  resolveCarrier,
  credentialsPresent,
  listByOrder,
};
