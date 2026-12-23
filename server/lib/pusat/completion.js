/**
 * Local Pusat completion facade.
 * Wires central orchestration, tasks, communication, memory, human approval,
 * exceptions, and reporting on temp durable files only.
 * Does not open the main Buzzard catalog and never marks work LIVE.
 */
const path = require("path");
const { createOrchestrator } = require("./orchestrator");
const { createCommunicationBus } = require("./communication");
const { assertTempDurablePath } = require("./isolation");
const { pusatOk, pusatFail } = require("./result");
const { isSalesEnabled } = require("../salesMode");

const COMMERCIAL_KIND = /\b(PAYMENT|ORDER|STOCK_BUY|PURCHASE|SUPPLIER|CAPTURE|REFUND|TRANSFER|SALES|CHECKOUT|PAY)\b/i;

function sibling(dbPath, suffix) {
  return `${dbPath}.${suffix}`;
}

function createLocalCompletion({ dbPath } = {}) {
  const resolved = assertTempDurablePath(dbPath);
  const orch = createOrchestrator({ dbPath: resolved });
  const comms = createCommunicationBus({ filePath: sibling(resolved, "comms.json") });

  function wrap(result, fallbackCode) {
    if (result && result.ok === false) {
      return pusatFail(result.code || fallbackCode || "FAILED", result.error || result.reason || result.code || fallbackCode, result);
    }
    return pusatOk(result, (result && result.code) || "OK");
  }

  function orchestrate(spec = {}) {
    if (isSalesEnabled()) {
      return pusatFail("SALES_LOCKED", "Sales remain locked in this wave");
    }
    const kind = spec.kind || "THINK";
    if (COMMERCIAL_KIND.test(kind) && kind !== "STOCK_BUY") {
      return pusatFail("COMMERCIAL_ACTION_BLOCKED", "Commercial writes stay blocked", { kind, live: false });
    }
    const queued = orch.schedule({
      title: spec.title || `local-${kind}`,
      assigneeId: spec.assigneeId || "pusat",
      ownerId: spec.ownerId || "pusat",
      kind,
      input: spec.input || {},
      priority: spec.priority || "P2",
      needsApproval: Boolean(spec.needsApproval),
      idempotencyKey: spec.idempotencyKey || null,
    });
    if (!queued.ok) return wrap(queued, "SCHEDULE_FAILED");
    if (spec.needsApproval) {
      return pusatOk(
        {
          queued,
          pendingApprovals: orch.approvals.pending(),
          live: false,
        },
        "WAITING_FOR_HUMAN_APPROVAL"
      );
    }
    const ran = orch.tick({ limit: spec.limit || 1 });
    return pusatOk({ queued, ran, live: false, purchased: false }, "ORCHESTRATED");
  }

  function tick(options = {}) {
    const ran = orch.tick({ limit: Number(options.limit) || 1, workerId: options.workerId || "pusat-worker" });
    return pusatOk({ ...ran, live: false }, "TICK");
  }

  function communicate(input) {
    return comms.send(input);
  }

  function inbox(agentId) {
    return comms.inbox(agentId);
  }

  function remember({ ownerId = "pusat", key, value, taskId } = {}) {
    try {
      const entry = orch.memory.putPersonal(ownerId, { key, value, taskId });
      return pusatOk(entry, "MEMORY_STORED");
    } catch (error) {
      return pusatFail(error.code || "MEMORY_WRITE_FAILED", error.message || "MEMORY_WRITE_FAILED");
    }
  }

  function recall({ ownerId = "pusat", requesterId = "pusat", key } = {}) {
    const result = orch.memory.getPersonal(ownerId, requesterId);
    if (!result.ok) return pusatFail(result.code || "PERSONAL_MEMORY_DENIED", result.code);
    const records = key ? result.records.filter((row) => row.key === key) : result.records;
    return pusatOk({ records }, "MEMORY_READ");
  }

  function share(input) {
    const result = orch.memory.putShared(input);
    if (!result.ok) return pusatFail(result.code || "SHARE_DENIED", result.code);
    return pusatOk(result.entry, "MEMORY_SHARED");
  }

  function requestApproval(input = {}) {
    let taskId = input.taskId || null;
    let approval = null;
    if (!taskId) {
      const queued = orch.schedule({
        title: input.title || "human-approval",
        assigneeId: input.assigneeId || "pusat",
        ownerId: "pusat",
        kind: input.action || "THINK",
        needsApproval: true,
        risk: input.risk || "HIGH",
        requestedBy: input.requestedBy || "pusat",
        reason: input.reason || "human review",
        input: input.payload || {},
      });
      if (!queued.ok) return wrap(queued, "APPROVAL_SUBMIT_FAILED");
      taskId = queued.task.id;
      approval = queued.approval;
    } else {
      const submitted = orch.approvals.submit({
        action: input.action || "REVIEW",
        requestedBy: input.requestedBy || "pusat",
        reason: input.reason || "human review",
        risk: input.risk || "HIGH",
        payload: { ...(input.payload || {}), taskId },
        taskId,
      });
      if (submitted.ok === false) return wrap(submitted, "APPROVAL_SUBMIT_FAILED");
      approval = submitted.item || submitted;
    }
    if (approval && approval.status === "APPROVED" && approval.auto) {
      return pusatFail("HIGH_RISK_AUTO_APPROVAL_BLOCKED", "High-risk actions stay pending until a human approver is identified", approval);
    }
    return pusatOk({ taskId, approval, pending: orch.approvals.pending() }, "WAITING_FOR_HUMAN_APPROVAL");
  }

  function decideApproval(input = {}) {
    if (input.skipSecurity === true || input.securitySkipped === true || input.bypassSecurity === true) {
      return pusatFail("SECURITY_CHECK_SKIPPED", "SECURITY_CHECK_SKIPPED", {
        pending: true,
        approvalId: input.id,
      });
    }
    let verifySessionApprover;
    try {
      require("./sessionStore");
      ({ verifySessionApprover } = require("./sessionApproval"));
    } catch {
      return pusatFail("SESSION_NOT_VERIFIED", "SESSION_GATE_UNAVAILABLE", {
        pending: true,
        approvalId: input.id,
        reason: "SESSION_GATE_UNAVAILABLE",
      });
    }
    if (typeof verifySessionApprover !== "function") {
      return pusatFail("SESSION_NOT_VERIFIED", "SESSION_GATE_UNAVAILABLE", {
        pending: true,
        approvalId: input.id,
        reason: "SESSION_GATE_UNAVAILABLE",
      });
    }
    let preview = null;
    try {
      preview = orch.approvals.list().find((entry) => entry.id === input.id) || null;
    } catch (error) {
      return pusatFail("APPROVAL_DB_BLOCKED", error && error.message ? error.message : "APPROVAL_UNAVAILABLE");
    }
    const verified = verifySessionApprover({
      session: input.session,
      actorId: input.actorId,
      humanActorId: input.humanActorId,
      requestedBy: preview?.requested_by || input.requestedBy,
    });
    if (!verified.ok) {
      return pusatFail(verified.code || "SESSION_NOT_VERIFIED", verified.code || "SESSION_NOT_VERIFIED", {
        pending: true,
        approvalId: input.id,
        reason: verified.reason || verified.code,
      });
    }
    const decided = orch.approvals.decide({
      id: input.id,
      approved: Boolean(input.approved),
      actorId: verified.actorId,
      humanActorId: verified.humanActorId,
      session: { sessionId: verified.sessionId },
      skipSecurity: input.skipSecurity,
      securitySkipped: input.securitySkipped,
      bypassSecurity: input.bypassSecurity,
    });
    if (!decided.ok) return wrap(decided, decided.code || "APPROVAL_DENIED");
    return pusatOk(decided, input.approved ? "APPROVED" : "REJECTED");
  }

  function pendingApprovals() {
    return pusatOk(orch.approvals.pending(), "PENDING_APPROVALS");
  }

  function recordException(input = {}) {
    const recorded = orch.exceptions.emit({
      taskId: input.taskId,
      type: input.type || input.code || "EXCEPTION",
      code: input.code || "EXCEPTION",
      severity: input.severity || "HIGH",
      message: input.message || input.code || "EXCEPTION",
      details: input.details || {},
    });
    if (!recorded.ok) return wrap(recorded, "EXCEPTION_PERSIST_FAILED");
    return pusatOk(recorded.item, "EXCEPTION_RECORDED");
  }

  function listExceptions(filter = {}) {
    return pusatOk(orch.exceptions.list(filter), "EXCEPTIONS");
  }

  function report() {
    const status = orch.status();
    const daily = orch.dailyReport();
    const exceptions = orch.exceptions.list();
    return pusatOk(
      {
        generatedAt: new Date().toISOString(),
        live: false,
        dryRun: true,
        hostedFactory: false,
        salesEnabled: isSalesEnabled(),
        stockBuy: "BLOCKED",
        status,
        daily,
        pendingApprovals: orch.approvals.pending().length,
        exceptions: {
          total: exceptions.length,
          open: exceptions.filter((row) => row.status === "OPEN").length,
        },
        communication: { messages: comms.list().length },
        memory: {
          dbPath: status.memoryDbPath,
          durable: status.memoryDurable === true,
          mainCatalogOpened: false,
        },
      },
      "REPORT"
    );
  }

  function status() {
    return pusatOk(
      {
        ...orch.status(),
        communicationPath: comms.filePath,
        live: false,
        dryRun: true,
        hostedFactory: false,
      },
      "STATUS"
    );
  }

  function close() {
    comms.close();
    orch.close();
  }

  return {
    dbPath: resolved,
    orchestrate,
    tick,
    communicate,
    inbox,
    remember,
    recall,
    share,
    requestApproval,
    decideApproval,
    pendingApprovals,
    recordException,
    listExceptions,
    report,
    status,
    close,
    live: false,
    dryRun: true,
    hostedFactory: false,
  };
}

module.exports = { createLocalCompletion };
