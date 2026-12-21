import { createRequire } from "node:module";
import { existsSync, mkdtempSync, rmSync, symlinkSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const Database = require("better-sqlite3");
const { createMemoryStore } = require("../lib/pusat/memory.js");
const { createMeetingService } = require("../lib/pusat/meetings.js");
const { createApprovalCenter, RISK } = require("../lib/pusat/humanApproval.js");
const { createCategoryExperts } = require("../lib/pusat/categoryExperts.js");
const { buyStock } = require("../lib/buzzardNative/core/specialists/stockEngine.js");
const { issueLocalDryRunSession } = require("../lib/pusat/sessionApproval.js");
const { resetSessionStore, closeSessionStore } = require("../lib/pusat/sessionStore.js");

process.env.BUZZARD_SALES_ENABLED = "0";
process.env.STOCK_BUY = "BLOCKED";

const dirs = [];

function tempDir(prefix) {
  const dir = mkdtempSync(path.join(os.tmpdir(), prefix));
  dirs.push(dir);
  return dir;
}

function tableNames(dbPath) {
  if (!existsSync(dbPath)) return [];
  const db = new Database(dbPath, { readonly: true, fileMustExist: true });
  const names = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name").all().map((row) => row.name);
  db.close();
  return names;
}

function prepareSessionStore(prefix) {
  const dir = tempDir(prefix);
  process.env.BUZZARD_G08_SESSION_STORE = path.join(dir, "g08-sessions.sqlite");
  resetSessionStore(process.env.BUZZARD_G08_SESSION_STORE);
  return dir;
}

function issueHumanSession(userId = "ops.lead.1") {
  const issued = issueLocalDryRunSession({ userId, role: "human" });
  expect(issued.ok).toBe(true);
  expect(issued.live).toBe(false);
  return { sessionId: issued.sessionId };
}

afterEach(() => {
  closeSessionStore();
  while (dirs.length) rmSync(dirs.pop(), { recursive: true, force: true });
});

describe("Pusat group B memory, meetings, and human approval", () => {
  it("writes and reads personal memory only for the owner", () => {
    const memory = createMemoryStore({ dbPath: path.join(tempDir("b-mem-"), "memory.sqlite") });
    const written = memory.putPersonal("textile_ai", { key: "fabric", value: "denim notes" });
    expect(written.key).toBe("fabric");
    expect(memory.getPersonal("textile_ai", "electronics_ai").code).toBe("PERSONAL_MEMORY_DENIED");
    const owned = memory.getPersonal("textile_ai", "textile_ai");
    expect(owned.ok).toBe(true);
    expect(owned.records[0].value).toBe("denim notes");
  });

  it("creates a meeting and records minutes", () => {
    const meetings = createMeetingService({ dbPath: path.join(tempDir("b-meet-"), "meetings.sqlite") });
    const opened = meetings.openDaily({ participantIds: ["pusat", "dogu_bey", "textile_ai"] });
    expect(opened.ok).toBe(true);
    expect(meetings.report({ meetingId: opened.meeting.id, speakerId: "textile_ai", summary: "No new SKUs" }).ok).toBe(true);
    expect(meetings.decide({ meetingId: opened.meeting.id, text: "Keep research local" }).ok).toBe(true);
    const closed = meetings.close({ meetingId: opened.meeting.id });
    expect(closed.ok).toBe(true);
    expect(closed.minutes.reports).toHaveLength(1);
    expect(closed.minutes.decisions[0].text).toBe("Keep research local");
    expect(meetings.get(opened.meeting.id).status).toBe("CLOSED");
  });

  it("creates a human approval and accepts only a human or operator decision", () => {
    prepareSessionStore("apr-ok-g08-");
    const center = createApprovalCenter({ dbPath: path.join(tempDir("apr-ok-"), "approvals.sqlite") });
    const held = center.submit({
      action: "READ",
      requestedBy: "pricing_ai",
      risk: RISK.LOW,
      taskId: "read-1",
    });
    expect(held.item.status).toBe("WAITING_APPROVAL");
    const nameOnly = center.decide({ id: held.item.id, approved: true, actorId: "human", humanActorId: "ops.lead.1" });
    expect(nameOnly.ok).toBe(false);
    expect(center.pending()).toHaveLength(1);
    const decided = center.decide({
      id: held.item.id,
      approved: true,
      actorId: "human",
      session: issueHumanSession(),
    });
    expect(decided.ok).toBe(true);
    expect(decided.item.status).toBe("APPROVED");
    expect(decided.item.decided_by).toBe("ops.lead.1");
    center.close();
  });

  it("rejects an unauthorized AI approval decision", () => {
    const center = createApprovalCenter({ dbPath: path.join(tempDir("apr-ai-"), "approvals.sqlite") });
    const held = center.submit({
      action: "CAPTURE_PAYMENT",
      requestedBy: "pricing_ai",
      risk: RISK.HIGH,
      taskId: "pay-1",
    });
    expect(held.item.status).toBe("WAITING_APPROVAL");
    expect(center.decide({ id: held.item.id, approved: true, actorId: "pricing_ai" }).code).toBe("AI_SELF_APPROVAL_DENIED");
    expect(center.decide({ id: held.item.id, approved: true, actorId: "esat_bey" }).code).toBe("AI_SELF_APPROVAL_DENIED");
    expect(center.pending()).toHaveLength(1);
    center.close();
  });

  it("rejects high-risk work without a real human or operator approval", () => {
    const center = createApprovalCenter({ dbPath: path.join(tempDir("apr-high-"), "approvals.sqlite") });
    const payment = center.submit({ action: "LIVE_PAYMENT", requestedBy: "finance_ai", risk: RISK.CRITICAL });
    const purchase = center.submit({ action: "STOCK_BUY", requestedBy: "operator@example.invalid", risk: RISK.LOW });
    expect(payment.item.status).toBe("WAITING_APPROVAL");
    expect(payment.item.auto).toBeUndefined();
    expect(purchase.item.status).toBe("WAITING_APPROVAL");
    expect(purchase.item.auto).toBeUndefined();
    expect(center.decide({ id: payment.item.id, approved: true, actorId: "pusat" }).code).toBe("AI_SELF_APPROVAL_DENIED");
    expect(buyStock().code).toBe("BLOCKED");
    center.close();
  });

  it("keeps the approval database separate from the main Buzzard database", () => {
    const dir = tempDir("apr-iso-");
    const approvalDb = path.join(dir, "approvals.sqlite");
    const mainDb = path.resolve("server/data/buzzard.db");
    const catalogPresent = existsSync(mainDb);
    const before = tableNames(mainDb);
    const center = createApprovalCenter({ dbPath: approvalDb });
    center.submit({ action: "READ", requestedBy: "pricing_ai", risk: RISK.HIGH, taskId: "iso-1" });
    center.close();
    expect(tableNames(approvalDb)).toContain("orch_approvals");
    expect(tableNames(mainDb)).toEqual(before);
    expect(tableNames(mainDb)).not.toContain("orch_approvals");
    expect(existsSync(mainDb)).toBe(catalogPresent);
    expect(() => createApprovalCenter({ dbPath: mainDb })).toThrow(/APPROVAL_DB_ISOLATION_BLOCKED/);
    if (catalogPresent) {
      const linkPath = path.join(dir, "linked-approvals.sqlite");
      symlinkSync(mainDb, linkPath);
      expect(() => createApprovalCenter({ dbPath: linkPath })).toThrow(/APPROVAL_DB_ISOLATION_BLOCKED/);
    }
    expect(tableNames(mainDb)).toEqual(before);
    expect(existsSync(mainDb)).toBe(catalogPresent);
  });

  it("routes category experts to the matching master code", () => {
    const experts = createCategoryExperts({ dbPath: path.join(tempDir("b-expert-"), "experts.sqlite") });
    expect(experts.treePreserved).toBe(true);
    expect(experts.treeCount).toBe(48);
    expect(experts.hubCount).toBe(3);
    expect(experts.expertForCode("bz.01").id).toBe("automotive_ai");
    expect(experts.expertForCode("bz.17").id).toBe("textile_ai");
    expect(experts.expertForCode("bz.04").id).toBe("construction_ai");
    expect(experts.expertForCode("bz.37").id).toBe("agriculture_ai");
    expect(experts.expertForCode("bz.12").id).toBe("electronics_ai");
    expect(experts.expertForCode("bz.99")).toBeNull();
    const remembered = experts.remember({ expertId: "automotive_ai", key: "note", taskId: "task-b-expert", value: "brake pads" });
    expect(remembered.ok).toBe(true);
    expect(experts.memory.getPersonal("automotive_ai", "textile_ai").code).toBe("PERSONAL_MEMORY_DENIED");
  });
});
