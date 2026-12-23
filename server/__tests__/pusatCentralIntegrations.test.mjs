import { createRequire } from "node:module";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const Database = require("better-sqlite3");
const { createOrchestrator, refuseSecurityDelegation } = require("../lib/pusat/orchestrator.js");
const { createExceptionStore } = require("../lib/pusat/exceptionStore.js");
const { CLASSIFICATION } = require("../lib/pusat/council.js");
const { dispatch } = require("../lib/buzzardNative/core/specialistDispatch.js");
const { buyStock } = require("../lib/buzzardNative/core/specialists/stockEngine.js");
const { check } = require("../lib/buzzardNative/core/permissionEngine.js");
const { isSalesEnabled } = require("../lib/salesMode.js");
const { issueLocalDryRunSession } = require("../lib/pusat/sessionApproval.js");
const { resetSessionStore, closeSessionStore } = require("../lib/pusat/sessionStore.js");
const esat = require("../lib/security/esatBey.js");

process.env.BUZZARD_SALES_ENABLED = "0";
process.env.STOCK_BUY = "BLOCKED";

const MAIN_DB = path.resolve("server/data/buzzard.db");
const dirs = [];
const previousEsat = process.env.ESAT_EVENT_DB_PATH;

function tempDir(prefix) {
  const dir = mkdtempSync(path.join(os.tmpdir(), prefix));
  dirs.push(dir);
  return dir;
}

function openOrch(prefix) {
  const dir = tempDir(prefix);
  return { dir, dbPath: path.join(dir, "orch.sqlite"), orch: createOrchestrator({ dbPath: path.join(dir, "orch.sqlite") }) };
}

function prepareSessionStore(prefix = "e-g08-") {
  const dir = tempDir(prefix);
  process.env.BUZZARD_G08_SESSION_STORE = path.join(dir, "g08-sessions.sqlite");
  resetSessionStore(process.env.BUZZARD_G08_SESSION_STORE);
  return dir;
}

function issueHumanSession(userId = "ops.lead.1") {
  prepareSessionStore();
  const issued = issueLocalDryRunSession({ userId, role: "human" });
  expect(issued.ok).toBe(true);
  expect(issued.live).toBe(false);
  return { sessionId: issued.sessionId };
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

describe("Pusat central integrations E1 E2 E3", () => {
  it("runs a Pusat council task and binds the result to the same task id", () => {
    const before = mainDbSnapshot();
    const { orch } = openOrch("e1-council-");
    const assigned = orch.assignCouncilTask({
      title: "textile-review",
      fromId: "pusat",
      assigneeId: "textile_ai",
      classification: CLASSIFICATION.PUBLIC,
    });
    expect(assigned.ok).toBe(true);
    expect(assigned.councilTask.id).toBeTruthy();
    expect(assigned.task.payload.councilTaskId).toBe(assigned.councilTask.id);
    const ran = orch.tick({ limit: 1 });
    expect(ran.executed[0].status).toBe("COMPLETED");
    expect(ran.executed[0].taskId).toBe(assigned.task.id);
    const stored = orch.queue.get(assigned.task.id);
    expect(stored.state).toBe("COMPLETED");
    expect(stored.payload.councilResult.taskId).toBe(assigned.task.id);
    expect(stored.payload.councilResult.councilTaskId).toBe(assigned.councilTask.id);
    expect(stored.payload.councilResult.result.taskId).toBe(assigned.task.id);
    expect(orch.council.roster().some((row) => row.id === "textile_ai")).toBe(true);
    expect(mainDbSnapshot()).toEqual(before);
    orch.close();
  });

  it("keeps council shared-memory permissions and denies council self-approval", () => {
    const { orch } = openOrch("e1-share-");
    const shared = orch.memory.putShared({
      fromId: "pusat",
      toIds: ["dogu_bey"],
      key: "research-note",
      taskId: "task-share-1",
      classification: CLASSIFICATION.SHARED,
      accessLevel: CLASSIFICATION.SHARED,
      value: { note: "sourced" },
    });
    expect(shared.ok).toBe(true);
    const dogu = orch.memory.readSharedForCouncil("dogu_bey");
    const textile = orch.memory.readSharedForCouncil("textile_ai");
    expect(dogu.ok).toBe(true);
    expect(dogu.records.some((row) => row.key === "research-note")).toBe(true);
    expect(textile.records.some((row) => row.key === "research-note")).toBe(false);
    expect(orch.council.canShare({ fromId: "textile_ai", toId: "electronics_ai", classification: CLASSIFICATION.SHARED })).toBe(false);

    const assigned = orch.assignCouncilTask({
      title: "needs-human",
      fromId: "pusat",
      assigneeId: "nesrin_hanim",
      needsApproval: true,
    });
    expect(assigned.ok).toBe(true);
    const denied = orch.approvals.decide({ id: assigned.approval.id, approved: true, actorId: "nesrin_hanim" });
    expect(denied.ok).toBe(false);
    expect(denied.code).toBe("AI_SELF_APPROVAL_DENIED");
    expect(orch.queue.get(assigned.task.id).state).not.toBe("COMPLETED");
    orch.close();
  });

  it("sends security-sensitive Pusat tasks through Esat and records the isolated event", () => {
    const before = mainDbSnapshot();
    const dir = tempDir("e2-esat-");
    const esatPath = path.join(dir, "esat-events.sqlite");
    process.env.ESAT_EVENT_DB_PATH = esatPath;
    const orch = createOrchestrator({ dbPath: path.join(dir, "orch.sqlite") });
    const queued = orch.schedule({
      title: "security-status",
      assigneeId: "esat_bey",
      ownerId: "pusat",
      kind: "SECURITY_STATUS",
      domain: "security",
    });
    const ran = orch.tick({ limit: 1 });
    expect(ran.executed[0].status).toBe("COMPLETED");
    expect(orch.queue.get(queued.task.id).payload.esatPersisted).toBe(true);
    expect(orch.queue.get(queued.task.id).payload.esatEventId).toMatch(/^esat_/);
    const db = new Database(esatPath, { readonly: true, fileMustExist: true });
    const rows = db.prepare("SELECT id, type, details_json FROM esat_security_events").all();
    db.close();
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.some((row) => String(row.details_json).includes(queued.task.id))).toBe(true);
    expect(refuseSecurityDelegation("dogu_bey").delegated).toBe(false);
    expect(refuseSecurityDelegation("dogu_bey").ok).toBe(false);
    expect(check("stock_ai", "SECURITY_POLICY_CHANGE").ok).toBe(false);
    expect(check("pusat", "SECURITY_POLICY_CHANGE").ok).toBe(false);
    expect(mainDbSnapshot()).toEqual(before);
    orch.close();
  });

  it("fails closed when the Esat security record cannot be persisted", () => {
    const before = mainDbSnapshot();
    const dir = tempDir("e2-esat-fail-");
    const blocker = path.join(dir, "not-a-directory");
    writeFileSync(blocker, "block");
    process.env.ESAT_EVENT_DB_PATH = path.join(blocker, "esat-events.sqlite");
    const orch = createOrchestrator({ dbPath: path.join(dir, "orch.sqlite") });
    const queued = orch.schedule({
      title: "security-status",
      assigneeId: "esat_bey",
      ownerId: "pusat",
      kind: "SECURITY_STATUS",
    });
    const ran = orch.tick({ limit: 1 });
    expect(ran.executed[0].status).not.toBe("COMPLETED");
    expect(ran.executed[0].inventedSuccess).toBe(false);
    expect(["ESAT_EVENT_PERSIST_FAILED", "BLOCKED"]).toContain(ran.executed[0].code);
    expect(orch.queue.get(queued.task.id).state).not.toBe("COMPLETED");
    expect(mainDbSnapshot()).toEqual(before);
    orch.close();
  });

  it("keeps exception records durable and collapses duplicate fingerprints", () => {
    const dir = tempDir("e3-exc-");
    const dbPath = path.join(dir, "exceptions.sqlite");
    const first = createExceptionStore({ dbPath });
    const written = first.emit({
      taskId: "task-exc-1",
      type: "NOT_VERIFIED",
      code: "NOT_VERIFIED",
      severity: "HIGH",
      details: { note: "first" },
    });
    const again = first.emit({
      taskId: "task-exc-1",
      type: "NOT_VERIFIED",
      code: "NOT_VERIFIED",
      severity: "HIGH",
      details: { note: "second" },
    });
    expect(written.ok).toBe(true);
    expect(again.duplicate).toBe(true);
    expect(again.item.id).toBe(written.item.id);
    expect(again.item.repeatCount).toBe(2);
    expect(first.list({ taskId: "task-exc-1" })).toHaveLength(1);
    first.close();

    const reopened = createExceptionStore({ dbPath });
    const stored = reopened.list({ taskId: "task-exc-1" });
    expect(stored).toHaveLength(1);
    expect(stored[0].taskId).toBe("task-exc-1");
    expect(stored[0].repeatCount).toBe(2);
    reopened.close();

    expect(() => createExceptionStore({ dbPath: MAIN_DB })).toThrow(/EXCEPTION_DB_BLOCKED/);
  });

  it("routes critical errors to human approval and does not mark the task completed", () => {
    const { orch } = openOrch("e3-critical-");
    const queued = orch.schedule({ title: "think", assigneeId: "pusat", ownerId: "pusat", kind: "THINK" });
    const critical = orch.exceptions.emit({
      taskId: queued.task.id,
      type: "SECURITY_ALERT",
      code: "SECURITY_ALERT",
      severity: "CRITICAL",
    });
    expect(critical.ok).toBe(true);
    const ran = orch.tick({ limit: 1 });
    expect(ran.executed[0].status).not.toBe("COMPLETED");
    expect(ran.executed[0].code).toBe("CRITICAL_EXCEPTION");
    expect(orch.queue.get(queued.task.id).state).not.toBe("COMPLETED");
    expect(orch.approvals.pending().some((row) => row.task_id === queued.task.id)).toBe(true);
    const councilDecision = orch.approvals.decide({
      id: orch.approvals.pending()[0].id,
      approved: true,
      actorId: "esat_bey",
    });
    expect(councilDecision.ok).toBe(false);
    expect(orch.queue.get(queued.task.id).state).not.toBe("COMPLETED");
    orch.close();
  });

  it("replays a repeated council task through idempotency", () => {
    const { orch } = openOrch("e1-idem-");
    const first = orch.assignCouncilTask({
      title: "same-council",
      fromId: "pusat",
      assigneeId: "textile_ai",
      idempotencyKey: "council-same",
    });
    const second = orch.assignCouncilTask({
      title: "same-council",
      fromId: "pusat",
      assigneeId: "textile_ai",
      idempotencyKey: "council-same",
    });
    expect(first.ok).toBe(true);
    const ran = orch.tick({ limit: 1 });
    expect(ran.executed[0].status).toBe("COMPLETED");
    const replay = orch.assignCouncilTask({
      title: "same-council",
      fromId: "pusat",
      assigneeId: "textile_ai",
      idempotencyKey: "council-same",
    });
    expect(second.ok).toBe(false);
    expect(second.code).toBe("IDEMPOTENCY_IN_PROGRESS");
    expect(replay.duplicate).toBe(true);
    expect(replay.task.id).toBe(first.task.id);
    expect(orch.queue.list()).toHaveLength(1);
    orch.close();
  });

  it("keeps STOCK_BUY blocked and the sales lock closed", () => {
    const before = mainDbSnapshot();
    const { orch } = openOrch("e-stock-");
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
    const approved = orch.approvals.decide({
      id: queued.approval.id,
      approved: true,
      actorId: "human",
      session: issueHumanSession(),
    });
    expect(approved.ok).toBe(true);
    const ran = orch.tick({ limit: 1 });
    expect(buyStock().code).toBe("BLOCKED");
    expect(dispatch({ agentId: "stock_ai", kind: "STOCK_BUY", input: { humanApproved: true } }).code).toBe("BLOCKED");
    expect(ran.executed[0].status).not.toBe("COMPLETED");
    expect(orch.queue.get(queued.task.id).state).not.toBe("COMPLETED");
    expect(isSalesEnabled()).toBe(false);
    expect(readFileSync(path.resolve("render.yaml"), "utf8")).toMatch(/BUZZARD_SALES_ENABLED[\s\S]*value: "0"/);
    expect(mainDbSnapshot()).toEqual(before);
    orch.close();
  });
});
