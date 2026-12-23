/**
 * Human Approval Center — persists through the durable queue when a dbPath is given.
 * High-risk actions never auto-approve.
 * The approval database stays separate from the main Buzzard catalog database.
 */
const { createDurableTaskQueue } = require("./durableTaskQueue");
const { MEMBERS } = require("./council");
const fs = require("fs");
const os = require("os");
const path = require("path");

const RISK = Object.freeze({
  LOW: "LOW",
  MEDIUM: "MEDIUM",
  HIGH: "HIGH",
  CRITICAL: "CRITICAL",
});

const SAFE_LOW_RISK_ACTIONS = Object.freeze(["READ", "THINK", "REPORT", "MEMORY_READ", "MEETING_NOTE"]);
const COMMERCIAL_ACTION = /\b(PAYMENT|ORDER|STOCK_BUY|PURCHASE|SUPPLIER|CAPTURE|REFUND|TRANSFER|SALES|CHECKOUT|PAY)\b/i;

function canonicalPath(input) {
  const raw = String(input || "").trim();
  if (!raw) return { ok: false, reason: "EMPTY_PATH" };
  const resolved = path.resolve(raw);
  const missing = [];
  let current = resolved;
  while (!fs.existsSync(current)) {
    const parent = path.dirname(current);
    if (parent === current) break;
    missing.unshift(path.basename(current));
    current = parent;
  }
  try {
    const realBase = fs.realpathSync(current);
    return { ok: true, path: missing.length ? path.join(realBase, ...missing) : realBase, resolved };
  } catch {
    return { ok: false, reason: "REALPATH_UNVERIFIED" };
  }
}

function forbiddenName(filePath) {
  const base = path.basename(String(filePath || ""));
  return base === "buzzard.db" || base.startsWith("buzzard_guardian");
}

function underVarData(filePath) {
  const value = String(filePath || "");
  return value === "/var/data" || value.startsWith("/var/data/");
}

function sameExistingFile(left, right) {
  try {
    if (!left || !right || !fs.existsSync(left) || !fs.existsSync(right)) return false;
    const a = fs.statSync(left);
    const b = fs.statSync(right);
    return a.dev === b.dev && a.ino === b.ino;
  } catch {
    return null;
  }
}

function protectedDatabasePaths() {
  const paths = [path.resolve(__dirname, "..", "..", "data", "buzzard.db")];
  const configured = String(process.env.BUZZARD_DB_PATH || "").trim();
  if (configured) paths.push(configured);
  return paths;
}

function assertIsolatedApprovalPath(dbPath) {
  const candidate = canonicalPath(dbPath);
  if (!candidate.ok) {
    const err = new Error("APPROVAL_DB_ISOLATION_BLOCKED");
    err.code = "APPROVAL_DB_ISOLATION_BLOCKED";
    err.reason = candidate.reason;
    throw err;
  }
  if (
    [dbPath, candidate.resolved, candidate.path].some((item) => forbiddenName(item)) ||
    underVarData(candidate.path) ||
    underVarData(candidate.resolved)
  ) {
    const err = new Error("APPROVAL_DB_ISOLATION_BLOCKED");
    err.code = "APPROVAL_DB_ISOLATION_BLOCKED";
    err.reason = "FORBIDDEN_PATH";
    throw err;
  }
  for (const protectedPath of protectedDatabasePaths()) {
    const protectedCanonical = canonicalPath(protectedPath);
    if (!protectedCanonical.ok) {
      const err = new Error("APPROVAL_DB_ISOLATION_BLOCKED");
      err.code = "APPROVAL_DB_ISOLATION_BLOCKED";
      err.reason = "MAIN_DB_UNVERIFIED";
      throw err;
    }
    if (
      candidate.path === protectedCanonical.path ||
      candidate.resolved === protectedCanonical.resolved ||
      sameExistingFile(candidate.path, protectedCanonical.path) === true ||
      sameExistingFile(candidate.path, protectedCanonical.path) === null
    ) {
      const err = new Error("APPROVAL_DB_ISOLATION_BLOCKED");
      err.code = "APPROVAL_DB_ISOLATION_BLOCKED";
      err.reason = "MAIN_DB_PATH";
      throw err;
    }
  }
  return candidate.path;
}

function isAiActor(actorId) {
  const { ids } = require("../buzzardNative/core/identityRegistry");
  const { isAiIdentity } = require("../identity/canonicalRegistry");
  if (!actorId) return false;
  if (isAiIdentity(actorId)) return true;
  if (ids().includes(actorId)) return true;
  return MEMBERS.some((member) => member.id === actorId);
}

function isSafeLowRiskAction(action) {
  const value = String(action || "").trim().toUpperCase();
  if (!value || COMMERCIAL_ACTION.test(value)) return false;
  return SAFE_LOW_RISK_ACTIONS.includes(value);
}

function createApprovalCenter({ dbPath } = {}) {
  const resolved = assertIsolatedApprovalPath(dbPath || path.join(os.tmpdir(), "buzzard-approvals.sqlite"));
  const queue = createDurableTaskQueue({ dbPath: resolved });

  function submit({ action, requestedBy, reason, risk = RISK.HIGH, payload = {}, taskId = "standalone" } = {}) {
    const agentAsked = isAiActor(requestedBy);
    if (risk === RISK.LOW && !agentAsked && isSafeLowRiskAction(action)) {
      return {
        ok: true,
        item: {
          status: "APPROVED",
          risk,
          decidedBy: "policy:low-risk",
          auto: true,
          action,
        },
      };
    }
    return queue.submitApproval({
      taskId: payload.taskId || taskId,
      action,
      requestedBy,
      reason,
      risk,
      payload,
    });
  }

  function decide({
    id,
    approved,
    actorId,
    humanActorId,
    session,
    skipSecurity,
    securitySkipped,
    bypassSecurity,
  } = {}) {
    if (skipSecurity === true || securitySkipped === true || bypassSecurity === true) {
      return { ok: false, code: "SECURITY_CHECK_SKIPPED" };
    }
    let verifySessionApprover;
    try {
      require("./sessionStore");
      ({ verifySessionApprover } = require("./sessionApproval"));
    } catch {
      return { ok: false, code: "SESSION_NOT_VERIFIED", reason: "SESSION_GATE_UNAVAILABLE" };
    }
    if (typeof verifySessionApprover !== "function") {
      return { ok: false, code: "SESSION_NOT_VERIFIED", reason: "SESSION_GATE_UNAVAILABLE" };
    }
    if (isAiActor(actorId) || isAiActor(humanActorId)) {
      return { ok: false, code: "AI_SELF_APPROVAL_DENIED" };
    }
    const pendingItem = queue.getApproval(id);
    const verified = verifySessionApprover({
      session,
      actorId,
      humanActorId,
      requestedBy: pendingItem?.requested_by,
    });
    if (!verified.ok) return verified;
    if (isAiActor(verified.humanActorId) || isAiActor(verified.actorId)) {
      return { ok: false, code: "AI_SELF_APPROVAL_DENIED" };
    }
    return queue.decideApproval({
      id,
      approved,
      actorId: verified.actorId,
      humanActorId: verified.humanActorId,
      session: { sessionId: verified.sessionId },
    });
  }

  function pending() {
    return queue.listApprovals({ status: "WAITING_APPROVAL" });
  }

  return {
    submit,
    decide,
    pending,
    list: () => queue.listApprovals(),
    close: () => queue.close(),
    dbPath: resolved,
    RISK,
  };
}

module.exports = { createApprovalCenter, RISK, SAFE_LOW_RISK_ACTIONS };
