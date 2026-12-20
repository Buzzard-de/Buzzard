/**
 * Wave-2 human approval session gate.
 * A name string is not a signed-in session. AI actors cannot approve.
 * Missing session auth is labeled NEEDS HUMAN APPROVAL.
 */
const { isAiIdentity } = require("../identity/canonicalRegistry");

const HUMAN_ROLES = Object.freeze(["human", "operator", "admin", "administrator"]);
const NEEDS_HUMAN_APPROVAL = "NEEDS HUMAN APPROVAL";

function asObject(value) {
  return value && typeof value === "object" && !Array.isArray(value) ? value : null;
}

function verifySignedInSession(session) {
  if (typeof session === "string") {
    return {
      ok: false,
      code: NEEDS_HUMAN_APPROVAL,
      label: NEEDS_HUMAN_APPROVAL,
      reason: "NAME_STRING_IS_NOT_A_SESSION",
    };
  }
  const row = asObject(session);
  if (!row) {
    return {
      ok: false,
      code: NEEDS_HUMAN_APPROVAL,
      label: NEEDS_HUMAN_APPROVAL,
      reason: "SESSION_AUTH_ABSENT",
    };
  }
  const sessionId = String(row.sessionId || row.token || row.sid || "").trim();
  const userId = String(row.userId || row.id || "").trim();
  const authenticated = row.authenticated === true || row.signedIn === true;
  if (!sessionId || !userId || !authenticated) {
    return {
      ok: false,
      code: NEEDS_HUMAN_APPROVAL,
      label: NEEDS_HUMAN_APPROVAL,
      reason: "SESSION_AUTH_ABSENT",
    };
  }
  if (isAiIdentity(userId) || isAiIdentity(row.email) || isAiIdentity(row.name) || isAiIdentity(row.actorId)) {
    return { ok: false, code: "AI_SELF_APPROVAL_DENIED", label: NEEDS_HUMAN_APPROVAL, reason: "AI_ACTOR" };
  }
  const role = String(row.role || "human").trim().toLowerCase();
  if (isAiIdentity(role)) {
    return { ok: false, code: "AI_SELF_APPROVAL_DENIED", label: NEEDS_HUMAN_APPROVAL, reason: "AI_ACTOR" };
  }
  if (!HUMAN_ROLES.includes(role)) {
    return { ok: false, code: "PERMISSION_DENIED", label: NEEDS_HUMAN_APPROVAL, reason: "HUMAN_ROLE_REQUIRED" };
  }
  return {
    ok: true,
    sessionId,
    userId,
    role,
    authenticated: true,
    signedIn: true,
  };
}

function verifySessionApprover({ session, actorId, humanActorId, requestedBy } = {}) {
  const requester = String(requestedBy || "").trim();
  if (isAiIdentity(actorId) || isAiIdentity(humanActorId)) {
    return { ok: false, code: "AI_SELF_APPROVAL_DENIED", label: NEEDS_HUMAN_APPROVAL };
  }
  const verified = verifySignedInSession(session);
  if (!verified.ok) return verified;
  if (requester && (verified.userId === requester || isAiIdentity(requester) && verified.userId === requester)) {
    return { ok: false, code: "AI_SELF_APPROVAL_DENIED", label: NEEDS_HUMAN_APPROVAL };
  }
  if (requester && verified.userId === requester) {
    return { ok: false, code: "AI_SELF_APPROVAL_DENIED", label: NEEDS_HUMAN_APPROVAL };
  }
  return {
    ok: true,
    actorId: "human",
    humanActorId: verified.userId,
    sessionId: verified.sessionId,
    signedIn: true,
  };
}

module.exports = {
  HUMAN_ROLES,
  NEEDS_HUMAN_APPROVAL,
  verifySignedInSession,
  verifySessionApprover,
};
