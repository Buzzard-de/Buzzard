import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const Database = require("better-sqlite3");
const { createOrchestrator } = require("../lib/pusat/orchestrator.js");
const { createMemoryStore } = require("../lib/pusat/memory.js");
const { createMeetingService } = require("../lib/pusat/meetings.js");
const { createCategoryExperts } = require("../lib/pusat/categoryExperts.js");
const { createCouncilMemory } = require("../lib/pusat/council.js");
const { buyStock } = require("../lib/buzzardNative/core/specialists/stockEngine.js");
const { dispatch } = require("../lib/buzzardNative/core/specialistDispatch.js");
const { issueLocalDryRunSession } = require("../lib/pusat/sessionApproval.js");
const { resetSessionStore, closeSessionStore } = require("../lib/pusat/sessionStore.js");
const esat = require("../lib/security/esatBey.js");
const MAIN_DB = path.resolve("server/data/buzzard.db");

process.env.BUZZARD_SALES_ENABLED = "0";
process.env.STOCK_BUY = "BLOCKED";

const dirs = [];
const previousEsat = process.env.ESAT_EVENT_DB_PATH;

function tempDir(prefix) {
  const dir = mkdtempSync(path.join(os.tmpdir(), prefix));
  dirs.push(dir);
  return dir;
}

function openOrch(prefix) {
  return createOrchestrator({ dbPath: path.join(tempDir(prefix), "orch.sqlite") });
}

function prepareSessionStore(prefix = "d-g08-") {
  const dir = tempDir(prefix);
  process.env.BUZZARD_G08_SESSION_STORE = path.join(dir, "g08-sessions.sqlite");
  resetSessionStore(process.env.BUZZARD_G08_SESSION_STORE);
  return dir;
}

function issueHumanSession(userId = "ops.lead.1", role = "human") {
  prepareSessionStore();
  const issued = issueLocalDryRunSession({ userId, role });
  expect(issued.ok).toBe(true);
  expect(issued.live).toBe(false);
  return { sessionId: issued.sessionId };
}

function humanDecision({ approved, actorId = "human", userId = "ops.lead.1", role } = {}) {
  return {
    approved,
    actorId,
    session: issueHumanSession(userId, role || (actorId === "operator" ? "operator" : "human")),
  };
}

function mainDbSnapshot() {
  if (!existsSync(MAIN_DB)) {
    return { missing: true, path: MAIN_DB };
  }
  const stat = statSync(MAIN_DB);
  return {
    missing: false,
    size: stat.size,
    mtimeMs: stat.mtimeMs,
    hash: createHash("sha256").update(readFileSync(MAIN_DB)).digest("hex"),
  };
}

afterEach(() => {
  esat.resetEsat();
  closeSessionStore();
  if (previousEsat === undefined) delete process.env.ESAT_EVENT_DB_PATH;
  else process.env.ESAT_EVENT_DB_PATH = previousEsat;
  while (dirs.length) rmSync(dirs.pop(), { recursive: true, force: true });
});

describe("Pusat group D orchestrator integration", () => {
  it("does not run the same task key twice", () => {
    const orch = openOrch("d-idem-");
    const first = orch.handleRequest({ text: "durum", requester: "suleyman_bey", idempotencyKey: "same-task" });
    const second = orch.handleRequest({ text: "durum", requester: "suleyman_bey", idempotencyKey: "same-task" });
    expect(first.ok).toBe(true);
    expect(second.duplicate).toBe(true);
    expect(second.specialists[0].taskId).toBe(first.specialists[0].taskId);
    expect(orch.queue.list()).toHaveLength(1);
    orch.close();
  });

  it("returns IDEMPOTENCY_CONFLICT for the same key and a different payload", () => {
    const orch = openOrch("d-conflict-");
    const first = orch.handleRequest({ text: "durum", requester: "suleyman_bey", idempotencyKey: "conflict-task" });
    const second = orch.handleRequest({ text: "fiyat", requester: "suleyman_bey", idempotencyKey: "conflict-task" });
    expect(first.ok).toBe(true);
    expect(second.ok).toBe(false);
    expect(second.code).toBe("IDEMPOTENCY_CONFLICT");
    expect(orch.queue.list()).toHaveLength(1);
    orch.close();
  });

  it("does not restart a task that is still in progress", () => {
    const orch = openOrch("d-progress-");
    const first = orch.schedule({
      title: "running",
      assigneeId: "pusat",
      ownerId: "pusat",
      kind: "THINK",
      idempotencyKey: "progress-task",
    });
    const second = orch.schedule({
      title: "running",
      assigneeId: "pusat",
      ownerId: "pusat",
      kind: "THINK",
      idempotencyKey: "progress-task",
    });
    expect(first.ok).toBe(true);
    expect(second.ok).toBe(false);
    expect(second.code).toBe("IDEMPOTENCY_IN_PROGRESS");
    expect(orch.queue.list()).toHaveLength(1);
    expect(orch.queue.get(first.task.id).state).not.toBe("COMPLETED");
    orch.close();
  });

  it("writes the task result into memory under the task id", () => {
    const orch = openOrch("d-memory-");
    const queued = orch.schedule({ title: "think", assigneeId: "pusat", ownerId: "pusat", kind: "THINK" });
    const ran = orch.tick({ limit: 1 });
    expect(ran.executed[0].status).toBe("COMPLETED");
    const stored = orch.memory.readTask(queued.task.id, "pusat");
    expect(stored.ok).toBe(true);
    expect(stored.records.length).toBeGreaterThan(0);
    expect(stored.records.at(-1).value.taskId).toBe(queued.task.id);
    expect(stored.records.at(-1).value.status).toBe("COMPLETED");
    orch.close();
  });

  it("lets a later authorized call read the previous memory record", () => {
    const orch = openOrch("d-memory-read-");
    const queued = orch.schedule({ title: "think", assigneeId: "pusat", ownerId: "pusat", kind: "THINK" });
    orch.tick({ limit: 1 });
    const later = orch.memory.readTask(queued.task.id, "pusat");
    expect(later.ok).toBe(true);
    expect(later.records[0].value.taskId).toBe(queued.task.id);
    orch.close();
  });

  it("keeps personal memory isolated", () => {
    const orch = openOrch("d-memory-iso-");
    orch.memory.putPersonal("textile_ai", { key: "note", value: "denim" });
    expect(orch.memory.getPersonal("textile_ai", "electronics_ai").code).toBe("PERSONAL_MEMORY_DENIED");
    expect(orch.memory.getPersonal("textile_ai", "textile_ai").ok).toBe(true);
    expect(orch.memory.readTask("missing", "electronics_ai").code).toBe("PERSONAL_MEMORY_DENIED");
    orch.close();
  });

  it("keeps an approval-required task waiting", () => {
    const orch = openOrch("d-wait-");
    const queued = orch.schedule({
      title: "hold",
      assigneeId: "pricing_ai",
      ownerId: "pusat",
      kind: "PRICE_CALCULATE",
      needsApproval: true,
      risk: "HIGH",
    });
    const ran = orch.tick({ limit: 1 });
    expect(queued.task.state).toBe("BLOCKED_APPROVAL");
    expect(queued.approval.status).toBe("WAITING_APPROVAL");
    expect(ran.executed).toHaveLength(0);
    expect(orch.queue.get(queued.task.id).state).toBe("BLOCKED_APPROVAL");
    expect(orch.queue.complete(queued.task.id).code).toBe("BLOCKED_APPROVAL");
    expect(orch.approvals.dbPath).not.toBe(path.resolve("server/data/buzzard.db"));
    orch.close();
  });

  it("rejects an unauthorized AI approval", () => {
    const orch = openOrch("d-ai-");
    const queued = orch.schedule({
      title: "hold",
      assigneeId: "pricing_ai",
      ownerId: "pusat",
      kind: "PRICE_CALCULATE",
      needsApproval: true,
    });
    const denied = orch.approvals.decide({ id: queued.approval.id, approved: true, actorId: "pricing_ai" });
    expect(denied.ok).toBe(false);
    expect(denied.code).toBe("AI_SELF_APPROVAL_DENIED");
    expect(orch.queue.get(queued.task.id).state).toBe("BLOCKED_APPROVAL");
    orch.close();
  });

  it("does not run a high-risk task without human approval", () => {
    const orch = openOrch("d-high-");
    const queued = orch.schedule({
      title: "pay",
      assigneeId: "pricing_ai",
      ownerId: "pusat",
      kind: "PRICE_CALCULATE",
      needsApproval: true,
      risk: "HIGH",
    });
    orch.tick({ limit: 1 });
    expect(orch.queue.get(queued.task.id).state).toBe("BLOCKED_APPROVAL");
    expect(orch.queue.get(queued.task.id).payload.humanApproved).not.toBe(true);
    expect(orch.approvals.pending()).toHaveLength(1);
    orch.close();
  });

  it("stops the task when approval is rejected", () => {
    const orch = openOrch("d-reject-");
    const queued = orch.schedule({
      title: "hold",
      assigneeId: "pricing_ai",
      ownerId: "pusat",
      kind: "PRICE_CALCULATE",
      needsApproval: true,
    });
    const rejected = orch.approvals.decide({ id: queued.approval.id, ...humanDecision({ approved: false }) });
    expect(rejected.ok).toBe(true);
    expect(orch.queue.get(queued.task.id).state).toBe("REJECTED");
    const ran = orch.tick({ limit: 1 });
    expect(ran.executed).toHaveLength(0);
    expect(orch.queue.get(queued.task.id).state).toBe("REJECTED");
    orch.close();
  });

  it("keeps Esat event persistence failures explicit", () => {
    const dir = tempDir("d-esat-");
    const blocker = path.join(dir, "not-a-directory");
    writeFileSync(blocker, "block");
    process.env.ESAT_EVENT_DB_PATH = path.join(blocker, "esat-events.sqlite");
    const verdict = esat.inspect({ type: "WATCH", details: { note: "d-group" }, actor: "esat_bey" });
    expect(verdict.ok).toBe(false);
    expect(verdict.persisted).toBe(false);
    expect(verdict.code).toBe("ESAT_EVENT_PERSIST_FAILED");
    expect(esat.recent(5)).toHaveLength(0);
  });

  it("keeps STOCK_BUY blocked even after a human approval attempt", () => {
    const orch = openOrch("d-stock-");
    const queued = orch.schedule({
      title: "buy",
      assigneeId: "stock_ai",
      ownerId: "pusat",
      kind: "STOCK_BUY",
      needsApproval: true,
      input: { humanApproved: true },
    });
    const nameOnly = orch.approvals.decide({ id: queued.approval.id, approved: true, actorId: "human", humanActorId: "ops.lead.1" });
    expect(nameOnly.ok).toBe(false);
    const approved = orch.approvals.decide({ id: queued.approval.id, ...humanDecision({ approved: true }) });
    expect(approved.ok).toBe(true);
    const ran = orch.tick({ limit: 1 });
    expect(buyStock().code).toBe("BLOCKED");
    expect(dispatch({ agentId: "stock_ai", kind: "STOCK_BUY", input: { humanApproved: true } }).code).toBe("BLOCKED");
    expect(ran.executed[0].status).not.toBe("COMPLETED");
    expect(orch.queue.get(queued.task.id).state).not.toBe("COMPLETED");
    orch.close();
  });
});

describe("Pusat group D durable memory and restart safety", () => {
  it("writes a task into durable memory", () => {
    const before = mainDbSnapshot();
    const orch = openOrch("d-durable-write-");
    const queued = orch.schedule({ title: "think", assigneeId: "pusat", ownerId: "pusat", kind: "THINK" });
    orch.tick({ limit: 1 });
    expect(orch.status().memoryDurable).toBe(true);
    expect(orch.status().memoryDbPath).toContain(".memory.sqlite");
    expect(orch.status().memoryDbPath).not.toBe(MAIN_DB);
    const stored = orch.memory.readTask(queued.task.id, "pusat");
    expect(stored.ok).toBe(true);
    expect(stored.records).toHaveLength(1);
    expect(stored.records[0].userId).toBe("pusat");
    expect(stored.records[0].taskId).toBe(queued.task.id);
    expect(stored.records[0].value.status).toBe("COMPLETED");
    orch.close();
    expect(mainDbSnapshot()).toEqual(before);
  });

  it("reads memory after the SQLite connection is closed and reopened", () => {
    const dir = tempDir("d-memory-reopen-");
    const dbPath = path.join(dir, "memory.sqlite");
    const first = createMemoryStore({ dbPath });
    first.putPersonal("pusat", { key: "task-reopen", taskId: "task-reopen", value: { taskId: "task-reopen", status: "COMPLETED" } });
    first.close();
    const second = createMemoryStore({ dbPath });
    const stored = second.getPersonal("pusat", "pusat");
    expect(stored.ok).toBe(true);
    expect(stored.records).toHaveLength(1);
    expect(stored.records[0].value.status).toBe("COMPLETED");
    second.close();
  });

  it("lets a recreated orchestrator read the previous memory record", () => {
    const dir = tempDir("d-orch-recreate-");
    const dbPath = path.join(dir, "orch.sqlite");
    const first = createOrchestrator({ dbPath });
    const queued = first.schedule({ title: "think", assigneeId: "pusat", ownerId: "pusat", kind: "THINK" });
    first.tick({ limit: 1 });
    const taskId = queued.task.id;
    first.close();
    const second = createOrchestrator({ dbPath });
    const stored = second.memory.readTask(taskId, "pusat");
    expect(stored.ok).toBe(true);
    expect(stored.records[0].value.taskId).toBe(taskId);
    expect(stored.records[0].value.status).toBe("COMPLETED");
    expect(second.queue.get(taskId).state).toBe("COMPLETED");
    second.close();
  });

  it("keeps memory after the application process restarts", () => {
    const dir = tempDir("d-process-restart-");
    const dbPath = path.join(dir, "orch.sqlite");
    const writer = spawnSync(process.execPath, ["-e", `
      const { createOrchestrator } = require(${JSON.stringify(path.resolve("server/lib/pusat/orchestrator.js"))});
      const orch = createOrchestrator({ dbPath: ${JSON.stringify(dbPath)} });
      const queued = orch.schedule({ title: "think", assigneeId: "pusat", ownerId: "pusat", kind: "THINK" });
      orch.tick({ limit: 1 });
      process.stdout.write(queued.task.id);
      orch.close();
    `], { cwd: path.resolve("."), encoding: "utf8" });
    expect(writer.status).toBe(0);
    const taskId = String(writer.stdout || "").trim();
    expect(taskId).toMatch(/^dorch_/);
    const reader = spawnSync(process.execPath, ["-e", `
      const { createOrchestrator } = require(${JSON.stringify(path.resolve("server/lib/pusat/orchestrator.js"))});
      const orch = createOrchestrator({ dbPath: ${JSON.stringify(dbPath)} });
      const stored = orch.memory.readTask(${JSON.stringify(taskId)}, "pusat");
      process.stdout.write(JSON.stringify({ state: orch.queue.get(${JSON.stringify(taskId)}).state, stored }));
      orch.close();
    `], { cwd: path.resolve("."), encoding: "utf8" });
    expect(reader.status).toBe(0);
    const body = JSON.parse(reader.stdout);
    expect(body.state).toBe("COMPLETED");
    expect(body.stored.ok).toBe(true);
    expect(body.stored.records[0].value.taskId).toBe(taskId);
    expect(body.stored.records[0].value.status).toBe("COMPLETED");
  });

  it("denies another user's personal memory", () => {
    const orch = openOrch("d-user-iso-");
    orch.memory.putPersonal("textile_ai", { key: "secret-note", taskId: "task-a", value: { note: "denim" } });
    orch.memory.putPersonal("electronics_ai", { key: "secret-note", taskId: "task-b", value: { note: "chip" } });
    expect(orch.memory.getPersonal("textile_ai", "electronics_ai").code).toBe("PERSONAL_MEMORY_DENIED");
    expect(orch.memory.getPersonal("electronics_ai", "textile_ai").code).toBe("PERSONAL_MEMORY_DENIED");
    expect(orch.memory.getPersonal("textile_ai", "textile_ai").records[0].value.note).toBe("denim");
    expect(orch.memory.getPersonal("electronics_ai", "electronics_ai").records[0].value.note).toBe("chip");
    orch.close();
  });

  it("masks sensitive memory fields", () => {
    const orch = openOrch("d-mask-");
    const written = orch.memory.putPersonal("pusat", {
      key: "cred",
      taskId: "task-mask",
      value: { token: "abc", password: "pw", note: "visible" },
    });
    expect(written.value.token).toBe("[redacted]");
    expect(written.value.password).toBe("[redacted]");
    expect(written.value.note).toBe("visible");
    const stored = orch.memory.getPersonal("pusat", "pusat");
    expect(stored.records.find((row) => row.key === "cred").value.token).toBe("[redacted]");
    orch.close();
  });

  it("fails closed when a memory write cannot be stored", () => {
    const dir = tempDir("d-memory-fail-");
    const dbPath = path.join(dir, "orch.sqlite");
    expect(() => createOrchestrator({ dbPath, memoryDbPath: MAIN_DB })).toThrow(/MEMORY_DB_BLOCKED/);
    const orch = createOrchestrator({ dbPath });
    orch.memory.store.close();
    const queued = orch.schedule({ title: "think", assigneeId: "pusat", ownerId: "pusat", kind: "THINK" });
    expect(queued.ok).toBe(false);
    expect(queued.code).toBe("MEMORY_WRITE_FAILED");
    expect(orch.queue.get(queued.task.id).state).not.toBe("COMPLETED");
    orch.close();
  });

  it("keeps idempotency keys across restart and conflicts on a different payload", () => {
    const dir = tempDir("d-idem-restart-");
    const dbPath = path.join(dir, "orch.sqlite");
    const first = createOrchestrator({ dbPath });
    const created = first.schedule({
      title: "think",
      assigneeId: "pusat",
      ownerId: "pusat",
      kind: "THINK",
      idempotencyKey: "persist-key",
    });
    first.tick({ limit: 1 });
    expect(first.queue.get(created.task.id).state).toBe("COMPLETED");
    first.close();
    const second = createOrchestrator({ dbPath });
    const replay = second.schedule({
      title: "think",
      assigneeId: "pusat",
      ownerId: "pusat",
      kind: "THINK",
      idempotencyKey: "persist-key",
    });
    const conflict = second.schedule({
      title: "other",
      assigneeId: "pusat",
      ownerId: "pusat",
      kind: "THINK",
      input: { changed: true },
      idempotencyKey: "persist-key",
    });
    expect(replay.replayed || replay.duplicate).toBe(true);
    expect(conflict.ok).toBe(false);
    expect(conflict.code).toBe("IDEMPOTENCY_CONFLICT");
    expect(second.queue.list()).toHaveLength(1);
    second.close();
  });

  it("does not run an approval-waiting task after restart", () => {
    const dir = tempDir("d-wait-restart-");
    const dbPath = path.join(dir, "orch.sqlite");
    const first = createOrchestrator({ dbPath });
    const queued = first.schedule({
      title: "hold",
      assigneeId: "pricing_ai",
      ownerId: "pusat",
      kind: "PRICE_CALCULATE",
      needsApproval: true,
      risk: "HIGH",
    });
    first.close();
    const second = createOrchestrator({ dbPath });
    const ran = second.tick({ limit: 1 });
    expect(ran.executed).toHaveLength(0);
    expect(second.queue.get(queued.task.id).state).toBe("BLOCKED_APPROVAL");
    expect(second.approvals.pending()).toHaveLength(1);
    second.close();
  });

  it("does not rerun a rejected task after restart", () => {
    const dir = tempDir("d-reject-restart-");
    const dbPath = path.join(dir, "orch.sqlite");
    const first = createOrchestrator({ dbPath });
    const queued = first.schedule({
      title: "hold",
      assigneeId: "pricing_ai",
      ownerId: "pusat",
      kind: "PRICE_CALCULATE",
      needsApproval: true,
    });
    first.approvals.decide({ id: queued.approval.id, ...humanDecision({ approved: false }) });
    first.close();
    const second = createOrchestrator({ dbPath });
    const ran = second.tick({ limit: 2 });
    const retry = second.executeTask(second.queue.get(queued.task.id));
    expect(ran.executed).toHaveLength(0);
    expect(retry.code).toBe("TASK_NOT_RUNNABLE");
    expect(second.queue.get(queued.task.id).state).toBe("REJECTED");
    second.close();
  });

  it("blocks AI self-approval", () => {
    const orch = openOrch("d-self-");
    const queued = orch.schedule({
      title: "hold",
      assigneeId: "pricing_ai",
      ownerId: "pusat",
      kind: "PRICE_CALCULATE",
      needsApproval: true,
    });
    const denied = orch.approvals.decide({ id: queued.approval.id, approved: true, actorId: "pricing_ai" });
    expect(denied.code).toBe("AI_SELF_APPROVAL_DENIED");
    expect(orch.queue.get(queued.task.id).state).toBe("BLOCKED_APPROVAL");
    orch.close();
  });

  it("fails closed when the approval store cannot be opened", () => {
    const dir = tempDir("d-approval-down-");
    expect(() => createOrchestrator({
      dbPath: path.join(dir, "orch.sqlite"),
      approvalDbPath: MAIN_DB,
    })).toThrow(/APPROVAL_DB_BLOCKED/);
  });

  it("does not treat an old queue approval as the central decision", () => {
    const dir = tempDir("d-old-approval-");
    const dbPath = path.join(dir, "orch.sqlite");
    const orch = createOrchestrator({ dbPath });
    const queued = orch.schedule({
      title: "hold",
      assigneeId: "pricing_ai",
      ownerId: "pusat",
      kind: "PRICE_CALCULATE",
      needsApproval: true,
      risk: "HIGH",
    });
    const queueDb = new Database(dbPath);
    queueDb.prepare(
      `INSERT INTO orch_approvals (id,task_id,action,requested_by,decided_by,status,risk,reason,expires_at,payload_json,created_at,decided_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`
    ).run(
      "apr_old_queue",
      queued.task.id,
      "PRICE_CALCULATE",
      "pricing_ai",
      "human",
      "APPROVED",
      "HIGH",
      "legacy",
      new Date(Date.now() + 60_000).toISOString(),
      "{}",
      new Date().toISOString(),
      new Date().toISOString()
    );
    queueDb.close();
    const ran = orch.tick({ limit: 1 });
    expect(ran.executed).toHaveLength(0);
    expect(orch.queue.get(queued.task.id).state).toBe("BLOCKED_APPROVAL");
    expect(orch.approvals.list().some((row) => row.id === "apr_old_queue")).toBe(false);
    expect(orch.approvals.pending()[0].id).toBe(queued.approval.id);
    orch.close();
  });

  it("keeps task states correct after restart", () => {
    const dir = tempDir("d-states-");
    const dbPath = path.join(dir, "orch.sqlite");
    const first = createOrchestrator({ dbPath });
    const completed = first.schedule({ title: "done", assigneeId: "pusat", ownerId: "pusat", kind: "THINK" });
    first.tick({ limit: 1 });
    const running = first.schedule({ title: "running", assigneeId: "pusat", ownerId: "pusat", kind: "THINK" });
    first.queue.lease({ workerId: "hold-worker" });
    const queued = first.schedule({ title: "queued", assigneeId: "pusat", ownerId: "pusat", kind: "THINK" });
    const waiting = first.schedule({
      title: "wait",
      assigneeId: "pricing_ai",
      ownerId: "pusat",
      kind: "PRICE_CALCULATE",
      needsApproval: true,
    });
    const rejected = first.schedule({
      title: "reject",
      assigneeId: "pricing_ai",
      ownerId: "pusat",
      kind: "PRICE_CALCULATE",
      needsApproval: true,
    });
    first.approvals.decide({ id: rejected.approval.id, ...humanDecision({ approved: false, actorId: "operator" }) });
    const failed = first.schedule({ title: "fail", assigneeId: "pusat", ownerId: "pusat", kind: "THINK" });
    first.queue.failClosed(failed.task.id, { reason: "TEST_FAILED" });
    const before = {
      queued: first.queue.get(queued.task.id).state,
      running: first.queue.get(running.task.id).state,
      waiting: first.queue.get(waiting.task.id).state,
      rejected: first.queue.get(rejected.task.id).state,
      completed: first.queue.get(completed.task.id).state,
      failed: first.queue.get(failed.task.id).state,
    };
    first.close();
    const second = createOrchestrator({ dbPath });
    second.tick({ limit: 8 });
    expect(before.queued).toBe("QUEUED");
    expect(before.running).toBe("RUNNING");
    expect(before.waiting).toBe("BLOCKED_APPROVAL");
    expect(before.rejected).toBe("REJECTED");
    expect(before.completed).toBe("COMPLETED");
    expect(before.failed).toBe("FAILED");
    expect(second.queue.get(running.task.id).state).toBe("RUNNING");
    expect(second.queue.get(waiting.task.id).state).toBe("BLOCKED_APPROVAL");
    expect(second.queue.get(rejected.task.id).state).toBe("REJECTED");
    expect(second.queue.get(completed.task.id).state).toBe("COMPLETED");
    expect(second.queue.get(failed.task.id).state).toBe("FAILED");
    expect(second.queue.get(queued.task.id).state).toBe("COMPLETED");
    second.close();
  });

  it("keeps the Esat security record explicit", () => {
    const dir = tempDir("d-esat-keep-");
    const blocker = path.join(dir, "not-a-directory");
    writeFileSync(blocker, "block");
    process.env.ESAT_EVENT_DB_PATH = path.join(blocker, "esat-events.sqlite");
    const verdict = esat.inspect({ type: "WATCH", details: { note: "d-restart" }, actor: "esat_bey" });
    expect(verdict.ok).toBe(false);
    expect(verdict.persisted).toBe(false);
    expect(verdict.code).toBe("ESAT_EVENT_PERSIST_FAILED");
    expect(esat.recent(5)).toHaveLength(0);
  });

  it("keeps STOCK_BUY blocked in every path", () => {
    expect(buyStock().code).toBe("BLOCKED");
    expect(dispatch({ agentId: "stock_ai", kind: "STOCK_BUY", input: { humanApproved: true } }).code).toBe("BLOCKED");
    expect(readFileSync(path.resolve("render.yaml"), "utf8")).toContain('value: "0"');
    expect(readFileSync(path.resolve("render.yaml"), "utf8")).toMatch(/BUZZARD_SALES_ENABLED[\s\S]*value: "0"/);
  });
});

function expireRunning(dbPath, taskId) {
  const db = new Database(dbPath);
  db.prepare(`UPDATE orch_tasks SET updated_at = ? WHERE id = ?`).run(new Date(Date.now() - 120_000).toISOString(), taskId);
  db.close();
}

describe("Pusat group D recovery and durable memory policy", () => {
  it("checks a RUNNING task after orchestrator restart", () => {
    const before = mainDbSnapshot();
    const dir = tempDir("d-run-check-");
    const dbPath = path.join(dir, "orch.sqlite");
    const first = createOrchestrator({ dbPath });
    const running = first.schedule({ title: "running", assigneeId: "pusat", ownerId: "pusat", kind: "THINK", idempotencyKey: "run-check" });
    first.queue.lease({ workerId: "hold-worker" });
    first.close();
    const second = createOrchestrator({ dbPath });
    expect(second.queue.get(running.task.id).state).toBe("RUNNING");
    expect(second.queue.get(running.task.id).id).toBe(running.task.id);
    expect(second.queue.get(running.task.id).idempotencyKey).toBe("run-check");
    expect(second.recovery().held.some((row) => row.taskId === running.task.id && row.reason === "RUNNING_UNCERTAIN")).toBe(true);
    expect(second.queue.get(running.task.id).state).not.toBe("COMPLETED");
    second.close();
    expect(mainDbSnapshot()).toEqual(before);
  });

  it("recovers a timed-out RUNNING task safely", () => {
    const dir = tempDir("d-recover-");
    const dbPath = path.join(dir, "orch.sqlite");
    const first = createOrchestrator({ dbPath });
    const running = first.schedule({ title: "running", assigneeId: "pusat", ownerId: "pusat", kind: "THINK", idempotencyKey: "recover-key" });
    first.queue.lease({ workerId: "hold-worker" });
    first.close();
    expireRunning(dbPath, running.task.id);
    const second = createOrchestrator({ dbPath });
    const task = second.queue.get(running.task.id);
    expect(second.recovery().ok).toBe(true);
    expect(second.recovery().timedOut).toContain(running.task.id);
    expect(second.recovery().recovered[0].taskId).toBe(running.task.id);
    expect(task.state).toBe("QUEUED");
    expect(task.id).toBe(running.task.id);
    expect(task.idempotencyKey).toBe("recover-key");
    second.close();
  });

  it("does not recover the same task twice", () => {
    const dir = tempDir("d-recover-once-");
    const dbPath = path.join(dir, "orch.sqlite");
    const first = createOrchestrator({ dbPath });
    const running = first.schedule({ title: "running", assigneeId: "pusat", ownerId: "pusat", kind: "THINK", idempotencyKey: "once-key" });
    first.queue.lease({ workerId: "hold-worker" });
    first.close();
    expireRunning(dbPath, running.task.id);
    const second = createOrchestrator({ dbPath });
    const again = second.queue.recoverOnStartup({ holder: "second-pass" });
    expect(again.ok).toBe(true);
    expect(again.recovered).toHaveLength(0);
    expect(second.queue.list().filter((task) => task.id === running.task.id)).toHaveLength(1);
    expect(second.queue.get(running.task.id).idempotencyKey).toBe("once-key");
    second.close();
  });

  it("keeps a task FAILED when retry budget is exhausted", () => {
    const dir = tempDir("d-retry-done-");
    const dbPath = path.join(dir, "orch.sqlite");
    const first = createOrchestrator({ dbPath });
    const running = first.schedule({
      title: "running",
      assigneeId: "pusat",
      ownerId: "pusat",
      kind: "THINK",
      maxAttempts: 1,
      idempotencyKey: "exhausted-key",
    });
    first.queue.lease({ workerId: "hold-worker" });
    expect(first.queue.get(running.task.id).attempts).toBe(1);
    first.close();
    expireRunning(dbPath, running.task.id);
    const second = createOrchestrator({ dbPath });
    expect(second.queue.get(running.task.id).state).toBe("FAILED");
    expect(second.recovery().failed[0].taskId).toBe(running.task.id);
    second.tick({ limit: 1 });
    expect(second.queue.get(running.task.id).state).toBe("FAILED");
    second.close();
  });

  it("does not run a WAITING_APPROVAL task during recovery", () => {
    const dir = tempDir("d-wait-recover-");
    const dbPath = path.join(dir, "orch.sqlite");
    const first = createOrchestrator({ dbPath });
    const waiting = first.schedule({
      title: "hold",
      assigneeId: "pricing_ai",
      ownerId: "pusat",
      kind: "PRICE_CALCULATE",
      needsApproval: true,
    });
    first.close();
    const second = createOrchestrator({ dbPath });
    expect(second.queue.get(waiting.task.id).state).toBe("BLOCKED_APPROVAL");
    expect(second.tick({ limit: 1 }).executed).toHaveLength(0);
    expect(second.queue.get(waiting.task.id).state).toBe("BLOCKED_APPROVAL");
    second.close();
  });

  it("does not requeue a REJECTED task during recovery", () => {
    const dir = tempDir("d-reject-recover-");
    const dbPath = path.join(dir, "orch.sqlite");
    const first = createOrchestrator({ dbPath });
    const rejected = first.schedule({
      title: "hold",
      assigneeId: "pricing_ai",
      ownerId: "pusat",
      kind: "PRICE_CALCULATE",
      needsApproval: true,
    });
    first.approvals.decide({ id: rejected.approval.id, ...humanDecision({ approved: false }) });
    first.close();
    const second = createOrchestrator({ dbPath });
    expect(second.queue.get(rejected.task.id).state).toBe("REJECTED");
    expect(second.recovery().recovered.some((row) => row.taskId === rejected.task.id)).toBe(false);
    expect(second.tick({ limit: 1 }).executed).toHaveLength(0);
    second.close();
  });

  it("keeps STOCK_BUY blocked during recovery", () => {
    const dir = tempDir("d-stock-recover-");
    const dbPath = path.join(dir, "orch.sqlite");
    const first = createOrchestrator({ dbPath });
    const running = first.schedule({
      title: "buy",
      assigneeId: "stock_ai",
      ownerId: "pusat",
      kind: "STOCK_BUY",
      idempotencyKey: "stock-recover",
    });
    first.queue.lease({ workerId: "hold-worker" });
    first.close();
    expireRunning(dbPath, running.task.id);
    const second = createOrchestrator({ dbPath });
    expect(second.recovery().stockBuy).toBe("BLOCKED");
    expect(buyStock().code).toBe("BLOCKED");
    const ran = second.tick({ limit: 1 });
    expect(ran.executed[0]?.status).not.toBe("COMPLETED");
    expect(second.queue.get(running.task.id).state).not.toBe("COMPLETED");
    expect(dispatch({ agentId: "stock_ai", kind: "STOCK_BUY", input: { humanApproved: true } }).code).toBe("BLOCKED");
    second.close();
  });

  it("rejects a production memory call without a database path", () => {
    expect(() => createMemoryStore()).toThrow(/MEMORY_DB_BLOCKED/);
    expect(() => createCategoryExperts()).toThrow(/MEMORY_DB_BLOCKED/);
    expect(() => createMeetingService()).toThrow(/MEMORY_DB_BLOCKED/);
    expect(() => createCouncilMemory()).toThrow(/MEMORY_DB_BLOCKED/);
  });

  it("allows RAM memory only in explicit test mode", () => {
    const memory = createMemoryStore({ testMode: true });
    const written = memory.putPersonal("textile_ai", { key: "fabric", taskId: "task-test", value: "denim" });
    expect(memory.testMode).toBe(true);
    expect(memory.durable).toBe(false);
    expect(written.taskId).toBe("task-test");
    expect(memory.getPersonal("textile_ai", "textile_ai").records[0].value).toBe("denim");
  });

  it("fails closed when the memory SQLite file cannot be opened", () => {
    const dir = tempDir("d-mem-open-");
    const blocked = path.join(dir, "not-a-dir");
    writeFileSync(blocked, "block");
    expect(() => createMemoryStore({ dbPath: path.join(blocked, "memory.sqlite") })).toThrow(/MEMORY_DB_BLOCKED/);
  });

  it("lets group B read durable expert memory", () => {
    const dir = tempDir("d-b-mem-");
    const dbPath = path.join(dir, "experts.sqlite");
    const experts = createCategoryExperts({ dbPath });
    const saved = experts.remember({ expertId: "textile_ai", key: "note", taskId: "task-b-1", value: { note: "denim" } });
    expect(saved.ok).toBe(true);
    expect(experts.durable).toBe(true);
    experts.close();
    const again = createCategoryExperts({ dbPath });
    const read = again.read({ expertId: "textile_ai", requesterId: "textile_ai" });
    expect(read.ok).toBe(true);
    expect(read.records[0].taskId).toBe("task-b-1");
    expect(read.records[0].userId).toBe("textile_ai");
    again.close();
  });

  it("lets the council read durable personal memory", () => {
    const dir = tempDir("d-council-mem-");
    const dbPath = path.join(dir, "council.sqlite");
    const council = createCouncilMemory({ dbPath });
    const saved = council.remember({ userId: "dogu_bey", taskId: "task-council-1", key: "note", value: { note: "research" } });
    expect(saved.ok).toBe(true);
    council.close();
    const again = createCouncilMemory({ dbPath });
    const read = again.readPersonal("dogu_bey", "dogu_bey");
    expect(read.records[0].taskId).toBe("task-council-1");
    expect(read.records[0].userId).toBe("dogu_bey");
    again.close();
  });

  it("keeps personal memory isolated for council and experts", () => {
    const council = createCouncilMemory({ dbPath: path.join(tempDir("d-iso-council-"), "council.sqlite") });
    council.remember({ userId: "textile_ai", taskId: "task-iso", key: "note", value: { note: "private" } });
    expect(council.readPersonal("textile_ai", "electronics_ai").code).toBe("PERSONAL_MEMORY_DENIED");
    expect(council.readPersonal("textile_ai", "pusat").code).toBe("PERSONAL_MEMORY_DENIED");
    council.close();
    const experts = createCategoryExperts({ dbPath: path.join(tempDir("d-iso-expert-"), "experts.sqlite") });
    experts.remember({ expertId: "textile_ai", taskId: "task-iso", key: "note", value: { note: "private" } });
    expect(experts.read({ expertId: "textile_ai", requesterId: "automotive_ai" }).code).toBe("PERSONAL_MEMORY_DENIED");
    experts.close();
  });

  it("keeps user id and task id on durable records", () => {
    const meetings = createMeetingService({ dbPath: path.join(tempDir("d-meet-mem-"), "meetings.sqlite") });
    const opened = meetings.openDaily({ participantIds: ["pusat", "textile_ai"] });
    const reported = meetings.report({ meetingId: opened.meeting.id, speakerId: "textile_ai", summary: "No new SKUs" });
    expect(reported.ok).toBe(true);
    const stored = meetings.memory.getPersonal("textile_ai", "textile_ai");
    expect(stored.records[0].userId).toBe("textile_ai");
    expect(stored.records[0].taskId).toBe(opened.meeting.id);
    meetings.closeStore();
  });

  it("shows a memory write failure in the result", () => {
    const experts = createCategoryExperts({ dbPath: path.join(tempDir("d-write-fail-"), "experts.sqlite") });
    experts.memory.close();
    const failed = experts.remember({ expertId: "textile_ai", key: "note", taskId: "task-fail", value: { note: "x" } });
    expect(failed.ok).toBe(false);
    expect(failed.code).toBe("MEMORY_WRITE_FAILED");
    const meetings = createMeetingService({ dbPath: path.join(tempDir("d-meet-fail-"), "meetings.sqlite") });
    const opened = meetings.openDaily({ participantIds: ["pusat", "textile_ai"] });
    meetings.memory.close();
    const report = meetings.report({ meetingId: opened.meeting.id, speakerId: "textile_ai", summary: "fail" });
    expect(report.ok).toBe(false);
    expect(report.code).toBe("MEMORY_WRITE_FAILED");
  });
});

describe("Pusat group D recovery chain and shared memory", () => {
  it("runs recovery during orchestrator startup before dispatch", () => {
    const orch = openOrch("d-recovery-start-");
    expect(orch.recovery().ok).toBe(true);
    expect(orch.recovery().ran).toBe(false);
    expect(orch.status().startupRecovery.ok).toBe(true);
    expect(orch.queue.recoverCrashed().code).toBe("RECOVERY_STARTUP_ONLY");
    expect(orch.queue.recoverStale().code).toBe("RECOVERY_STARTUP_ONLY");
    orch.close();
  });

  it("fails closed when startup recovery cannot start", () => {
    const dir = tempDir("d-recovery-lock-");
    const dbPath = path.join(dir, "orch.sqlite");
    const first = createOrchestrator({ dbPath });
    first.close();
    const db = new Database(dbPath);
    db.prepare(`INSERT OR REPLACE INTO orch_recovery_lock (id, holder, locked_at) VALUES (1, ?, ?)`).run(
      "other-recovery",
      new Date().toISOString()
    );
    db.close();
    expect(() => createOrchestrator({ dbPath })).toThrow(/RECOVERY_IN_PROGRESS/);
  });

  it("blocks a second concurrent recovery while the lock is held", () => {
    const dir = tempDir("d-recovery-concurrent-");
    const dbPath = path.join(dir, "orch.sqlite");
    const orch = createOrchestrator({ dbPath });
    const db = new Database(dbPath);
    db.prepare(`INSERT OR REPLACE INTO orch_recovery_lock (id, holder, locked_at) VALUES (1, ?, ?)`).run(
      "held-recovery",
      new Date().toISOString()
    );
    db.close();
    const blocked = orch.queue.recoverOnStartup({ holder: "second-caller" });
    expect(blocked.ok).toBe(false);
    expect(blocked.code).toBe("RECOVERY_IN_PROGRESS");
    orch.close();
  });

  it("recovers a timed-out RUNNING task with the same id and key", () => {
    const dir = tempDir("d-running-recover-");
    const dbPath = path.join(dir, "orch.sqlite");
    const first = createOrchestrator({ dbPath });
    const running = first.schedule({
      title: "running",
      assigneeId: "pusat",
      ownerId: "pusat",
      kind: "THINK",
      idempotencyKey: "running-recover",
    });
    first.queue.lease({ workerId: "hold-worker" });
    first.close();
    expireRunning(dbPath, running.task.id);
    const second = createOrchestrator({ dbPath });
    expect(second.queue.get(running.task.id).state).toBe("QUEUED");
    expect(second.queue.get(running.task.id).id).toBe(running.task.id);
    expect(second.queue.get(running.task.id).idempotencyKey).toBe("running-recover");
    second.close();
  });

  it("keeps WAITING_APPROVAL and REJECTED tasks out of recovery", () => {
    const dir = tempDir("d-protect-recover-");
    const dbPath = path.join(dir, "orch.sqlite");
    const first = createOrchestrator({ dbPath });
    const waiting = first.schedule({
      title: "wait",
      assigneeId: "pricing_ai",
      ownerId: "pusat",
      kind: "PRICE_CALCULATE",
      needsApproval: true,
    });
    const rejected = first.schedule({
      title: "reject",
      assigneeId: "pricing_ai",
      ownerId: "pusat",
      kind: "PRICE_CALCULATE",
      needsApproval: true,
    });
    first.approvals.decide({ id: rejected.approval.id, ...humanDecision({ approved: false }) });
    first.close();
    const second = createOrchestrator({ dbPath });
    expect(second.queue.get(waiting.task.id).state).toBe("BLOCKED_APPROVAL");
    expect(second.queue.get(rejected.task.id).state).toBe("REJECTED");
    expect(second.tick({ limit: 2 }).executed).toHaveLength(0);
    expect(second.queue.fail(rejected.task.id, { reason: "retry" }).code).toBe("TASK_NOT_RUNNABLE");
    second.close();
  });

  it("keeps idempotency from creating a second recovered task", () => {
    const dir = tempDir("d-recover-idem-");
    const dbPath = path.join(dir, "orch.sqlite");
    const first = createOrchestrator({ dbPath });
    const running = first.schedule({
      title: "running",
      assigneeId: "pusat",
      ownerId: "pusat",
      kind: "THINK",
      idempotencyKey: "recover-idem",
    });
    first.queue.lease({ workerId: "hold-worker" });
    first.close();
    expireRunning(dbPath, running.task.id);
    const second = createOrchestrator({ dbPath });
    const again = second.schedule({
      title: "running",
      assigneeId: "pusat",
      ownerId: "pusat",
      kind: "THINK",
      idempotencyKey: "recover-idem",
    });
    expect(again.code).toBe("IDEMPOTENCY_IN_PROGRESS");
    expect(second.queue.list()).toHaveLength(1);
    second.close();
  });

  it("writes shared memory to a separate SQLite file", () => {
    const before = mainDbSnapshot();
    const orch = openOrch("d-shared-write-");
    const queued = orch.schedule({ title: "think", assigneeId: "pusat", ownerId: "pusat", kind: "THINK" });
    const ran = orch.tick({ limit: 1 });
    expect(ran.executed[0].status).toBe("COMPLETED");
    expect(orch.status().sharedMemoryDurable).toBe(true);
    expect(orch.status().sharedMemoryDbPath).toContain(".shared.sqlite");
    expect(orch.status().sharedMemoryDbPath).not.toBe(orch.status().memoryDbPath);
    expect(orch.status().sharedMemoryDbPath).not.toBe(MAIN_DB);
    const shared = orch.memory.readShared("dogu_bey");
    expect(shared.some((row) => row.taskId === queued.task.id && row.recordType === "TASK_RESULT")).toBe(true);
    orch.close();
    expect(mainDbSnapshot()).toEqual(before);
  });

  it("keeps shared memory after restart without duplicating the record", () => {
    const dir = tempDir("d-shared-restart-");
    const dbPath = path.join(dir, "orch.sqlite");
    const first = createOrchestrator({ dbPath });
    const queued = first.schedule({ title: "think", assigneeId: "pusat", ownerId: "pusat", kind: "THINK" });
    first.tick({ limit: 1 });
    const sharedPath = first.status().sharedMemoryDbPath;
    first.close();
    const second = createOrchestrator({ dbPath });
    const shared = second.memory.readShared("dogu_bey").filter((row) => row.taskId === queued.task.id);
    expect(shared).toHaveLength(1);
    expect(shared[0].userId).toBe("pusat");
    expect(shared[0].taskId).toBe(queued.task.id);
    second.close();
    const db = new Database(sharedPath, { readonly: true });
    expect(db.prepare(`SELECT COUNT(*) AS n FROM pusat_shared_memory WHERE task_id = ?`).get(queued.task.id).n).toBe(1);
    db.close();
  });

  it("lets council and category experts read authorized shared records", () => {
    const dir = tempDir("d-shared-readers-");
    const dbPath = path.join(dir, "orch.sqlite");
    const orch = createOrchestrator({ dbPath });
    const queued = orch.schedule({ title: "think", assigneeId: "pusat", ownerId: "pusat", kind: "THINK" });
    orch.tick({ limit: 1 });
    const sharedDbPath = orch.status().sharedMemoryDbPath;
    orch.close();
    const council = createCouncilMemory({
      dbPath: path.join(dir, "council.sqlite"),
      sharedDbPath,
    });
    const experts = createCategoryExperts({
      dbPath: path.join(dir, "experts.sqlite"),
      sharedDbPath,
    });
    expect(council.readShared("dogu_bey").records.some((row) => row.taskId === queued.task.id)).toBe(true);
    expect(experts.readShared("textile_ai").records.some((row) => row.taskId === queued.task.id)).toBe(true);
    council.close();
    experts.close();
  });

  it("keeps personal and shared memory separate and denies unauthorized reads", () => {
    const dir = tempDir("d-shared-split-");
    const store = createMemoryStore({
      dbPath: path.join(dir, "personal.sqlite"),
      sharedDbPath: path.join(dir, "shared.sqlite"),
    });
    store.putPersonal("pusat", { key: "secret-note", taskId: "task-split", value: { note: "private", token: "abc" } });
    const shared = store.putShared({
      fromId: "pusat",
      toIds: ["dogu_bey"],
      key: "task-split",
      taskId: "task-split",
      accessLevel: "shared",
      classification: "shared",
      value: { taskId: "task-split", status: "COMPLETED" },
    });
    expect(shared.ok).toBe(true);
    expect(store.getPersonal("pusat", "dogu_bey").code).toBe("PERSONAL_MEMORY_DENIED");
    expect(store.readShared("dogu_bey").some((row) => row.value?.note === "private")).toBe(false);
    expect(store.readShared("textile_ai")).toHaveLength(0);
    expect(store.getPersonal("pusat", "pusat").records[0].value.token).toBe("[redacted]");
    store.close();
  });

  it("does not report success when shared memory write fails", () => {
    const orch = openOrch("d-shared-fail-");
    orch.memory.store.close();
    const queued = orch.schedule({ title: "think", assigneeId: "pusat", ownerId: "pusat", kind: "THINK" });
    expect(queued.ok).toBe(false);
    expect(queued.code).toBe("MEMORY_WRITE_FAILED");
    orch.close();
  });

  it("recovers, completes, and shares only authorized records after restart", () => {
    const before = mainDbSnapshot();
    const dir = tempDir("d-integrated-");
    const dbPath = path.join(dir, "orch.sqlite");
    const first = createOrchestrator({ dbPath });
    const running = first.schedule({
      title: "think",
      assigneeId: "pusat",
      ownerId: "pusat",
      kind: "THINK",
      idempotencyKey: "integrated-key",
    });
    first.queue.lease({ workerId: "hold-worker" });
    const waiting = first.schedule({
      title: "wait",
      assigneeId: "pricing_ai",
      ownerId: "pusat",
      kind: "PRICE_CALCULATE",
      needsApproval: true,
    });
    const rejected = first.schedule({
      title: "reject",
      assigneeId: "pricing_ai",
      ownerId: "pusat",
      kind: "PRICE_CALCULATE",
      needsApproval: true,
    });
    first.approvals.decide({ id: rejected.approval.id, ...humanDecision({ approved: false, actorId: "operator" }) });
    first.close();
    expireRunning(dbPath, running.task.id);
    const second = createOrchestrator({ dbPath });
    expect(second.recovery().recovered.some((row) => row.taskId === running.task.id)).toBe(true);
    const duplicate = second.schedule({
      title: "think",
      assigneeId: "pusat",
      ownerId: "pusat",
      kind: "THINK",
      idempotencyKey: "integrated-key",
    });
    expect(duplicate.code).toBe("IDEMPOTENCY_IN_PROGRESS");
    const ran = second.tick({ limit: 4 });
    expect(ran.executed.some((row) => row.taskId === running.task.id && row.status === "COMPLETED")).toBe(true);
    expect(second.queue.get(waiting.task.id).state).toBe("BLOCKED_APPROVAL");
    expect(second.queue.get(rejected.task.id).state).toBe("REJECTED");
    expect(second.memory.readTask(running.task.id, "pusat").records[0].value.status).toBe("COMPLETED");
    const sharedDbPath = second.status().sharedMemoryDbPath;
    second.close();
    const council = createCouncilMemory({ dbPath: path.join(dir, "council.sqlite"), sharedDbPath });
    const experts = createCategoryExperts({ dbPath: path.join(dir, "experts.sqlite"), sharedDbPath });
    expect(council.readShared("dogu_bey").records.some((row) => row.taskId === running.task.id)).toBe(true);
    expect(experts.readShared("textile_ai").records.some((row) => row.taskId === running.task.id)).toBe(true);
    expect(council.readPersonal("pusat", "dogu_bey").code).toBe("PERSONAL_MEMORY_DENIED");
    council.close();
    experts.close();
    expect(buyStock().code).toBe("BLOCKED");
    expect(mainDbSnapshot()).toEqual(before);
  });
});



