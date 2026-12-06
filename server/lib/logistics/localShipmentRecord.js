/**
 * Local shipment record. No carrier account, label, or live tracking number.
 */
const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { createRequire } = require("module");
const { assertNotGuardian } = require("../pusat/durableTaskQueue");
const { AB27 } = require("../commerce/ab27Tax");
const { adapterStatus } = require("../commerce/carrierAdapters");
const { POSTCODE } = require("./carrierContract");

const CARRIERS = Object.freeze({
  DHL: "DHL",
  DPD: "DPD",
  GLS: "GLS",
  HERMES: "HERMES",
  UPS: "UPS",
});

function loadSqlite() {
  const root = path.join(__dirname, "..", "..", "..");
  try {
    return createRequire(path.join(root, "server", "package.json"))("better-sqlite3");
  } catch {
    return require("better-sqlite3");
  }
}

function countryOf(value) {
  const code = String(value || "").trim().toUpperCase();
  return code === "GR" ? "EL" : code;
}

function carrierOf(value) {
  const text = String(value || "").trim().toUpperCase();
  return CARRIERS[text] || null;
}

function createShipmentStore({ dbPath } = {}) {
  const resolved = dbPath || path.join(os.tmpdir(), `buzzard-ship-${crypto.randomBytes(4).toString("hex")}.sqlite`);
  assertNotGuardian(resolved);
  fs.mkdirSync(path.dirname(resolved), { recursive: true });
  const Database = loadSqlite();
  const db = new Database(resolved);
  db.pragma("busy_timeout = 8000");
  db.exec(`
    CREATE TABLE IF NOT EXISTS local_shipments (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL,
      carrier TEXT NOT NULL,
      idempotency_key TEXT UNIQUE,
      status TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  function byKey(key) {
    const row = db.prepare(`SELECT payload_json FROM local_shipments WHERE idempotency_key = ?`).get(key);
    return row ? JSON.parse(row.payload_json) : null;
  }

  function read(id) {
    const row = db.prepare(`SELECT payload_json FROM local_shipments WHERE id = ?`).get(id);
    return row ? JSON.parse(row.payload_json) : null;
  }

  function save(shipment) {
    db.prepare(
      `INSERT INTO local_shipments(id, order_id, carrier, idempotency_key, status, payload_json, created_at)
       VALUES (?,?,?,?,?,?,?)`
    ).run(shipment.shipmentId, shipment.orderId, shipment.carrier, shipment.idempotencyKey, shipment.status, JSON.stringify(shipment), shipment.createdAt);
    return shipment;
  }

  return { db, dbPath: resolved, byKey, read, save };
}

function refused(code, extra = {}) {
  return {
    ok: false,
    code,
    liveShipment: false,
    liveRate: false,
    labelPurchased: false,
    trackingNumber: null,
    ...extra,
  };
}

function recordShipment(store, input = {}) {
  const orderId = String(input.orderId || "").trim();
  if (!orderId.startsWith("ord_")) return refused("INVALID_ORDER");
  const carrier = carrierOf(input.carrier);
  if (!carrier) return refused("UNSUPPORTED_CARRIER");
  const origin = countryOf(input.origin?.country);
  const destination = countryOf(input.destination?.country);
  const originPostal = String(input.origin?.postalCode || "").trim();
  const destinationPostal = String(input.destination?.postalCode || "").trim();
  if (!AB27.includes(origin) || !AB27.includes(destination)) return refused("UNSUPPORTED_COUNTRY");
  if (!POSTCODE[origin]?.test(originPostal) || !POSTCODE[destination]?.test(destinationPostal)) return refused("INVALID_POSTAL_CODE");
  const weight = Number(input.parcel?.weightKg);
  const sides = [input.parcel?.lengthCm, input.parcel?.widthCm, input.parcel?.heightCm].map(Number);
  if (!Number.isFinite(weight) || weight <= 0 || weight > 70) return refused("INVALID_WEIGHT");
  if (sides.some((side) => !Number.isFinite(side) || side <= 0 || side > 200)) return refused("INVALID_DIMENSIONS");
  const capability = adapterStatus(destination, carrier);
  if (!capability.capable) return refused("CARRIER_UNAVAILABLE", { carrier });
  const key = `${orderId}:${carrier}`;
  const existing = store.byKey(key);
  if (existing) return { ...existing, duplicate: true, liveShipment: false, labelPurchased: false, trackingNumber: null };

  const shipment = {
    ok: true,
    code: "RECORDED",
    shipmentId: `shp_${crypto.randomBytes(6).toString("hex")}`,
    orderId,
    carrier,
    idempotencyKey: key,
    status: "WAITING_CARRIER",
    currency: "EUR",
    parcel: { weightKg: weight, lengthCm: sides[0], widthCm: sides[1], heightCm: sides[2] },
    origin: { country: origin, postalCode: originPostal },
    destination: { country: destination, postalCode: destinationPostal },
    deliveryCost: { amount: null, currency: "EUR", code: "CARRIER_ACCOUNT_REQUIRED", liveRate: false },
    trackingNumber: null,
    liveTracking: false,
    liveShipment: false,
    liveRate: false,
    labelPurchased: false,
    events: [{ type: "SHIPMENT_RECORDED", at: new Date().toISOString(), live: false }],
    createdAt: new Date().toISOString(),
  };
  return store.save(shipment);
}

function customerTrackingView(store, shipmentId) {
  const shipment = store.read(shipmentId);
  if (!shipment) return refused("SHIPMENT_NOT_FOUND");
  return {
    ok: true,
    orderId: shipment.orderId,
    carrier: shipment.carrier,
    status: shipment.status,
    trackingNumber: null,
    liveTracking: false,
    deliveryCost: shipment.deliveryCost,
    events: shipment.events.filter((event) => event.live !== true),
  };
}

module.exports = { CARRIERS, createShipmentStore, recordShipment, customerTrackingView };
