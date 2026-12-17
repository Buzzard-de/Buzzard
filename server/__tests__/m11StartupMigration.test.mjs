import { describe, it, expect, afterAll } from "vitest";
import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { createIsolatedDatabasePath, isolatedChildEnv, lockSalesForTests, removeIsolatedDatabase } from "./helpers/isolatedDatabase.mjs";

lockSalesForTests();
const require = createRequire(import.meta.url);
const Database = require("better-sqlite3");

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const dbModule = path.join(root, "server", "lib", "db.js");
const files = [];

function fileSha256(filePath) {
  if (!fs.existsSync(filePath)) return "absent";
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex");
}

function fileStamp(filePath) {
  if (!fs.existsSync(filePath)) return "absent";
  const stat = fs.statSync(filePath);
  return `${stat.size}:${stat.mtimeMs}`;
}

const auditLogPath = path.join(root, "server", "data", "audit-log.json");
const securityLogPath = path.join(root, "server", "data", "security-log.json");
const livePaths = [
  "/var/data/buzzard.db",
  path.join(root, "server", "data", "buzzard.db"),
];
const hashesAtStart = {
  audit: fileSha256(auditLogPath),
  security: fileSha256(securityLogPath),
};
const liveAtStart = Object.fromEntries(livePaths.map((filePath) => [filePath, fileStamp(filePath)]));

function tempDatabasePath(label) {
  const filePath = createIsolatedDatabasePath(`m11-startup-${label}`);
  files.push(filePath);
  return filePath;
}

function assertTempChoice(filePath) {
  const resolved = path.resolve(filePath);
  const temporary = path.resolve(os.tmpdir());
  expect(resolved.startsWith(`${temporary}${path.sep}`)).toBe(true);
  expect(resolved.startsWith("/var/data")).toBe(false);
  expect(resolved.endsWith(`${path.sep}server${path.sep}data${path.sep}buzzard.db`)).toBe(false);
  return resolved;
}

function loadDatabase(filePath, failMigration) {
  const resolved = assertTempChoice(filePath);
  const script = `
    const fs = require("fs");
    const os = require("os");
    const path = require("path");
    const Module = require("module");
    const resolved = path.resolve(process.env.BUZZARD_DB_PATH);
    const temporary = path.resolve(os.tmpdir());
    const portable = resolved.split(path.sep).join("/");
    if (
      !resolved.startsWith(temporary + path.sep) ||
      resolved.startsWith("/var/data") ||
      portable.endsWith("/server/data/buzzard.db")
    ) {
      console.error("TEMP_DB_REQUIRED");
      process.exit(3);
    }
    if (process.env.BUZZARD_M11_FAIL_MIGRATION === "1") {
      const original = Module.prototype.require;
      Module.prototype.require = function (id) {
        const loaded = original.apply(this, arguments);
        if (
          typeof id === "string" &&
          id.includes("shipmentFindings") &&
          loaded &&
          typeof loaded.migrateShipmentFindings === "function" &&
          !loaded.__m11FailWrapped
        ) {
          const real = loaded.migrateShipmentFindings;
          loaded.migrateShipmentFindings = (database) => real(
            database,
            loaded.MIGRATION_SQL + "\\nSELECT * FROM m11_missing_relation_for_rollback;"
          );
          loaded.__m11FailWrapped = true;
        }
        return loaded;
      };
    }
    const opened = require(process.env.M11_DB_MODULE);
    const names = opened.db.prepare(
      "SELECT type, name FROM sqlite_master WHERE name IN ('shipment_findings','shipment_finding_events','idx_shipment_findings_one_open','idx_shipment_finding_events_finding') ORDER BY name"
    ).all();
    const categories = opened.db.prepare("SELECT COUNT(*) AS n FROM categories").get().n;
    console.log("M11_STARTUP_RESULT " + JSON.stringify({ dbPath: opened.dbPath, names, categories }));
  `;
  return spawnSync(process.execPath, ["-e", script], {
    cwd: root,
    env: isolatedChildEnv(resolved, {
      BUZZARD_M11_FAIL_MIGRATION: failMigration ? "1" : "0",
      M11_DB_MODULE: dbModule,
    }),
    encoding: "utf8",
  });
}

function resultLine(output) {
  const line = String(output || "").split("\n").find((entry) => entry.startsWith("M11_STARTUP_RESULT "));
  if (!line) return null;
  return JSON.parse(line.slice("M11_STARTUP_RESULT ".length));
}

function openTemp(filePath) {
  const resolved = assertTempChoice(filePath);
  return new Database(resolved, { readonly: true, fileMustExist: true });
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
    OR name LIKE 'shipment_finding%'
    ORDER BY name
  `).all();
}

afterAll(() => {
  const failures = [];
  for (const filePath of files) {
    try {
      removeIsolatedDatabase(filePath);
    } catch (error) {
      failures.push(error.message);
    }
  }
  if (failures.length) throw new Error(failures.join("; "));
});

describe("M11 startup migration", () => {
  it("places the migration after part 17 and before seed, through the existing db load", () => {
    const dbSource = fs.readFileSync(path.join(root, "server", "lib", "db.js"), "utf8");
    const serverSource = fs.readFileSync(path.join(root, "server", "server.js"), "utf8");
    const authSource = fs.readFileSync(path.join(root, "server", "lib", "dbAuth.js"), "utf8");
    const findingsSource = fs.readFileSync(path.join(root, "server", "lib", "operations", "shipmentFindings.js"), "utf8");
    const partCall = dbSource.indexOf("migrateCoreFoundationPart17();");
    const migrationCall = dbSource.indexOf("migrateShipmentFindings(db);");
    const seedCall = dbSource.indexOf("\nseed();");
    expect(partCall).toBeGreaterThan(-1);
    expect(migrationCall).toBeGreaterThan(partCall);
    expect(seedCall).toBeGreaterThan(migrationCall);
    expect(serverSource.indexOf("require('./lib/dbAuth')")).toBeLessThan(serverSource.indexOf("server.listen"));
    expect(authSource).toContain('require("./db")');
    expect(findingsSource).not.toContain('require("./db")');
    expect(findingsSource).not.toContain('require("../db")');
  });

  it("creates the M11 schema on the first db.js load and keeps an inserted row on the second", () => {
    const filePath = tempDatabasePath("keep");
    const first = loadDatabase(filePath, false);
    expect(first.status, first.stderr).toBe(0);
    const created = resultLine(first.stdout);
    expect(path.resolve(created.dbPath)).toBe(path.resolve(filePath));
    expect(created.names).toEqual([
      { type: "index", name: "idx_shipment_finding_events_finding" },
      { type: "index", name: "idx_shipment_findings_one_open" },
      { type: "table", name: "shipment_finding_events" },
      { type: "table", name: "shipment_findings" },
    ]);
    expect(created.categories).toBeGreaterThan(0);

    const writer = new Database(assertTempChoice(filePath));
    const now = "2026-12-15T11:00:00.000Z";
    writer.prepare(`
      INSERT INTO shipment_findings(
        id, fulfillment_id, category, code, fingerprint, status, created_at, updated_at
      ) VALUES ('sf-keep', 'ful-keep', 'carrier', 'held', 'ful-keep:carrier:held', 'OPEN', ?, ?)
    `).run(now, now);
    writer.prepare(`
      INSERT INTO shipment_finding_events(
        id, finding_id, actor_id, at, action, previous_status, next_status, result, metadata_json
      ) VALUES ('sfe-keep', 'sf-keep', 'actor-order', ?, 'CREATE', NULL, 'OPEN', 'CREATED', NULL)
    `).run(now);
    writer.close();

    const second = loadDatabase(filePath, false);
    expect(second.status, second.stderr).toBe(0);
    const reader = openTemp(filePath);
    const row = reader.prepare("SELECT id, fingerprint, status FROM shipment_findings").get();
    const event = reader.prepare("SELECT action, result, actor_id FROM shipment_finding_events").get();
    expect(row).toEqual({ id: "sf-keep", fingerprint: "ful-keep:carrier:held", status: "OPEN" });
    expect(event).toEqual({ action: "CREATE", result: "CREATED", actor_id: "actor-order" });
    expect(schemaNames(reader)).toHaveLength(4);
    reader.close();
  });

  it("fails startup and leaves no partial M11 schema when the migration statement fails", () => {
    const filePath = tempDatabasePath("rollback");
    const failed = loadDatabase(filePath, true);
    expect(failed.status).not.toBe(0);
    expect(`${failed.stderr}\n${failed.stdout}`).toMatch(/rolled back|MIGRATION_ROLLED_BACK/);
    const reader = openTemp(filePath);
    expect(schemaNames(reader)).toEqual([]);
    expect(reader.prepare("SELECT COUNT(*) AS n FROM categories").get().n).toBe(0);
    expect(reader.prepare("SELECT COUNT(*) AS n FROM products").get().n).toBe(0);
    reader.close();
  });

  it("keeps the configured database path on the temporary file and leaves live files untouched", () => {
    const render = fs.readFileSync(path.join(root, "render.yaml"), "utf8");
    const sales = [...render.matchAll(/key: BUZZARD_SALES_ENABLED\n\s+value: "([^"]+)"/g)].map((match) => match[1]);
    expect(sales).toEqual(["0", "0"]);
    expect(process.env.BUZZARD_SALES_ENABLED).not.toBe("1");
    for (const filePath of livePaths) {
      expect(fileStamp(filePath)).toBe(liveAtStart[filePath]);
    }
    expect(fileSha256(auditLogPath)).toBe(hashesAtStart.audit);
    expect(fileSha256(securityLogPath)).toBe(hashesAtStart.security);
  });
});
