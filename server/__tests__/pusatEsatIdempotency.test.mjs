import { createRequire } from "node:module";
import { chmodSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const Database = require("better-sqlite3");
const esat = require("../lib/security/esatBey.js");
const { createIdempotencyService } = require("../lib/pusat/idempotencyService.js");
const { dispatch } = require("../lib/buzzardNative/core/specialistDispatch.js");

const dirs = [];
const previous = {
  esat: process.env.ESAT_EVENT_DB_PATH,
  buzzard: process.env.BUZZARD_DB_PATH,
};

function tempDir(prefix) {
  const dir = mkdtempSync(path.join(os.tmpdir(), prefix));
  dirs.push(dir);
  return dir;
}

function tableNames(dbPath) {
  const db = new Database(dbPath, { readonly: true, fileMustExist: true });
  const names = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name").all().map((row) => row.name);
  db.close();
  return names;
}

afterEach(() => {
  esat.resetEsat();
  if (previous.esat === undefined) delete process.env.ESAT_EVENT_DB_PATH;
  else process.env.ESAT_EVENT_DB_PATH = previous.esat;
  if (previous.buzzard === undefined) delete process.env.BUZZARD_DB_PATH;
  else process.env.BUZZARD_DB_PATH = previous.buzzard;
  while (dirs.length) {
    const dir = dirs.pop();
    try {
      chmodSync(dir, 0o700);
    } catch {
      /* the directory may already be gone */
    }
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("Esat isolated event persistence", () => {
  it("persists a successful isolated write and reports it as stored", () => {
    const dir = tempDir("esat-ok-");
    const esatDb = path.join(dir, "esat-events.sqlite");
    process.env.ESAT_EVENT_DB_PATH = esatDb;
    const verdict = esat.inspect({ type: "WATCH", details: { note: "ok" }, actor: "esat_bey" });
    expect(verdict.persisted).toBe(true);
    expect(verdict.eventId).toMatch(/^esat_/);
    expect(verdict.code).not.toBe("ESAT_EVENT_PERSIST_FAILED");
    const stored = new Database(esatDb, { readonly: true, fileMustExist: true });
    const count = stored.prepare("SELECT COUNT(*) AS n FROM esat_security_events").get().n;
    stored.close();
    expect(count).toBe(1);
    expect(esat.recent(1)[0].id).toBe(verdict.eventId);
    expect(esat.recent(1)[0].persisted).toBe(true);
  });

  it("returns ESAT_EVENT_PERSIST_FAILED when the isolated write cannot complete", () => {
    const dir = tempDir("esat-fail-");
    const blocker = path.join(dir, "not-a-directory");
    writeFileSync(blocker, "block");
    process.env.ESAT_EVENT_DB_PATH = path.join(blocker, "esat-events.sqlite");
    const verdict = esat.inspect({ type: "WATCH", details: { note: "fail" }, actor: "esat_bey" });
    expect(verdict.ok).toBe(false);
    expect(verdict.allowed).toBe(false);
    expect(verdict.hold).toBe(true);
    expect(verdict.persisted).toBe(false);
    expect(verdict.code).toBe("ESAT_EVENT_PERSIST_FAILED");
    expect(esat.recent(5)).toHaveLength(0);
    const classified = dispatch({
      agentId: "esat_bey",
      kind: "INCIDENT_CLASSIFY",
      input: { type: "WATCH", note: "fail-dispatch" },
    });
    expect(classified.ok).toBe(false);
    expect(classified.code).toBe("ESAT_EVENT_PERSIST_FAILED");
  });

  it("blocks a symbolic link that resolves to the main Buzzard database", () => {
    const dir = tempDir("esat-link-");
    const mainDb = path.resolve("server/data/buzzard.db");
    const linkPath = path.join(dir, "esat-events.sqlite");
    symlinkSync(mainDb, linkPath);
    process.env.ESAT_EVENT_DB_PATH = linkPath;
    const before = tableNames(mainDb);
    const verdict = esat.inspect({ type: "WATCH", details: { note: "symlink" }, actor: "esat_bey" });
    expect(verdict.ok).toBe(false);
    expect(verdict.persisted).toBe(false);
    expect(verdict.code).toBe("BLOCKED");
    expect(tableNames(mainDb)).toEqual(before);
    expect(tableNames(mainDb)).not.toContain("esat_security_events");
  });

  it("blocks writes to BUZZARD_DB_PATH, buzzard.db, buzzard_guardian files, and /var/data", () => {
    const dir = tempDir("esat-main-");
    const customMain = path.join(dir, "catalog-main.sqlite");
    const seed = new Database(customMain);
    seed.exec("CREATE TABLE products (id TEXT PRIMARY KEY)");
    seed.close();
    process.env.BUZZARD_DB_PATH = customMain;
    process.env.ESAT_EVENT_DB_PATH = customMain;
    const customVerdict = esat.inspect({ type: "WATCH", details: { note: "custom-main" }, actor: "esat_bey" });
    expect(customVerdict.code).toBe("BLOCKED");
    expect(customVerdict.persisted).toBe(false);
    expect(tableNames(customMain)).toEqual(["products"]);

    process.env.ESAT_EVENT_DB_PATH = path.resolve("server/data/buzzard.db");
    const named = esat.inspect({ type: "WATCH", details: { note: "buzzard-db" }, actor: "esat_bey" });
    expect(named.code).toBe("BLOCKED");
    expect(tableNames(path.resolve("server/data/buzzard.db"))).not.toContain("esat_security_events");

    process.env.ESAT_EVENT_DB_PATH = path.join(dir, "buzzard_guardian.sqlite");
    const guardian = esat.inspect({ type: "WATCH", details: { note: "guardian" }, actor: "esat_bey" });
    expect(guardian.code).toBe("BLOCKED");

    mkdirSync(path.join(dir, "unused"), { recursive: true });
    process.env.ESAT_EVENT_DB_PATH = "/var/data/esat-events.sqlite";
    const hosted = esat.inspect({ type: "WATCH", details: { note: "var-data" }, actor: "esat_bey" });
    expect(hosted.code).toBe("BLOCKED");
    expect(hosted.persisted).toBe(false);
  });
});

describe("Pusat idempotency service", () => {
  it("returns the previous result for the same key and payload", async () => {
    const service = createIdempotencyService(new Database(":memory:"));
    let runs = 0;
    const first = await service.execute({
      operation: "PUSAT_DISPATCH",
      idempotencyKey: "same-payload",
      payload: { action: "PING", z: 1, a: 2 },
      execute: async () => {
        runs += 1;
        return { ok: true, n: runs };
      },
    });
    const second = await service.execute({
      operation: "PUSAT_DISPATCH",
      idempotencyKey: "same-payload",
      payload: { a: 2, action: "PING", z: 1 },
      execute: async () => {
        runs += 1;
        return { ok: true, n: runs, orderStarted: true };
      },
    });
    expect(first.replayed).toBe(false);
    expect(second.replayed).toBe(true);
    expect(second.result).toEqual({ ok: true, n: 1 });
    expect(runs).toBe(1);
  });

  it("returns IDEMPOTENCY_CONFLICT for the same key and a different payload", async () => {
    const service = createIdempotencyService(new Database(":memory:"));
    await service.execute({
      operation: "PUSAT_DISPATCH",
      idempotencyKey: "conflict-key",
      payload: { action: "PING" },
      execute: async () => ({ ok: true }),
    });
    await expect(
      service.execute({
        operation: "PUSAT_DISPATCH",
        idempotencyKey: "conflict-key",
        payload: { action: "GET_PRODUCT" },
        execute: async () => ({ ok: true, purchased: true }),
      })
    ).rejects.toMatchObject({ code: "IDEMPOTENCY_CONFLICT", statusCode: 409 });
  });

  it("returns IN_PROGRESS and does not start a second operation", async () => {
    const db = new Database(":memory:");
    const service = createIdempotencyService(db);
    const crypto = require("crypto");
    const requestHash = crypto
      .createHash("sha256")
      .update(JSON.stringify({ action: "PING" }), "utf8")
      .digest("hex");
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO pusat_idempotency (
        id, operation, idempotency_key, request_hash, status,
        result_json, error_json, correlation_id, actor_id,
        created_at, started_at, completed_at, expires_at, attempt_count
      ) VALUES (?, ?, ?, ?, ?, NULL, NULL, NULL, NULL, ?, ?, NULL, ?, 1)`
    ).run(
      "row-progress",
      "PUSAT_DISPATCH",
      "progress-key",
      requestHash,
      "IN_PROGRESS",
      now,
      now,
      new Date(Date.now() + 60_000).toISOString()
    );
    let runs = 0;
    await expect(
      service.execute({
        operation: "PUSAT_DISPATCH",
        idempotencyKey: "progress-key",
        payload: { action: "PING" },
        execute: async () => {
          runs += 1;
          return { ok: true };
        },
      })
    ).rejects.toMatchObject({ statusCode: 409 });
    expect(runs).toBe(0);
    const row = service.get({ operation: "PUSAT_DISPATCH", idempotencyKey: "progress-key" });
    expect(row.status).toBe("IN_PROGRESS");
  });

  it("creates pusat_idempotency without changing core_ai_tasks", () => {
    const db = new Database(":memory:");
    db.exec(`
      CREATE TABLE core_ai_tasks(
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        status TEXT DEFAULT 'PENDING'
      );
    `);
    createIdempotencyService(db);
    const columns = db.prepare("PRAGMA table_info(core_ai_tasks)").all().map((column) => column.name);
    expect(columns).toEqual(["id", "title", "status"]);
    expect(db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='pusat_idempotency'").get().name).toBe(
      "pusat_idempotency"
    );
  });
});
