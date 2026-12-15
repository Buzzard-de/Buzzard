import { describe, it, expect, afterAll, vi } from "vitest";
import { createRequire } from "node:module";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { Worker } from "node:worker_threads";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const {
  openTempShipmentFindings,
  findingFingerprint,
  assertTempDatabasePath,
  migrateShipmentFindings,
  MIGRATION_SQL,
  createShipmentFindingService,
} = require("../lib/operations/shipmentFindings.js");
const { can } = require("../lib/rbac.js");
const { maskAuditFields } = require("../lib/coreAudit.js");

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "..", "..");
const dbPath = path.join(os.tmpdir(), `buzzard-m11-${process.pid}-${Date.now()}.db`);
const auditLogPath = path.join(root, "server", "data", "audit-log.json");
const securityLogPath = path.join(root, "server", "data", "security-log.json");

function fileSha256(filePath) {
  if (!fs.existsSync(filePath)) return "absent";
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex");
}

const hashesAtStart = {
  audit: fileSha256(auditLogPath),
  security: fileSha256(securityLogPath),
};

const creator = { id: "actor-order", role: "order_manager" };
const reader = { id: "actor-reader", role: "read_only" };
const resolver = { id: "actor-admin", role: "administrator" };
const staff = { id: "actor-staff", role: "staff" };

function openStore() {
  return openTempShipmentFindings(dbPath);
}

function assertIsolatedPath(filePath) {
  const resolved = assertTempDatabasePath(filePath);
  if (resolved.startsWith("/var/data") || resolved.endsWith(`${path.sep}server${path.sep}data${path.sep}buzzard.db`)) {
    throw new Error("LIVE_DB_FORBIDDEN");
  }
  return resolved;
}

function openIsolatedDatabase(filePath) {
  const resolved = assertIsolatedPath(filePath);
  const Database = require("better-sqlite3");
  const db = new Database(resolved);
  db.pragma("foreign_keys = ON");
  db.pragma("journal_mode = WAL");
  return db;
}

function schemaNames(db) {
  return db.prepare(`
    SELECT type, name
    FROM sqlite_master
    WHERE name IN (
      'shipment_findings',
      'shipment_finding_events',
      'idx_shipment_findings_one_open',
      'idx_shipment_finding_events_finding'
    )
    ORDER BY name
  `).all();
}

function removeDatabase(filePath) {
  for (const suffix of ["", "-wal", "-shm"]) {
    const file = `${filePath}${suffix}`;
    if (fs.existsSync(file)) fs.unlinkSync(file);
  }
}

afterAll(() => {
  for (const suffix of ["", "-wal", "-shm"]) {
    const file = `${dbPath}${suffix}`;
    if (fs.existsSync(file)) fs.unlinkSync(file);
  }
});

describe("M11 shipment findings", () => {
  it("rejects live and default database paths", () => {
    expect(() => assertTempDatabasePath("/var/data/buzzard.db")).toThrow("TEMP_DB_REQUIRED");
    expect(() => assertTempDatabasePath(path.join(root, "server", "data", "buzzard.db"))).toThrow(
      "TEMP_DB_REQUIRED"
    );
    expect(dbPath.startsWith("/var/data")).toBe(false);
  });

  it("stores a finding and reads it after the database is reopened", () => {
    const first = openStore();
    const created = first.createFinding(creator, {
      fulfillmentId: " Ful-1 ",
      category: "Carrier",
      code: "NO_TRACKING",
    });
    expect(created).toMatchObject({ ok: true, created: true, code: "CREATED" });
    expect(created.finding.fingerprint).toBe("ful-1:carrier:no_tracking");
    expect(created.finding.status).toBe("OPEN");
    expect(created.finding.events).toHaveLength(1);
    first.close();

    const second = openStore();
    const read = second.getFinding(reader, created.finding.id);
    expect(read.ok).toBe(true);
    expect(read.finding.id).toBe(created.finding.id);
    expect(read.finding.events[0]).toMatchObject({
      actorId: "actor-order",
      action: "CREATE",
      previousStatus: null,
      nextStatus: "OPEN",
      result: "CREATED",
    });
    second.close();
  });

  it("does not create a second open finding for the same fingerprint", () => {
    const store = openStore();
    const again = store.createFinding(creator, {
      fulfillmentId: "ful-1",
      category: "carrier",
      code: "no_tracking",
    });
    expect(again).toMatchObject({ ok: true, created: false, code: "OPEN_EXISTS" });
    const count = store.getFinding(reader, again.finding.id);
    expect(count.finding.events.filter((event) => event.action === "CREATE")).toHaveLength(1);
    store.close();
  });

  it("creates a different finding for another fulfillment or category", () => {
    const store = openStore();
    const otherFulfillment = store.createFinding(creator, {
      fulfillmentId: "ful-2",
      category: "carrier",
      code: "no_tracking",
    });
    const otherCategory = store.createFinding(creator, {
      fulfillmentId: "ful-1",
      category: "label",
      code: "no_tracking",
    });
    expect(otherFulfillment.created).toBe(true);
    expect(otherCategory.created).toBe(true);
    expect(otherFulfillment.finding.fingerprint).not.toBe(otherCategory.finding.fingerprint);
    expect(findingFingerprint("FUL-2", " Carrier ", "NO_TRACKING")).toBe("ful-2:carrier:no_tracking");
    store.close();
  });

  it("allows the same fingerprint after the open finding is resolved and keeps history", () => {
    const store = openStore();
    const open = store.getFinding(reader, store.createFinding(creator, {
      fulfillmentId: "ful-9",
      category: "carrier",
      code: "delay",
    }).finding.id);
    const denied = store.resolveFinding(creator, open.finding.id);
    expect(denied).toMatchObject({ ok: false, code: "FORBIDDEN" });
    const resolved = store.resolveFinding(resolver, open.finding.id);
    expect(resolved).toMatchObject({ ok: true, code: "RESOLVED" });
    expect(resolved.finding.status).toBe("RESOLVED");
    const recreated = store.createFinding(creator, {
      fulfillmentId: "ful-9",
      category: "carrier",
      code: "delay",
    });
    expect(recreated.created).toBe(true);
    expect(recreated.finding.id).not.toBe(open.finding.id);
    const prior = store.getFinding(reader, open.finding.id);
    expect(prior.finding.status).toBe("RESOLVED");
    expect(prior.finding.events.map((event) => event.action)).toEqual(["CREATE", "RESOLVE"]);
    expect(prior.finding.events[1]).toMatchObject({
      actorId: "actor-admin",
      previousStatus: "OPEN",
      nextStatus: "RESOLVED",
      result: "RESOLVED",
    });
    expect(prior.finding.events[1].at).toEqual(expect.any(String));
    store.close();
  });

  it("does not store a PASS result", () => {
    const store = openStore();
    const before = store.createFinding(creator, {
      fulfillmentId: "ful-pass",
      category: "carrier",
      code: "other",
    });
    const pass = store.createFinding(creator, {
      fulfillmentId: "ful-pass",
      category: "carrier",
      code: "PASS",
    });
    const passResult = store.createFinding(creator, {
      fulfillmentId: "ful-pass",
      category: "carrier",
      code: "delay",
      result: "pass",
    });
    expect(pass).toMatchObject({ ok: true, created: false, code: "PASS_IGNORED" });
    expect(passResult.code).toBe("PASS_IGNORED");
    expect(pass.finding).toBeUndefined();
    const still = store.getFinding(reader, before.finding.id);
    expect(still.finding.events).toHaveLength(1);
    store.close();
  });

  it("rejects missing actors and actors without create or resolve permission", () => {
    const store = openStore();
    expect(store.createFinding(null, { fulfillmentId: "ful-3", category: "carrier", code: "x" }).code).toBe(
      "ACTOR_REQUIRED"
    );
    expect(store.createFinding({ role: "order_manager" }, { fulfillmentId: "ful-3", category: "carrier", code: "x" }).code).toBe(
      "ACTOR_REQUIRED"
    );
    expect(store.createFinding(staff, { fulfillmentId: "ful-3", category: "carrier", code: "x" }).code).toBe(
      "FORBIDDEN"
    );
    expect(store.resolveFinding({}, "sf-missing").code).toBe("ACTOR_REQUIRED");
    expect(can("order_manager", "logistics.write")).toBe(true);
    expect(can("order_manager", "shipment_finding.resolve")).toBe(false);
    expect(can("administrator", "shipment_finding.resolve")).toBe(true);
    expect(can("read_only", "shipment_finding.read")).toBe(true);
    expect(can("read_only", "shipment_finding.create")).toBe(false);
    store.close();
  });

  it("records a review without changing status or removing earlier events", () => {
    const store = openStore();
    const created = store.createFinding(creator, {
      fulfillmentId: "ful-review",
      category: "carrier",
      code: "hold",
    });
    const denied = store.reviewFinding(staff, created.finding.id);
    expect(denied.code).toBe("FORBIDDEN");
    const reviewed = store.reviewFinding(reader, created.finding.id);
    expect(reviewed.finding.status).toBe("OPEN");
    expect(reviewed.finding.events.map((event) => event.action)).toEqual(["CREATE", "REVIEW"]);
    expect(reviewed.finding.events[0].result).toBe("CREATED");
    store.close();
  });

  it("lists CREATE before REVIEW when both events share one timestamp", () => {
    const orderPath = path.join(os.tmpdir(), `buzzard-m11-order-${process.pid}-${Date.now()}.db`);
    vi.useFakeTimers({ now: new Date("2026-12-15T11:48:00.000Z") });
    try {
      const store = openTempShipmentFindings(orderPath);
      const created = store.createFinding(creator, {
        fulfillmentId: "ful-order",
        category: "carrier",
        code: "hold",
      });
      const reviewed = store.reviewFinding(reader, created.finding.id);
      const actions = reviewed.finding.events.map((event) => event.action);
      expect(created.finding.events[0].at).toBe(reviewed.finding.events[1].at);
      expect(reviewed.finding.status).toBe("OPEN");
      expect(actions).toEqual(["CREATE", "REVIEW"]);
      expect(reviewed.finding.events).toHaveLength(2);
      expect(store.getFinding(reader, created.finding.id).finding.events.map((event) => event.action)).toEqual(actions);
      expect(store.getFinding(reader, created.finding.id).finding.events.map((event) => event.action)).toEqual(actions);
      store.close();

      const reopened = openTempShipmentFindings(orderPath);
      const persisted = reopened.getFinding(reader, created.finding.id);
      expect(persisted.finding.status).toBe("OPEN");
      expect(persisted.finding.events.map((event) => event.action)).toEqual(["CREATE", "REVIEW"]);
      expect(persisted.finding.events[0].result).toBe("CREATED");
      reopened.close();
    } finally {
      vi.useRealTimers();
      removeDatabase(orderPath);
    }
  });

  it("masks secrets with the existing M01 helper and leaves M07 and the sales lock unchanged", () => {
    const masked = maskAuditFields({
      field: "password",
      oldValue: "secret-old",
      newValue: "secret-new",
      metadata: { apiKey: "key-1", password: "secret-meta", note: "visible" },
    });
    expect(masked.oldValue).toBe("[REDACTED]");
    expect(masked.newValue).toBe("[REDACTED]");
    expect(masked.metadata).toEqual({
      apiKey: "[REDACTED]",
      password: "[REDACTED]",
      note: "visible",
    });

    const store = openStore();
    const created = store.createFinding(creator, {
      fulfillmentId: "ful-mask",
      category: "carrier",
      code: "note",
      metadata: { apiKey: "key-1", password: "secret-meta", note: "visible" },
    });
    expect(created.finding.events[0].metadata).toEqual({
      apiKey: "[REDACTED]",
      password: "[REDACTED]",
      note: "visible",
    });
    expect(JSON.stringify(created.finding)).not.toContain("secret-meta");
    expect(JSON.stringify(created.finding)).not.toContain("key-1");
    store.close();

    const orderSource = fs.readFileSync(path.join(root, "server", "lib", "commerce", "orderService.js"), "utf8");
    expect(orderSource).toContain('action: "commerce.order_status"');
    expect(orderSource).not.toContain("shipment_finding");
    const moneySource = fs.readFileSync(path.join(root, "server", "lib", "commerce", "commerceValidation.js"), "utf8");
    expect(moneySource).toContain("function readMoneyCents(amount)");
    expect(moneySource).toContain("function readCountryCodeStatus(country)");
    const routeSource = fs.readFileSync(path.join(root, "lib", "market", "countries.ts"), "utf8");
    expect(routeSource).toContain("export function readMarketRouteClass");
    expect(routeSource).toContain("export function readCountryEquality");

    const render = fs.readFileSync(path.join(root, "render.yaml"), "utf8");
    const sales = [...render.matchAll(/key: BUZZARD_SALES_ENABLED\n\s+value: "([^"]+)"/g)].map((match) => match[1]);
    expect(sales).toEqual(["0", "0"]);
    expect(process.env.BUZZARD_SALES_ENABLED).not.toBe("1");
    expect(fileSha256(auditLogPath)).toBe(hashesAtStart.audit);
    expect(fileSha256(securityLogPath)).toBe(hashesAtStart.security);
  });

  it("lets two concurrent creates leave a single open finding", async () => {
    const racePath = path.join(os.tmpdir(), `buzzard-m11-race-${process.pid}.db`);
    const prepared = openTempShipmentFindings(racePath);
    prepared.close();
    const modulePath = path.join(root, "server", "lib", "operations", "shipmentFindings.js");
    const run = (workerData) =>
      new Promise((resolve, reject) => {
        const worker = new Worker(
          `
            const { parentPort, workerData } = require("node:worker_threads");
            const { openTempShipmentFindings } = require(workerData.modulePath);
            const store = openTempShipmentFindings(workerData.dbPath);
            const result = store.createFinding(workerData.actor, workerData.input);
            store.close();
            parentPort.postMessage({ created: result.created, code: result.code, id: result.finding && result.finding.id });
          `,
          { eval: true, workerData }
        );
        worker.once("message", resolve);
        worker.once("error", reject);
      });
    const input = { fulfillmentId: "ful-race", category: "carrier", code: "double" };
    const actor = { id: "actor-race", role: "order_manager" };
    const [left, right] = await Promise.all([
      run({ modulePath, dbPath: racePath, actor, input }),
      run({ modulePath, dbPath: racePath, actor, input }),
    ]);
    const createdCount = [left, right].filter((result) => result.created).length;
    expect(createdCount).toBe(1);
    const check = openTempShipmentFindings(racePath);
    const ids = new Set([left.id, right.id].filter(Boolean));
    expect(ids.size).toBe(1);
    const finding = check.getFinding(reader, [...ids][0]);
    expect(finding.finding.status).toBe("OPEN");
    expect(finding.finding.events.filter((event) => event.action === "CREATE")).toHaveLength(1);
    check.close();
    removeDatabase(racePath);
  });

  it("applies the first migration and keeps rows on the second run", () => {
    const filePath = path.join(os.tmpdir(), `buzzard-m11-migrate-${process.pid}.db`);
    removeDatabase(filePath);
    const db = openIsolatedDatabase(filePath);
    migrateShipmentFindings(db);
    expect(schemaNames(db)).toEqual([
      { type: "index", name: "idx_shipment_finding_events_finding" },
      { type: "index", name: "idx_shipment_findings_one_open" },
      { type: "table", name: "shipment_finding_events" },
      { type: "table", name: "shipment_findings" },
    ]);
    const service = createShipmentFindingService(db);
    const created = service.createFinding(creator, {
      fulfillmentId: "ful-keep",
      category: "carrier",
      code: "held",
    });
    const before = db.prepare("SELECT id, fingerprint, status FROM shipment_findings").all();
    const eventsBefore = db.prepare("SELECT action, result FROM shipment_finding_events").all();
    migrateShipmentFindings(db);
    expect(db.prepare("SELECT id, fingerprint, status FROM shipment_findings").all()).toEqual(before);
    expect(db.prepare("SELECT action, result FROM shipment_finding_events").all()).toEqual(eventsBefore);
    expect(created.finding.id).toBe(before[0].id);
    db.close();
    removeDatabase(filePath);
  });

  it("joins an open transaction instead of committing it", () => {
    const filePath = path.join(os.tmpdir(), `buzzard-m11-owner-${process.pid}.db`);
    removeDatabase(filePath);
    const db = openIsolatedDatabase(filePath);
    db.exec("BEGIN IMMEDIATE");
    migrateShipmentFindings(db);
    expect(db.inTransaction).toBe(true);
    expect(schemaNames(db)).toHaveLength(4);
    db.exec("ROLLBACK");
    expect(schemaNames(db)).toEqual([]);
    db.close();
    removeDatabase(filePath);
  });

  it("rolls back every new table and index when one migration statement fails", () => {
    const filePath = path.join(os.tmpdir(), `buzzard-m11-rollback-${process.pid}.db`);
    removeDatabase(filePath);
    const db = openIsolatedDatabase(filePath);
    expect(() => {
      migrateShipmentFindings(db, `${MIGRATION_SQL}\nSELECT * FROM m11_missing_relation_for_rollback;`);
    }).toThrowError(/rolled back/);
    try {
      migrateShipmentFindings(db, `${MIGRATION_SQL}\nSELECT * FROM m11_missing_relation_for_rollback;`);
    } catch (error) {
      expect(error.code).toBe("MIGRATION_ROLLED_BACK");
    }
    expect(schemaNames(db)).toEqual([]);
    expect(db.prepare("SELECT name FROM sqlite_master WHERE type IN ('table', 'index') AND name LIKE 'shipment_finding%'").all()).toEqual([]);
    migrateShipmentFindings(db);
    expect(schemaNames(db)).toHaveLength(4);
    const service = createShipmentFindingService(db);
    const created = service.createFinding(creator, {
      fulfillmentId: "ful-after-rollback",
      category: "carrier",
      code: "recovered",
    });
    const read = service.getFinding(reader, created.finding.id);
    expect(read.finding.fingerprint).toBe("ful-after-rollback:carrier:recovered");
    expect(read.finding.events.map((event) => event.action)).toEqual(["CREATE"]);
    db.close();
    removeDatabase(filePath);
  });

  it("lets two concurrent migrations finish with one schema", async () => {
    const filePath = path.join(os.tmpdir(), `buzzard-m11-migrate-race-${process.pid}.db`);
    removeDatabase(filePath);
    const prepared = openIsolatedDatabase(filePath);
    prepared.close();
    const modulePath = path.join(root, "server", "lib", "operations", "shipmentFindings.js");
    const run = () =>
      new Promise((resolve, reject) => {
        const worker = new Worker(
          `
            const { parentPort, workerData } = require("node:worker_threads");
            const Database = require(require.resolve("better-sqlite3", { paths: [require("node:path").dirname(workerData.modulePath)] }));
            const { migrateShipmentFindings } = require(workerData.modulePath);
            const db = new Database(workerData.dbPath);
            db.pragma("busy_timeout = 200");
            try {
              migrateShipmentFindings(db);
              parentPort.postMessage({ ok: true });
            } catch (error) {
              parentPort.postMessage({ ok: false, code: error.code, message: error.message });
            } finally {
              db.close();
            }
          `,
          { eval: true, workerData: { modulePath, dbPath: filePath } }
        );
        worker.once("message", resolve);
        worker.once("error", reject);
      });
    const [left, right] = await Promise.all([run(), run()]);
    expect(left).toEqual({ ok: true });
    expect(right).toEqual({ ok: true });
    const db = openIsolatedDatabase(filePath);
    expect(schemaNames(db)).toHaveLength(4);
    db.close();
    removeDatabase(filePath);
  });
});
