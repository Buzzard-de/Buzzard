"use strict";

const { describe, it, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { createApprovalCenter, RISK } = require("./humanApproval");
const { createLocalCompletion } = require("./completion");
const { createOrchestrator } = require("./orchestrator");
const { createFinalWavePusat } = require("./finalWave");
const { issueLocalDryRunSession } = require("./sessionApproval");
const { resetSessionStore, closeSessionStore, lookupSession } = require("./sessionStore");
const { buyStock } = require("../buzzardNative/core/specialists/stockEngine");

process.env.BUZZARD_SALES_ENABLED = "0";
process.env.STOCK_BUY = "BLOCKED";

function tempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "buzzard-g08-session-approval-"));
}

function issueHumanSession(userId = "ops.lead.1", role = "human") {
  const issued = issueLocalDryRunSession({ userId, role });
  assert.equal(issued.ok, true);
  assert.equal(issued.live, false);
  assert.equal(issued.liveIdentity, false);
  return { sessionId: issued.sessionId, issued };
}

function pendingStatus(center, id) {
  return center.list().find((row) => row.id === id)?.status;
}

describe("Pusat G08 session-gated human approval", () => {
  let dir;
  let center;
  let local;
  let orch;
  let wave;

  before(() => {
    dir = tempDir();
    process.env.BUZZARD_G08_SESSION_STORE = path.join(dir, "g08-sessions.sqlite");
    resetSessionStore(process.env.BUZZARD_G08_SESSION_STORE);
    center = createApprovalCenter({ dbPath: path.join(dir, "approvals.sqlite") });
    local = createLocalCompletion({ dbPath: path.join(dir, "completion.sqlite") });
    orch = createOrchestrator({ dbPath: path.join(dir, "orch.sqlite") });
    wave = createFinalWavePusat({ dir: path.join(dir, "final-wave") });
  });

  beforeEach(() => {
    resetSessionStore(process.env.BUZZARD_G08_SESSION_STORE);
  });

  after(() => {
    if (center) center.close();
    if (local) local.close();
    if (orch) orch.close();
    if (wave) wave.close();
    closeSessionStore();
  });

  function submitCenter(taskId) {
    const held = center.submit({
      action: "CAPTURE_PAYMENT",
      requestedBy: "pricing_ai",
      risk: RISK.HIGH,
      taskId,
    });
    assert.equal(held.item.status, "WAITING_APPROVAL");
    return held.item.id;
  }

  it("1. No G08 session: RED", () => {
    const id = submitCenter("no-session");
    const denied = center.decide({
      id,
      approved: true,
      actorId: "human",
      humanActorId: "ops.lead.1",
    });
    assert.equal(denied.ok, false);
    assert.equal(pendingStatus(center, id), "WAITING_APPROVAL");

    const localReq = local.requestApproval({
      action: "CAPTURE_PAYMENT",
      requestedBy: "pricing_ai",
      risk: "HIGH",
      reason: "session required",
    });
    const localDenied = local.decideApproval({
      id: localReq.data.approval.id,
      approved: true,
      actorId: "human",
      humanActorId: "ops.lead.1",
    });
    assert.equal(localDenied.ok, false);
    assert.equal(local.pendingApprovals().data.some((row) => row.id === localReq.data.approval.id), true);

    const queued = orch.schedule({
      title: "no-session",
      assigneeId: "pricing_ai",
      ownerId: "pusat",
      kind: "PRICE_CALCULATE",
      needsApproval: true,
      risk: "HIGH",
    });
    const orchDenied = orch.approvals.decide({
      id: queued.approval.id,
      approved: true,
      actorId: "human",
      humanActorId: "ops.lead.1",
    });
    assert.equal(orchDenied.ok, false);
    assert.equal(orch.queue.get(queued.task.id).state, "BLOCKED_APPROVAL");
  });

  it("2. Fake authenticated: RED", () => {
    const id = submitCenter("fake-authenticated");
    const denied = center.decide({
      id,
      approved: true,
      actorId: "human",
      humanActorId: "ops.lead.1",
      session: {
        sessionId: "forged-authenticated",
        userId: "ops.lead.1",
        role: "human",
        authenticated: true,
      },
    });
    assert.equal(denied.ok, false);
    assert.equal(pendingStatus(center, id), "WAITING_APPROVAL");
    assert.notEqual(denied.live, true);
  });

  it("3. Fake signedIn: RED", () => {
    const id = submitCenter("fake-signedin");
    const denied = center.decide({
      id,
      approved: true,
      actorId: "human",
      humanActorId: "ops.lead.1",
      session: {
        sessionId: "forged-signedin",
        userId: "ops.lead.1",
        role: "human",
        signedIn: true,
      },
    });
    assert.equal(denied.ok, false);
    assert.equal(pendingStatus(center, id), "WAITING_APPROVAL");
  });

  it("4. Fake humanActorId: RED", () => {
    const id = submitCenter("fake-human-actor");
    const denied = center.decide({
      id,
      approved: true,
      actorId: "human",
      humanActorId: "ops.lead.1",
    });
    assert.equal(denied.ok, false);
    assert.equal(pendingStatus(center, id), "WAITING_APPROVAL");

    const localReq = local.requestApproval({
      action: "CAPTURE_PAYMENT",
      requestedBy: "pricing_ai",
      risk: "HIGH",
    });
    const localDenied = local.decideApproval({
      id: localReq.data.approval.id,
      approved: true,
      actorId: "operator",
      humanActorId: "ops.lead.1",
    });
    assert.equal(localDenied.ok, false);
  });

  it("5. skipSecurity: RED", () => {
    const { sessionId } = issueHumanSession();
    const id = submitCenter("skip-security");
    const denied = center.decide({
      id,
      approved: true,
      actorId: "human",
      session: { sessionId },
      skipSecurity: true,
    });
    assert.equal(denied.ok, false);
    assert.equal(denied.code, "SECURITY_CHECK_SKIPPED");
    assert.equal(pendingStatus(center, id), "WAITING_APPROVAL");

    const localReq = local.requestApproval({
      action: "CAPTURE_PAYMENT",
      requestedBy: "pricing_ai",
      risk: "HIGH",
    });
    const localDenied = local.decideApproval({
      id: localReq.data.approval.id,
      approved: true,
      session: { sessionId },
      skipSecurity: true,
    });
    assert.equal(localDenied.ok, false);
    assert.equal(localDenied.code, "SECURITY_CHECK_SKIPPED");

    const waveReq = wave.requestApproval({
      action: "CAPTURE_PAYMENT",
      requestedBy: "pricing_ai",
      risk: "HIGH",
      reason: "skip security stays red",
    });
    const waveDenied = wave.decideApproval({
      id: waveReq.approval.id,
      approved: true,
      session: { sessionId },
      skipSecurity: true,
    });
    assert.equal(waveDenied.ok, false);
    assert.equal(waveDenied.code, "SECURITY_CHECK_SKIPPED");
  });

  it("6. AI self-approval: RED", () => {
    const id = submitCenter("ai-self");
    const { sessionId } = issueHumanSession();
    const denied = center.decide({
      id,
      approved: true,
      actorId: "pricing_ai",
      humanActorId: "pricing_ai",
      session: { sessionId },
    });
    assert.equal(denied.ok, false);
    assert.equal(denied.code, "AI_SELF_APPROVAL_DENIED");
    assert.equal(pendingStatus(center, id), "WAITING_APPROVAL");

    const aiIssued = issueLocalDryRunSession({ userId: "pricing_ai", role: "human" });
    assert.equal(aiIssued.ok, false);
    assert.equal(aiIssued.code, "AI_SELF_APPROVAL_DENIED");

    const queued = orch.schedule({
      title: "ai-self",
      assigneeId: "pricing_ai",
      ownerId: "pusat",
      kind: "PRICE_CALCULATE",
      needsApproval: true,
    });
    const orchDenied = orch.approvals.decide({
      id: queued.approval.id,
      approved: true,
      actorId: "pricing_ai",
      session: { sessionId },
    });
    assert.equal(orchDenied.ok, false);
    assert.equal(orchDenied.code, "AI_SELF_APPROVAL_DENIED");
  });

  it("7. Invalid session: RED", () => {
    const id = submitCenter("invalid-session");
    const denied = center.decide({
      id,
      approved: true,
      actorId: "human",
      humanActorId: "ops.lead.1",
      session: { sessionId: "g08sess_does_not_exist" },
    });
    assert.equal(denied.ok, false);
    assert.equal(pendingStatus(center, id), "WAITING_APPROVAL");
    assert.equal(lookupSession("g08sess_does_not_exist"), null);
  });

  it("8. Expired session: RED", () => {
    const issued = issueLocalDryRunSession({ userId: "ops.lead.1", role: "human", ttlMs: -1000 });
    assert.equal(issued.ok, true);
    const record = lookupSession(issued.sessionId);
    assert.equal(record.valid, false);
    assert.equal(record.reason, "SESSION_EXPIRED");

    const id = submitCenter("expired-session");
    const denied = center.decide({
      id,
      approved: true,
      actorId: "human",
      session: { sessionId: issued.sessionId },
    });
    assert.equal(denied.ok, false);
    assert.equal(pendingStatus(center, id), "WAITING_APPROVAL");
  });

  it("9. Valid G08 session human approval: APPROVED", () => {
    const { sessionId } = issueHumanSession();
    const id = submitCenter("valid-session");
    const decided = center.decide({
      id,
      approved: true,
      actorId: "human",
      session: { sessionId },
    });
    assert.equal(decided.ok, true);
    assert.equal(decided.item.status, "APPROVED");
    assert.equal(decided.item.decided_by, "ops.lead.1");
    assert.equal(decided.live === true, false);

    const localReq = local.requestApproval({
      action: "CAPTURE_PAYMENT",
      requestedBy: "pricing_ai",
      risk: "HIGH",
    });
    const localDecided = local.decideApproval({
      id: localReq.data.approval.id,
      approved: true,
      session: { sessionId },
    });
    assert.equal(localDecided.ok, true);
    assert.equal(localDecided.code, "APPROVED");
    assert.equal(localDecided.live, false);

    const queued = orch.schedule({
      title: "valid-session",
      assigneeId: "pricing_ai",
      ownerId: "pusat",
      kind: "PRICE_CALCULATE",
      needsApproval: true,
      risk: "HIGH",
    });
    const orchDecided = orch.approvals.decide({
      id: queued.approval.id,
      approved: true,
      session: { sessionId },
    });
    assert.equal(orchDecided.ok, true);
    assert.equal(orchDecided.item.status, "APPROVED");
  });

  it("10. Valid dry-run session must not create LIVE identity", () => {
    const { sessionId, issued } = issueHumanSession();
    assert.equal(issued.live, false);
    assert.equal(issued.liveIdentity, false);
    assert.equal(issued.accessStatus, "EXTERNAL ACCESS REQUIRED");
    assert.equal(issued.dryRun, true);

    const id = submitCenter("dry-run-identity");
    const decided = center.decide({
      id,
      approved: true,
      session: { sessionId, authenticated: false, signedIn: false },
    });
    assert.equal(decided.ok, true);
    assert.equal(decided.item.status, "APPROVED");
    assert.notEqual(decided.live, true);
    assert.notEqual(decided.liveIdentity, true);
    if (Object.prototype.hasOwnProperty.call(decided, "live")) assert.equal(decided.live, false);
    if (Object.prototype.hasOwnProperty.call(decided, "liveIdentity")) assert.equal(decided.liveIdentity, false);

    const localReq = local.requestApproval({
      action: "READ",
      requestedBy: "pricing_ai",
      risk: "HIGH",
    });
    const localDecided = local.decideApproval({
      id: localReq.data.approval.id,
      approved: true,
      session: { sessionId },
    });
    assert.equal(localDecided.ok, true);
    assert.equal(localDecided.live, false);
    assert.equal(localDecided.dryRun, true);
    assert.notEqual(localDecided.liveIdentity, true);
  });

  it("11. Session forwarded from finalWave to orchestrator", () => {
    const { sessionId } = issueHumanSession();
    const requested = wave.requestApproval({
      action: "CAPTURE_PAYMENT",
      requestedBy: "pricing_ai",
      risk: "HIGH",
      reason: "finalWave must forward the G08 session",
    });
    assert.equal(requested.ok, true);
    const approvalId = requested.approval.id;

    const nameOnly = wave.decideApproval({
      id: approvalId,
      approved: true,
      actorId: "human",
      humanActorId: "ops.lead.1",
    });
    assert.equal(nameOnly.ok, false);

    const decided = wave.decideApproval({
      id: approvalId,
      approved: true,
      session: { sessionId },
    });
    assert.equal(decided.ok, true);
    assert.equal(decided.live, false);
    assert.equal(decided.signedIn, true);
    assert.equal(decided.sessionId, sessionId);
    const pending = wave.pendingApprovals();
    assert.equal((pending.data || []).some((row) => row.id === approvalId), false);
  });

  it("12. Existing Pusat regression locks stay closed", () => {
    assert.equal(process.env.BUZZARD_SALES_ENABLED, "0");
    assert.equal(process.env.STOCK_BUY, "BLOCKED");
    assert.equal(buyStock().code, "BLOCKED");
    assert.equal(buyStock().purchased, false);
    assert.equal(String(process.env.BUZZARD_G08_SESSION_STORE).startsWith(os.tmpdir()), true);
    assert.equal(String(center.dbPath).startsWith(os.tmpdir()), true);
    assert.equal(String(local.dbPath).startsWith(os.tmpdir()), true);
  });
});
