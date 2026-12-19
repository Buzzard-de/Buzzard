import { createRequire } from "node:module";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const Database = require("better-sqlite3");
const { createOrchestrator } = require("../lib/pusat/orchestrator.js");
const { createDurableTaskQueue } = require("../lib/pusat/durableTaskQueue.js");
const { dispatch } = require("../lib/buzzardNative/core/specialistDispatch.js");
const { buyStock } = require("../lib/buzzardNative/core/specialists/stockEngine.js");
const esat = require("../lib/security/esatBey.js");

const dirs = [];

function tempDir(prefix) {
  const dir = mkdtempSync(path.join(os.tmpdir(), prefix));
  dirs.push(dir);
  return dir;
}

afterEach(() => {
  esat.resetEsat();
  while (dirs.length) {
    rmSync(dirs.pop(), { recursive: true, force: true });
  }
});

describe("Pusat idempotency", () => {
  it("returns the previous successful result for the same key and payload", () => {
    const orch = createOrchestrator({ dbPath: path.join(tempDir("pusat-idem-ok-"), "orch.sqlite") });
    const first = orch.handleRequest({ text: "durum", requester: "suleyman_bey", idempotencyKey: "same-ok" });
    const second = orch.handleRequest({ text: "durum", requester: "suleyman_bey", idempotencyKey: "same-ok" });
    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);
    expect(second.duplicate).toBe(true);
    expect(second.specialists).toHaveLength(first.specialists.length);
    expect(second.specialists[0].taskId).toBe(first.specialists[0].taskId);
    expect(orch.queue.list()).toHaveLength(1);
    orch.close();
  });

  it("returns the previous failed result without creating a new task", () => {
    const orch = createOrchestrator({ dbPath: path.join(tempDir("pusat-idem-fail-"), "orch.sqlite") });
    const queued = orch.schedule({
      title: "bad-kind",
      assigneeId: "stock_ai",
      ownerId: "pusat",
      kind: "STOCK_BUY",
      idempotencyKey: "same-fail",
      idempotencyFingerprint: "fail-payload",
    });
    const ran = orch.tick({ limit: 1 });
    expect(ran.executed[0].status).toBe("FAILED");
    const again = orch.schedule({
      title: "bad-kind",
      assigneeId: "stock_ai",
      ownerId: "pusat",
      kind: "STOCK_BUY",
      idempotencyKey: "same-fail",
      idempotencyFingerprint: "fail-payload",
    });
    expect(again.duplicate).toBe(true);
    expect(again.task.id).toBe(queued.task.id);
    expect(orch.queue.list()).toHaveLength(1);
    expect(orch.queue.get(queued.task.id).state).not.toBe("COMPLETED");
    orch.close();
  });

  it("rejects the same key when the payload differs", () => {
    const orch = createOrchestrator({ dbPath: path.join(tempDir("pusat-idem-conflict-"), "orch.sqlite") });
    const first = orch.handleRequest({ text: "durum", requester: "suleyman_bey", idempotencyKey: "conflict" });
    const second = orch.handleRequest({ text: "fiyat", requester: "suleyman_bey", idempotencyKey: "conflict" });
    expect(first.ok).toBe(true);
    expect(second.ok).toBe(false);
    expect(second.code).toBe("IDEMPOTENCY_CONFLICT");
    expect(orch.queue.list()).toHaveLength(1);
    orch.close();
  });

  it("blocks a second operation while the first task is in progress", () => {
    const queue = createDurableTaskQueue({ dbPath: path.join(tempDir("pusat-idem-progress-"), "orch.sqlite") });
    const first = queue.enqueue({
      title: "running",
      assigneeId: "pusat",
      ownerId: "pusat",
      kind: "THINK",
      idempotencyKey: "progress",
      idempotencyFingerprint: "progress-payload",
    });
    const leased = queue.lease({ workerId: "worker-1" });
    expect(leased.task.id).toBe(first.task.id);
    const second = queue.enqueue({
      title: "running",
      assigneeId: "pusat",
      ownerId: "pusat",
      kind: "THINK",
      idempotencyKey: "progress",
      idempotencyFingerprint: "progress-payload",
    });
    expect(second.ok).toBe(false);
    expect(second.code).toBe("IN_PROGRESS");
    expect(queue.list()).toHaveLength(1);
    queue.close();
  });
});

describe("STOCK_BUY block", () => {
  it("blocks library purchase even when humanApproved is true", () => {
    const direct = buyStock();
    const approved = dispatch({
      agentId: "stock_ai",
      kind: "STOCK_BUY",
      input: { humanApproved: true, orderId: "order-1" },
    });
    const plain = dispatch({ agentId: "stock_ai", kind: "STOCK_BUY", input: {} });
    expect(direct.code).toBe("BLOCKED");
    expect(direct.purchased).toBe(false);
    expect(approved.ok).toBe(false);
    expect(approved.code).toBe("BLOCKED");
    expect(approved.result.purchased).toBe(false);
    expect(plain.code).toBe("BLOCKED");
    expect(plain.result.purchased).toBe(false);
  });
});

describe("Esat event isolation", () => {
  it("writes events to the isolated store and leaves the main catalog database unchanged", () => {
    const dir = tempDir("esat-iso-");
    const esatDb = path.join(dir, "esat-events.sqlite");
    const mainDb = path.resolve("server/data/buzzard.db");
    process.env.ESAT_EVENT_DB_PATH = esatDb;
    const before = new Database(mainDb, { readonly: true, fileMustExist: true });
    const beforeTables = before.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'esat_security_events'").get();
    const beforeProducts = before.prepare("SELECT COUNT(*) AS n FROM products").get().n;
    before.close();

    esat.inspect({ type: "WATCH", details: { note: "isolation" }, actor: "esat_bey" });

    const isolated = new Database(esatDb, { readonly: true, fileMustExist: true });
    const stored = isolated.prepare("SELECT COUNT(*) AS n FROM esat_security_events").get().n;
    isolated.close();
    const after = new Database(mainDb, { readonly: true, fileMustExist: true });
    const afterTables = after.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'esat_security_events'").get();
    const afterProducts = after.prepare("SELECT COUNT(*) AS n FROM products").get().n;
    after.close();

    expect(stored).toBe(1);
    expect(afterTables).toEqual(beforeTables);
    expect(afterProducts).toBe(beforeProducts);
  });

  it("blocks writes when the Esat path points at the main database", () => {
    process.env.ESAT_EVENT_DB_PATH = path.resolve("server/data/buzzard.db");
    const mainDb = path.resolve("server/data/buzzard.db");
    const before = new Database(mainDb, { readonly: true, fileMustExist: true });
    const beforeTables = before.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'esat_security_events'").get();
    before.close();
    esat.inspect({ type: "WATCH", details: { note: "blocked-path" }, actor: "esat_bey" });
    const after = new Database(mainDb, { readonly: true, fileMustExist: true });
    const afterTables = after.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'esat_security_events'").get();
    after.close();
    expect(afterTables).toEqual(beforeTables);
  });
});
