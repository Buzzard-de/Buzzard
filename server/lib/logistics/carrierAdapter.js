/**
 * Local dry carrier adapter. Carrier names are synthetic fixtures only.
 * No live shipment, label purchase, payment, or carrier network call.
 * Records stay in an isolated temporary SQLite file. Catalog databases are refused.
 */
const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const path = require("path");

const MAX_SYMLINK_HOPS = 32;
const STATUSES = Object.freeze(["CREATED", "IN_TRANSIT", "DELAYED", "DELIVERED", "FAILED", "LOST", "RETURNING"]);
const CARRIERS = Object.freeze(["DHL", "DPD", "GLS", "Hermes", "UPS", "AmazonLogistics", "LocalCourier", "POST_DE"]);
const TRACKING_PATTERN = /^[A-Z0-9][A-Z0-9-]{7,31}$/;

function safetyFlags() {
  return {
    live: false,
    dryRun: true,
    liveShipment: false,
    shipmentCreated: false,
    labelPurchased: false,
    moneyMoved: false,
    realMoneyMovement: false,
    externalNetworkCalled: false,
    productionDatabaseAccessed: false,
  };
}

function fail(code, extra = {}) {
  return { ok: false, code, ...safetyFlags(), ...extra };
}

function catalogPathStrings() {
  return [
    path.resolve(__dirname, "..", "..", "data", "buzzard.db"),
    path.resolve(process.cwd(), "server", "data", "buzzard.db"),
    "/workspace/server/data/buzzard.db",
    path.resolve("/workspace/server/data/buzzard.db"),
  ];
}

function catalogDirStrings() {
  return catalogPathStrings().map((candidate) => path.dirname(candidate));
}

function forbiddenBase(filePath) {
  const base = path.basename(String(filePath || ""));
  return !filePath || base === "buzzard.db" || base.startsWith("buzzard_guardian");
}

function matchesCatalogString(filePath) {
  const resolved = path.resolve(String(filePath || ""));
  if (catalogPathStrings().includes(resolved) || catalogPathStrings().includes(String(filePath))) return true;
  if (resolved.includes(`${path.sep}server${path.sep}data${path.sep}buzzard.db`)) return true;
  if (catalogDirStrings().includes(resolved)) return true;
  return false;
}

function refuseDb() {
  const err = new Error("PRODUCTION_DB_LOCKED");
  err.code = "PRODUCTION_DB_LOCKED";
  throw err;
}

function inspectExisting(current) {
  try {
    return fs.lstatSync(current);
  } catch (err) {
    if (err && err.code === "ENOENT") return null;
    refuseDb();
  }
}

function resolveIsolatedDbPath(dbPath) {
  if (dbPath === undefined || dbPath === null) {
    return path.join(os.tmpdir(), `buzzard-carrier-${process.pid}.sqlite`);
  }
  if (!dbPath) refuseDb();
  let current = path.resolve(String(dbPath));
  const seen = new Set();

  for (let hop = 0; hop < MAX_SYMLINK_HOPS; hop += 1) {
    if (seen.has(current)) refuseDb();
    seen.add(current);
    if (forbiddenBase(current) || matchesCatalogString(current)) refuseDb();

    const stat = inspectExisting(current);
    if (!stat) {
      const parent = path.dirname(current);
      const parentStat = inspectExisting(parent);
      if (parentStat) {
        let parentReal = parent;
        try {
          parentReal = fs.realpathSync(parent);
        } catch {
          refuseDb();
        }
        if (matchesCatalogString(parentReal) || catalogDirStrings().includes(parentReal)) refuseDb();
        const projected = path.join(parentReal, path.basename(current));
        if (forbiddenBase(projected) || matchesCatalogString(projected)) refuseDb();
        return projected;
      }
      return current;
    }

    if (stat.isSymbolicLink()) {
      current = path.resolve(path.dirname(current), fs.readlinkSync(current));
      continue;
    }

    let real = current;
    try {
      real = fs.realpathSync(current);
    } catch {
      refuseDb();
    }
    if (forbiddenBase(real) || matchesCatalogString(real)) refuseDb();
    return real;
  }

  refuseDb();
}

function loadSqlite() {
  try {
    return require("better-sqlite3");
  } catch {
    return require(path.join(__dirname, "..", "..", "node_modules", "better-sqlite3"));
  }
}

function openStore(dbPath) {
  const resolved = resolveIsolatedDbPath(dbPath);
  fs.mkdirSync(path.dirname(resolved), { recursive: true });
  const Database = loadSqlite();
  const db = new Database(resolved);
  db.exec(`
    CREATE TABLE IF NOT EXISTS carrier_shipments (
      request_id TEXT PRIMARY KEY,
      carrier TEXT NOT NULL,
      tracking_number TEXT,
      status TEXT NOT NULL,
      body_json TEXT NOT NULL,
      at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS carrier_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      request_id TEXT NOT NULL,
      status TEXT NOT NULL,
      at TEXT NOT NULL
    );
  `);
  return { db, dbPath: resolved };
}

function normalizeStatus(raw) {
  const u = String(raw || "").toUpperCase();
  if (STATUSES.includes(u)) return u;
  if (u.includes("LOST")) return "LOST";
  if (u.includes("DELIVER")) return "DELIVERED";
  if (u.includes("DELAY")) return "DELAYED";
  if (u.includes("RETURN")) return "RETURNING";
  if (u.includes("FAIL")) return "FAILED";
  if (u.includes("TRANSIT")) return "IN_TRANSIT";
  return "CREATED";
}

function validateCarrier(carrier) {
  const id = String(carrier || "").trim();
  if (!id) return fail("CARRIER_REQUIRED");
  if (!CARRIERS.includes(id)) return fail("CARRIER_UNKNOWN", { carrier: id });
  return { ok: true, carrier: id, ...safetyFlags() };
}

function validateTrackingNumber(trackingNumber) {
  const value = String(trackingNumber || "").trim().toUpperCase();
  if (!value) return fail("TRACKING_REQUIRED");
  if (!TRACKING_PATTERN.test(value)) return fail("TRACKING_INVALID", { trackingNumber: value });
  return { ok: true, trackingNumber: value, ...safetyFlags() };
}

function validateShipment(req = {}) {
  const carrierCheck = validateCarrier(req.carrier || "DHL");
  if (!carrierCheck.ok) return carrierCheck;
  const orderId = String(req.orderId || "").trim();
  const recipient = String(req.recipient || req.address?.name || "").trim();
  const postalCode = String(req.postalCode || req.address?.postalCode || req.address?.postcode || "").trim();
  if (!orderId || !recipient || !postalCode) {
    return fail("MISSING_SHIPMENT_DATA", {
      carrier: carrierCheck.carrier,
      missing: [
        !orderId ? "orderId" : null,
        !recipient ? "recipient" : null,
        !postalCode ? "postalCode" : null,
      ].filter(Boolean),
    });
  }
  if (req.trackingNumber) {
    const tracking = validateTrackingNumber(req.trackingNumber);
    if (!tracking.ok) return tracking;
  }
  return {
    ok: true,
    carrier: carrierCheck.carrier,
    orderId,
    recipient,
    postalCode,
    trackingNumber: req.trackingNumber ? String(req.trackingNumber).trim().toUpperCase() : null,
    requestId: String(req.requestId || `${carrierCheck.carrier}:${orderId}`),
    ...safetyFlags(),
  };
}

function withStore(dbPath, fn) {
  const opened = openStore(dbPath);
  try {
    return fn(opened);
  } finally {
    opened.db.close();
  }
}

function createShipment(req = {}) {
  if (req.humanApproved === true && req.forceLive === true) {
    return fail("HUMAN_APPROVAL_INSUFFICIENT", { humanApprovedAccepted: false });
  }
  const validation = validateShipment(req);
  if (!validation.ok) return validation;

  try {
    return withStore(req.dbPath, ({ db, dbPath }) => {
      const existing = db.prepare(`SELECT request_id FROM carrier_shipments WHERE request_id = ?`).get(validation.requestId);
      if (existing) {
        return fail("DUPLICATE_SHIPMENT", {
          requestId: validation.requestId,
          carrier: validation.carrier,
          dbPath,
        });
      }
      const trackingNumber = validation.trackingNumber || `SYN-${crypto.randomBytes(5).toString("hex").toUpperCase()}`;
      const record = {
        requestId: validation.requestId,
        orderId: validation.orderId,
        carrier: validation.carrier,
        recipient: validation.recipient,
        postalCode: validation.postalCode,
        trackingNumber,
        status: "CREATED",
        simulated: true,
      };
      db.prepare(
        `INSERT INTO carrier_shipments (request_id, carrier, tracking_number, status, body_json, at)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).run(record.requestId, record.carrier, record.trackingNumber, record.status, JSON.stringify(record), new Date().toISOString());
      db.prepare(`INSERT INTO carrier_events (request_id, status, at) VALUES (?, ?, ?)`).run(
        record.requestId,
        record.status,
        new Date().toISOString()
      );
      return {
        ok: false,
        code: "HUMAN_GATE_REQUIRED",
        simulated: true,
        requestId: record.requestId,
        trackingNumber: record.trackingNumber,
        carrier: record.carrier,
        status: record.status,
        dbPath,
        humanApprovedAccepted: false,
        ...safetyFlags(),
      };
    });
  } catch (err) {
    return fail(err.code || "PRODUCTION_DB_LOCKED");
  }
}

function createLabel(req = {}) {
  return fail("REAL_LABEL_REFUSED", {
    carrier: req.carrier || "DHL",
    humanApprovedAccepted: false,
    labelPurchased: false,
    labelUrl: null,
    dryRun: true,
    realMoneyMovement: false,
    note: "Real shipping labels are refused. labelPurchased stays false.",
  });
}

function recordDeliveryStatus({ requestId, trackingNumber, status, dbPath } = {}) {
  const mapped = normalizeStatus(status);
  if (!STATUSES.includes(mapped)) return fail("STATUS_INVALID");
  if (!requestId && !trackingNumber) return fail("SHIPMENT_REF_REQUIRED");
  if (trackingNumber) {
    const tracking = validateTrackingNumber(trackingNumber);
    if (!tracking.ok) return tracking;
  }
  try {
    return withStore(dbPath, ({ db, dbPath: resolved }) => {
      const row = requestId
        ? db.prepare(`SELECT * FROM carrier_shipments WHERE request_id = ?`).get(String(requestId))
        : db.prepare(`SELECT * FROM carrier_shipments WHERE tracking_number = ?`).get(String(trackingNumber).toUpperCase());
      if (!row) return fail("SHIPMENT_NOT_FOUND", { dbPath: resolved });
      db.prepare(`UPDATE carrier_shipments SET status = ? WHERE request_id = ?`).run(mapped, row.request_id);
      db.prepare(`INSERT INTO carrier_events (request_id, status, at) VALUES (?, ?, ?)`).run(
        row.request_id,
        mapped,
        new Date().toISOString()
      );
      return {
        ok: true,
        code: "STATUS_RECORDED_DRY",
        requestId: row.request_id,
        trackingNumber: row.tracking_number,
        status: mapped,
        dbPath: resolved,
        ...safetyFlags(),
      };
    });
  } catch (err) {
    return fail(err.code || "PRODUCTION_DB_LOCKED");
  }
}

function queryStatus({ requestId, trackingNumber, dbPath } = {}) {
  if (!requestId && !trackingNumber) return fail("SHIPMENT_REF_REQUIRED");
  if (trackingNumber) {
    const tracking = validateTrackingNumber(trackingNumber);
    if (!tracking.ok) return tracking;
  }
  try {
    return withStore(dbPath, ({ db, dbPath: resolved }) => {
      const row = requestId
        ? db.prepare(`SELECT * FROM carrier_shipments WHERE request_id = ?`).get(String(requestId))
        : db.prepare(`SELECT * FROM carrier_shipments WHERE tracking_number = ?`).get(String(trackingNumber).toUpperCase());
      if (!row) return fail("SHIPMENT_NOT_FOUND", { dbPath: resolved });
      const events = db.prepare(`SELECT status, at FROM carrier_events WHERE request_id = ? ORDER BY id`).all(row.request_id);
      return {
        ok: true,
        code: "STATUS_DRY",
        requestId: row.request_id,
        trackingNumber: row.tracking_number,
        carrier: row.carrier,
        status: row.status,
        events,
        dbPath: resolved,
        ...safetyFlags(),
      };
    });
  } catch (err) {
    return fail(err.code || "PRODUCTION_DB_LOCKED");
  }
}

function simulateTrack({ status = "IN_TRANSIT", carrier = "DHL", trackingNumber, requestId, dbPath } = {}) {
  const carrierCheck = validateCarrier(carrier);
  if (!carrierCheck.ok) return carrierCheck;
  if (trackingNumber) {
    const tracking = validateTrackingNumber(trackingNumber);
    if (!tracking.ok) return tracking;
  }
  const mapped = normalizeStatus(status);
  if (requestId || trackingNumber) {
    const recorded = recordDeliveryStatus({ requestId, trackingNumber, status: mapped, dbPath });
    if (!recorded.ok && recorded.code !== "SHIPMENT_NOT_FOUND") return recorded;
  }
  return {
    ok: true,
    status: mapped,
    providerStatus: String(status),
    carrier: carrierCheck.carrier,
    trackingNumber: trackingNumber ? String(trackingNumber).toUpperCase() : null,
    events: [{ status: mapped, at: new Date().toISOString(), simulated: true }],
    ...safetyFlags(),
  };
}

function track(req = {}) {
  const carrierOperations = require("./carrierOperations");
  const carrier = String(req.carrier || req.carrierId || "dhl");
  if (req.trackingNumber) {
    return carrierOperations.track({
      carrierId: carrier,
      trackingNumber: req.trackingNumber,
    });
  }
  return fail("EXTERNAL_ACCESS_REQUIRED", {
    events: [],
    dryRun: true,
    realMoneyMovement: false,
    liveTracking: false,
    note: "Live carrier tracking is not called. Missing credentials stay EXTERNAL_ACCESS_REQUIRED.",
  });
}

function getAdapter(id) {
  const carrierCheck = validateCarrier(id);
  if (!carrierCheck.ok) return null;
  return {
    id: carrierCheck.carrier,
    protocol: `${carrierCheck.carrier.toLowerCase()}-mock`,
    createShipment: (req = {}) => createShipment({ ...req, carrier: carrierCheck.carrier }),
    createLabel: (req = {}) => createLabel({ ...req, carrier: carrierCheck.carrier }),
    trackShipment: (req = {}) => simulateTrack({ ...req, carrier: carrierCheck.carrier }),
    normalizeStatus,
  };
}

function snapshot() {
  return {
    carriers: [...CARRIERS],
    live: false,
    credentialsStored: false,
    contract: "LOCAL_DRY",
    ...safetyFlags(),
  };
}

module.exports = {
  CARRIERS,
  STATUSES,
  createShipment,
  createLabel,
  track,
  simulateTrack,
  normalizeStatus,
  snapshot,
  getAdapter,
  validateCarrier,
  validateTrackingNumber,
  validateShipment,
  recordDeliveryStatus,
  queryStatus,
  resolveIsolatedDbPath,
};
