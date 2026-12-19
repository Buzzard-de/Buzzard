"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const { can } = require("../rbac");
const { maskAuditFields } = require("../coreAudit");

const CREATE_PERMISSION = "shipment_finding.create";
const READ_PERMISSION = "shipment_finding.read";
const RESOLVE_PERMISSION = "shipment_finding.resolve";

const MIGRATION_SQL = `
CREATE TABLE IF NOT EXISTS shipment_findings (
  id TEXT PRIMARY KEY,
  fulfillment_id TEXT NOT NULL,
  category TEXT NOT NULL,
  code TEXT NOT NULL,
  fingerprint TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('OPEN', 'RESOLVED')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_shipment_findings_one_open
  ON shipment_findings(fingerprint) WHERE status = 'OPEN';
CREATE TABLE IF NOT EXISTS shipment_finding_events (
  id TEXT PRIMARY KEY,
  finding_id TEXT NOT NULL,
  actor_id TEXT NOT NULL,
  at TEXT NOT NULL,
  action TEXT NOT NULL,
  previous_status TEXT,
  next_status TEXT NOT NULL,
  result TEXT NOT NULL,
  metadata_json TEXT,
  FOREIGN KEY (finding_id) REFERENCES shipment_findings(id)
);
CREATE INDEX IF NOT EXISTS idx_shipment_finding_events_finding
  ON shipment_finding_events(finding_id, at);
`;

const MIGRATION_ATTEMPTS = 5;
const MIGRATION_BUSY_MS = 200;
const MIGRATION_BUDGET_MS = 1200;

function pause(ms) {
  if (ms <= 0) return;
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

function readBusyTimeout(db) {
  try {
    const value = Number(db.pragma("busy_timeout", { simple: true }));
    return Number.isFinite(value) ? value : 0;
  } catch {
    return 0;
  }
}

function migrationError(message, code, cause) {
  const error = new Error(message);
  error.code = code;
  if (cause) error.cause = cause;
  return error;
}

function migrateShipmentFindings(db, sql = MIGRATION_SQL) {
  if (!db || typeof db.exec !== "function" || typeof db.transaction !== "function") {
    throw new TypeError("Shipment finding migration requires an open SQLite database.");
  }
  if (typeof sql !== "string" || !sql.trim()) {
    throw new TypeError("Shipment finding migration SQL must be a non-empty string.");
  }
  if (db.inTransaction) {
    db.exec(sql);
    return;
  }

  const previousTimeout = readBusyTimeout(db);
  db.pragma(`busy_timeout = ${MIGRATION_BUSY_MS}`);
  const apply = db.transaction(() => {
    db.exec(sql);
  });
  const started = Date.now();
  let lastBusy = null;
  try {
    for (let attempt = 1; attempt <= MIGRATION_ATTEMPTS; attempt += 1) {
      try {
        apply.immediate();
        return;
      } catch (error) {
        if (!isBusy(error)) {
          throw migrationError(
            `Shipment finding migration rolled back: ${error.message}`,
            "MIGRATION_ROLLED_BACK",
            error
          );
        }
        lastBusy = error;
        const elapsed = Date.now() - started;
        if (attempt === MIGRATION_ATTEMPTS || elapsed >= MIGRATION_BUDGET_MS) break;
        pause(Math.min(50, MIGRATION_BUDGET_MS - elapsed));
      }
    }
    throw migrationError(
      "Shipment finding migration remained busy after 5 attempts.",
      "MIGRATION_BUSY",
      lastBusy
    );
  } finally {
    db.pragma(`busy_timeout = ${previousTimeout}`);
  }
}

function normalizePart(value) {
  return String(value ?? "").trim().toLowerCase();
}

function findingFingerprint(fulfillmentId, category, code) {
  return [normalizePart(fulfillmentId), normalizePart(category), normalizePart(code)].join(":");
}

function actorGate(actor, permission) {
  if (!actor || typeof actor !== "object" || Array.isArray(actor)) {
    return { ok: false, code: "ACTOR_REQUIRED" };
  }
  const id = String(actor.id ?? "").trim();
  const role = String(actor.role ?? "").trim();
  if (!id || !role) return { ok: false, code: "ACTOR_REQUIRED" };
  if (!can(role, permission)) return { ok: false, code: "FORBIDDEN" };
  return { ok: true, id, role };
}

function maskedMetadata(metadata) {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) return null;
  const masked = maskAuditFields({ metadata }).metadata;
  return JSON.stringify(masked);
}

function mapFinding(row) {
  if (!row) return null;
  return {
    id: row.id,
    fulfillmentId: row.fulfillment_id,
    category: row.category,
    code: row.code,
    fingerprint: row.fingerprint,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapEvent(row) {
  let metadata = null;
  if (row.metadata_json) {
    try {
      metadata = JSON.parse(row.metadata_json);
    } catch {
      metadata = null;
    }
  }
  return {
    id: row.id,
    findingId: row.finding_id,
    actorId: row.actor_id,
    at: row.at,
    action: row.action,
    previousStatus: row.previous_status,
    nextStatus: row.next_status,
    result: row.result,
    metadata,
  };
}

function isConstraint(error) {
  const code = String(error && error.code ? error.code : "");
  return code.startsWith("SQLITE_CONSTRAINT");
}

function isBusy(error) {
  const code = String(error && error.code ? error.code : "");
  return code === "SQLITE_BUSY" || code === "SQLITE_BUSY_SNAPSHOT";
}

function withBusyRetry(work) {
  let last = null;
  for (let attempt = 0; attempt < 8; attempt += 1) {
    try {
      return work();
    } catch (error) {
      if (!isBusy(error)) throw error;
      last = error;
    }
  }
  throw last;
}

function createShipmentFindingService(db) {
  db.pragma("foreign_keys = ON");
  migrateShipmentFindings(db);

  const selectOpen = db.prepare(
    "SELECT * FROM shipment_findings WHERE fingerprint = ? AND status = 'OPEN'"
  );
  const selectById = db.prepare("SELECT * FROM shipment_findings WHERE id = ?");
  const selectEvents = db.prepare(
    "SELECT * FROM shipment_finding_events WHERE finding_id = ? ORDER BY at ASC, rowid ASC"
  );
  const insertFinding = db.prepare(`
    INSERT INTO shipment_findings(
      id, fulfillment_id, category, code, fingerprint, status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, 'OPEN', ?, ?)
  `);
  const insertEvent = db.prepare(`
    INSERT INTO shipment_finding_events(
      id, finding_id, actor_id, at, action, previous_status, next_status, result, metadata_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const resolveRow = db.prepare(`
    UPDATE shipment_findings
    SET status = 'RESOLVED', updated_at = ?
    WHERE id = ? AND status = 'OPEN'
  `);

  function eventsFor(findingId) {
    return selectEvents.all(findingId).map(mapEvent);
  }

  function withEvents(row) {
    const finding = mapFinding(row);
    if (!finding) return null;
    return { ...finding, events: eventsFor(finding.id) };
  }

  function createFinding(actor, input = {}) {
    const gate = actorGate(actor, CREATE_PERMISSION);
    if (!gate.ok) return gate;
    const fulfillmentId = normalizePart(input.fulfillmentId);
    const category = normalizePart(input.category);
    const code = normalizePart(input.code);
    if (!fulfillmentId || !category || !code) return { ok: false, code: "INVALID_INPUT" };
    if (code === "pass" || normalizePart(input.result) === "pass") {
      return { ok: true, created: false, code: "PASS_IGNORED" };
    }
    const fingerprint = findingFingerprint(fulfillmentId, category, code);
    const metadata = maskedMetadata(input.metadata);
    const write = db.transaction(() => {
      const existing = selectOpen.get(fingerprint);
      if (existing) return { created: false, row: existing };
      const now = new Date().toISOString();
      const id = `sf-${crypto.randomUUID()}`;
      insertFinding.run(id, fulfillmentId, category, code, fingerprint, now, now);
      insertEvent.run(
        `sfe-${crypto.randomUUID()}`,
        id,
        gate.id,
        now,
        "CREATE",
        null,
        "OPEN",
        "CREATED",
        metadata
      );
      return { created: true, row: selectById.get(id) };
    });
    try {
      const written = withBusyRetry(() => write.immediate());
      return {
        ok: true,
        created: written.created,
        code: written.created ? "CREATED" : "OPEN_EXISTS",
        finding: withEvents(written.row),
      };
    } catch (error) {
      if (!isConstraint(error)) throw error;
      const existing = selectOpen.get(fingerprint);
      return {
        ok: true,
        created: false,
        code: "OPEN_EXISTS",
        finding: withEvents(existing),
      };
    }
  }

  function reviewFinding(actor, findingId) {
    const gate = actorGate(actor, READ_PERMISSION);
    if (!gate.ok) return gate;
    const id = String(findingId ?? "").trim();
    if (!id) return { ok: false, code: "INVALID_INPUT" };
    const write = db.transaction(() => {
      const row = selectById.get(id);
      if (!row) return { missing: true };
      const now = new Date().toISOString();
      insertEvent.run(
        `sfe-${crypto.randomUUID()}`,
        row.id,
        gate.id,
        now,
        "REVIEW",
        row.status,
        row.status,
        "REVIEWED",
        null
      );
      return { row: selectById.get(row.id) };
    });
    const written = write();
    if (written.missing) return { ok: false, code: "NOT_FOUND" };
    return { ok: true, code: "REVIEWED", finding: withEvents(written.row) };
  }

  function resolveFinding(actor, findingId) {
    const gate = actorGate(actor, RESOLVE_PERMISSION);
    if (!gate.ok) return gate;
    const id = String(findingId ?? "").trim();
    if (!id) return { ok: false, code: "INVALID_INPUT" };
    const write = db.transaction(() => {
      const row = selectById.get(id);
      if (!row) return { missing: true };
      if (row.status !== "OPEN") return { closed: true, row };
      const now = new Date().toISOString();
      const changed = resolveRow.run(now, row.id);
      if (changed.changes !== 1) {
        const current = selectById.get(row.id);
        return { closed: true, row: current };
      }
      insertEvent.run(
        `sfe-${crypto.randomUUID()}`,
        row.id,
        gate.id,
        now,
        "RESOLVE",
        "OPEN",
        "RESOLVED",
        "RESOLVED",
        null
      );
      return { row: selectById.get(row.id) };
    });
    const written = write();
    if (written.missing) return { ok: false, code: "NOT_FOUND" };
    if (written.closed) return { ok: false, code: "NOT_OPEN", finding: withEvents(written.row) };
    return { ok: true, code: "RESOLVED", finding: withEvents(written.row) };
  }

  function getFinding(actor, findingId) {
    const gate = actorGate(actor, READ_PERMISSION);
    if (!gate.ok) return gate;
    const row = selectById.get(String(findingId ?? "").trim());
    if (!row) return { ok: false, code: "NOT_FOUND" };
    return { ok: true, code: "READ", finding: withEvents(row) };
  }

  return {
    createFinding,
    reviewFinding,
    resolveFinding,
    getFinding,
    close: () => {},
  };
}

function assertTempDatabasePath(dbPath) {
  const resolved = path.resolve(String(dbPath || ""));
  const temporary = path.resolve(os.tmpdir());
  const defaultCatalog = path.resolve(__dirname, "..", "..", "data", "buzzard.db");
  if (resolved === defaultCatalog || resolved.endsWith(`${path.sep}server${path.sep}data${path.sep}buzzard.db`)) {
    throw new Error("TEMP_DB_REQUIRED");
  }
  if (!resolved.startsWith(`${temporary}${path.sep}`)) {
    throw new Error("TEMP_DB_REQUIRED");
  }
  if (resolved.startsWith("/var/data")) {
    throw new Error("LIVE_DB_FORBIDDEN");
  }
  return resolved;
}

function openTempShipmentFindings(dbPath) {
  const resolved = assertTempDatabasePath(dbPath);
  fs.mkdirSync(path.dirname(resolved), { recursive: true });
  const Database = require("better-sqlite3");
  const db = new Database(resolved);
  db.pragma("busy_timeout = 5000");
  db.exec("PRAGMA journal_mode = WAL");
  const service = createShipmentFindingService(db);
  service.close = () => db.close();
  service.path = resolved;
  return service;
}

module.exports = {
  CREATE_PERMISSION,
  READ_PERMISSION,
  RESOLVE_PERMISSION,
  MIGRATION_SQL,
  migrateShipmentFindings,
  findingFingerprint,
  createShipmentFindingService,
  openTempShipmentFindings,
  assertTempDatabasePath,
};
