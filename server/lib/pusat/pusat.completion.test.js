"use strict";

const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { createLocalCompletion } = require("./completion");
const { createCommunicationBus } = require("./communication");
const { assertTempDurablePath } = require("./isolation");
const { issueLocalDryRunSession } = require("./sessionApproval");
const { resetSessionStore, closeSessionStore } = require("./sessionStore");

process.env.BUZZARD_SALES_ENABLED = "0";
process.env.STOCK_BUY = "BLOCKED";

function tempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "buzzard-g08-pusat-"));
}

function issueHumanSession(userId = "ops.lead.1") {
  const issued = issueLocalDryRunSession({ userId, role: "human" });
  assert.equal(issued.ok, true);
  assert.equal(issued.live, false);
  return { sessionId: issued.sessionId };
}

describe("Pusat local completion", () => {
  let dir;
  let dbPath;
  let local;

  before(() => {
    dir = tempDir();
    dbPath = path.join(dir, "orch.sqlite");
    process.env.BUZZARD_G08_SESSION_STORE = path.join(dir, "g08-sessions.sqlite");
    resetSessionStore(process.env.BUZZARD_G08_SESSION_STORE);
    local = createLocalCompletion({ dbPath });
  });

  after(() => {
    if (local) local.close();
    closeSessionStore();
  });

  it("refuses protected catalog paths and worktree durable files", () => {
    assert.throws(() => assertTempDurablePath("/workspace/server/data/buzzard.db"), /DURABLE_PATH_BLOCKED/);
    assert.throws(() => assertTempDurablePath(path.join(__dirname, "orch.sqlite")), /DURABLE_PATH_BLOCKED/);
    assert.throws(() => createLocalCompletion({ dbPath: "/tmp/buzzard-safe-forward-c293/server/data/buzzard.db" }), /DURABLE_PATH_BLOCKED|PRODUCTION_DB_LOCKED/);
  });

  it("orchestrates a local THINK task in dry-run and keeps stock buy blocked", () => {
    const ran = local.orchestrate({ title: "think", assigneeId: "pusat", kind: "THINK" });
    assert.equal(ran.ok, true);
    assert.equal(ran.live, false);
    assert.equal(ran.dryRun, true);
    assert.equal(ran.data.ran.executed[0].status, "COMPLETED");

    const buy = local.orchestrate({ title: "buy", assigneeId: "stock_ai", kind: "STOCK_BUY" });
    assert.equal(buy.live, false);
    assert.equal(buy.data.ran.executed[0].status, "FAILED");
    assert.equal(buy.data.ran.executed[0].result.code, "BLOCKED");
    assert.equal(buy.data.purchased, false);
  });

  it("records AI communication and central memory on temp files", () => {
    const sent = local.communicate({
      from: "pusat",
      to: "pricing_ai",
      body: "Need a dry-run price check",
      correlationId: "corr-g08-js",
    });
    assert.equal(sent.ok, true);
    assert.equal(sent.live, false);
    const inbox = local.inbox("pricing_ai");
    assert.equal(inbox.ok, true);
    assert.equal(inbox.data.length >= 1, true);

    const stored = local.remember({ ownerId: "pusat", key: "note-1", value: { sku: "BZ-1", password: "hidden" } });
    assert.equal(stored.ok, true);
    const recalled = local.recall({ ownerId: "pusat", requesterId: "pusat", key: "note-1" });
    assert.equal(recalled.ok, true);
    assert.equal(recalled.data.records[0].value.password, "[redacted]");
    const denied = local.recall({ ownerId: "pusat", requesterId: "pricing_ai" });
    assert.equal(denied.ok, false);
    assert.equal(denied.code, "PERSONAL_MEMORY_DENIED");
  });

  it("keeps high-risk approval pending until a human identity is present", () => {
    const requested = local.requestApproval({
      action: "CAPTURE_PAYMENT",
      requestedBy: "pricing_ai",
      risk: "HIGH",
      reason: "AI cannot capture payment",
    });
    assert.equal(requested.ok, true);
    assert.equal(requested.code, "WAITING_FOR_HUMAN_APPROVAL");
    const approvalId = requested.data.approval.id;
    assert.equal(local.pendingApprovals().data.length >= 1, true);

    const aiDenied = local.decideApproval({
      id: approvalId,
      approved: true,
      actorId: "pricing_ai",
    });
    assert.equal(aiDenied.ok, false);
    assert.equal(aiDenied.code, "AI_SELF_APPROVAL_DENIED");

    const roleOnly = local.decideApproval({
      id: approvalId,
      approved: true,
      actorId: "human",
    });
    assert.equal(roleOnly.ok, false);
    assert.equal(roleOnly.code, "NEEDS HUMAN APPROVAL");
    assert.equal(local.pendingApprovals().data.some((row) => row.id === approvalId), true);

    const nameOnly = local.decideApproval({
      id: approvalId,
      approved: true,
      actorId: "human",
      humanActorId: "ops.lead.1",
    });
    assert.equal(nameOnly.ok, false);
    assert.equal(local.pendingApprovals().data.some((row) => row.id === approvalId), true);

    const human = local.decideApproval({
      id: approvalId,
      approved: true,
      actorId: "human",
      session: issueHumanSession(),
    });
    assert.equal(human.ok, true);
    assert.equal(human.live, false);
  });

  it("records exceptions and produces a local report without live claims", () => {
    const recorded = local.recordException({
      taskId: "task-report-1",
      code: "SALES_LOCKED",
      message: "Sales remain locked",
      severity: "HIGH",
    });
    assert.equal(recorded.ok, true);
    const listed = local.listExceptions({ status: "OPEN" });
    assert.equal(listed.ok, true);
    assert.equal(listed.data.length >= 1, true);

    const report = local.report();
    assert.equal(report.ok, true);
    assert.equal(report.live, false);
    assert.equal(report.dryRun, true);
    assert.equal(report.data.live, false);
    assert.equal(report.data.stockBuy, "BLOCKED");
    assert.equal(report.data.hostedFactory, false);
    assert.equal(report.data.memory.mainCatalogOpened, false);
    assert.equal(String(local.dbPath).startsWith(os.tmpdir()), true);
    assert.equal(path.basename(local.dbPath), "orch.sqlite");
  });
});

describe("Pusat communication isolation", () => {
  it("writes messages only to a temp JSON file", () => {
    const filePath = path.join(tempDir(), "comms.json");
    const bus = createCommunicationBus({ filePath });
    const sent = bus.send({ from: "sinan_bey", to: "pusat", body: "local status" });
    assert.equal(sent.ok, true);
    assert.equal(fs.existsSync(filePath), true);
    bus.close();
  });
});
