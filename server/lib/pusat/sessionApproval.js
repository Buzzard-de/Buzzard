/**
 * Pusat session gate.
 * Authentication looks up a server-side session record.
 * Caller-supplied authenticated/signedIn flags are ignored.
 * Authorization is a separate human-role check.
 * Live identity remains EXTERNAL ACCESS REQUIRED. This is not live authentication.
 *
 * liveIdentityStatus() always reports NO_LIVE_IDENTITY_PROVIDER. That identity
 * status must not overwrite the session-specific failure reason.
 */
const { isAiIdentity } = require("../identity/canonicalRegistry");
const { HUMAN_ROLES, lookupSession, liveIdentityStatus, issueLocalDryRunSession } = require("./sessionStore");

const NEEDS_HUMAN_APPROVAL = "NEEDS HUMAN APPROVAL";

function asObject(value) {
  return value && typeof value === "object" && !Array.isArray(value) ? value : null;
}

function withLiveIdentity(result) {
  const live = liveIdentityStatus();
  const reason = Object.prototype.hasOwnProperty.call(result, "reason") ? result.reason : undefined;
  const merged = {
    ...live,
    ...result,
    live: false,
    dryRun: result.dryRun === undefined ? true : result.dryRun,
    liveIdentity: false,
    identityProvider: live.identityProvider,
    accessStatus: live.accessStatus,
    identityReason: live.reason,
  };
  if (reason !== undefined) merged.reason = reason;
  else delete merged.reason;
  return merged;
}

function authenticateSession(session) {
  if (typeof session === "string") {
    return withLiveIdentity({
      ok: false,
      authenticated: false,
      code: NEEDS_HUMAN_APPROVAL,
      label: NEEDS_HUMAN_APPROVAL,
      reason: "NAME_STRING_IS_NOT_A_SESSION",
    });
  }
  const row = asObject(session);
  if (!row) {
    return withLiveIdentity({
      ok: false,
      authenticated: false,
      code: NEEDS_HUMAN_APPROVAL,
      label: NEEDS_HUMAN_APPROVAL,
      reason: "SESSION_AUTH_ABSENT",
    });
  }
  const sessionId = String(row.sessionId || row.token || row.sid || "").trim();
  if (!sessionId) {
    return withLiveIdentity({
      ok: false,
      authenticated: false,
      code: NEEDS_HUMAN_APPROVAL,
      label: NEEDS_HUMAN_APPROVAL,
      reason: "SESSION_AUTH_ABSENT",
    });
  }
  const record = lookupSession(sessionId);
  if (!record) {
    return withLiveIdentity({
      ok: false,
      authenticated: false,
      code: "SESSION_NOT_VERIFIED",
      label: NEEDS_HUMAN_APPROVAL,
      reason: row.authenticated === true || row.signedIn === true ? "CALLER_FLAGS_ARE_NOT_AUTHENTICATION" : "SESSION_NOT_FOUND",
    });
  }
  if (!record.valid) {
    return withLiveIdentity({
      ok: false,
      authenticated: false,
      code: "SESSION_NOT_VERIFIED",
      label: NEEDS_HUMAN_APPROVAL,
      reason: record.reason,
    });
  }
  const claimedUser = String(row.userId || row.id || "").trim();
  if (claimedUser && claimedUser !== record.user_id) {
    return withLiveIdentity({
      ok: false,
      authenticated: false,
      code: "SESSION_SPOOF_REJECTED",
      label: NEEDS_HUMAN_APPROVAL,
      reason: "SESSION_USER_MISMATCH",
    });
  }
  return withLiveIdentity({
    ok: true,
    authenticated: true,
    sessionId: record.session_id,
    userId: record.user_id,
    role: record.role,
    source: record.source,
    live: false,
    dryRun: true,
  });
}

function authorizeApprover(authenticated) {
  if (!authenticated || authenticated.ok !== true) {
    return authenticated;
  }
  if (isAiIdentity(authenticated.userId) || isAiIdentity(authenticated.role)) {
    return { ok: false, code: "AI_SELF_APPROVAL_DENIED", label: NEEDS_HUMAN_APPROVAL, reason: "AI_ACTOR" };
  }
  const role = String(authenticated.role || "").trim().toLowerCase();
  if (!HUMAN_ROLES.includes(role)) {
    return { ok: false, code: "PERMISSION_DENIED", label: NEEDS_HUMAN_APPROVAL, reason: "HUMAN_ROLE_REQUIRED" };
  }
  return {
    ok: true,
    authorized: true,
    sessionId: authenticated.sessionId,
    userId: authenticated.userId,
    role,
    live: false,
  };
}

function verifySignedInSession(session) {
  return authorizeApprover(authenticateSession(session));
}

function verifySessionApprover({ session, actorId, humanActorId, requestedBy } = {}) {
  const requester = String(requestedBy || "").trim();
  if (isAiIdentity(actorId) || isAiIdentity(humanActorId)) {
    return { ok: false, code: "AI_SELF_APPROVAL_DENIED", label: NEEDS_HUMAN_APPROVAL };
  }
  const verified = verifySignedInSession(session);
  if (!verified.ok) return verified;
  if (requester && verified.userId === requester) {
    return { ok: false, code: "AI_SELF_APPROVAL_DENIED", label: NEEDS_HUMAN_APPROVAL };
  }
  return {
    ok: true,
    actorId: "human",
    humanActorId: verified.userId,
    sessionId: verified.sessionId,
    signedIn: true,
    live: false,
    liveIdentity: false,
    accessStatus: "EXTERNAL ACCESS REQUIRED",
  };
}

module.exports = {
  HUMAN_ROLES,
  NEEDS_HUMAN_APPROVAL,
  authenticateSession,
  authorizeApprover,
  verifySignedInSession,
  verifySessionApprover,
  liveIdentityStatus,
  issueLocalDryRunSession,
};
