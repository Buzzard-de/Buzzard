/**
 * G09 session gate bound to the G08 contract at runtime.
 * Canonical identity lives in G08 sessionApproval + sessionStore.
 * This file does not copy G08 modules and does not open a second store.
 * If the G08 store cannot be required, every identity check fails closed
 * with G08_SESSION_CONTRACT_REQUIRED. Caller flags are never identity.
 * Live identity remains EXTERNAL ACCESS REQUIRED.
 */
const { isAiIdentity } = require("../identity/canonicalRegistry");

const HUMAN_ROLES = Object.freeze(["human", "operator", "admin", "administrator"]);
const NEEDS_HUMAN_APPROVAL = "NEEDS HUMAN APPROVAL";

function asObject(value) {
  return value && typeof value === "object" && !Array.isArray(value) ? value : null;
}

function isAiActorId(rawId) {
  const value = String(rawId || "").trim();
  if (!value) return false;
  if (isAiIdentity(value)) return true;
  if (/_AI$/i.test(value)) return true;
  if (/^(ai|bot|agent|worker)[:._-]/i.test(value)) return true;
  return false;
}

function liveIdentityStatus() {
  return {
    live: false,
    liveIdentity: false,
    identityProvider: "NONE",
    accessStatus: "EXTERNAL ACCESS REQUIRED",
    reason: "NO_LIVE_IDENTITY_PROVIDER",
  };
}

function closed(overrides = {}) {
  const live = liveIdentityStatus();
  return {
    ok: false,
    authenticated: false,
    authorized: false,
    code: overrides.code || "G08_SESSION_CONTRACT_REQUIRED",
    label: NEEDS_HUMAN_APPROVAL,
    reason: overrides.reason || "G08_SESSION_CONTRACT_REQUIRED",
    live: false,
    dryRun: true,
    liveIdentity: false,
    identityProvider: live.identityProvider,
    accessStatus: live.accessStatus,
    identityReason: live.reason,
  };
}

function claimedCallerFlags(session) {
  const row = asObject(session);
  return Boolean(row && (row.authenticated === true || row.signedIn === true));
}

function loadG08SessionStore() {
  try {
    const store = require("./sessionStore");
    if (!store || typeof store.lookupSession !== "function") {
      return {
        ok: false,
        code: "G08_SESSION_CONTRACT_REQUIRED",
        reason: "G08_SESSION_EXPORTS_MISSING",
      };
    }
    return { ok: true, store };
  } catch (error) {
    return {
      ok: false,
      code: "G08_SESSION_CONTRACT_REQUIRED",
      reason: "G08_SESSION_CONTRACT_REQUIRED",
      error: error && error.code ? error.code : "MODULE_NOT_FOUND",
    };
  }
}

function missingContract(session) {
  return closed({
    reason: claimedCallerFlags(session) ? "CALLER_FLAGS_ARE_NOT_AUTHENTICATION" : "G08_SESSION_CONTRACT_REQUIRED",
  });
}

function sessionIdOf(row) {
  return String((row && (row.sessionId || row.session_id || row.token || row.sid)) || "").trim();
}

function recordIdentity(record, sessionId) {
  const userId = String((record && (record.user_id || record.userId || record.id)) || "").trim();
  const role = String((record && record.role) || "").trim().toLowerCase();
  return {
    sessionId: String((record && (record.session_id || record.sessionId)) || sessionId || "").trim(),
    userId,
    role,
  };
}

function lookupVerifiedRecord(store, sessionId) {
  if (!sessionId) return null;
  try {
    const record = store.lookupSession(sessionId);
    if (!record || typeof record !== "object" || record.valid !== true) return null;
    return record;
  } catch (_error) {
    return null;
  }
}

function authenticateFromStore(session, store) {
  if (typeof session === "string") {
    return closed({ code: NEEDS_HUMAN_APPROVAL, reason: "NAME_STRING_IS_NOT_A_SESSION" });
  }
  const row = asObject(session);
  if (!row) {
    return closed({ code: NEEDS_HUMAN_APPROVAL, reason: "SESSION_AUTH_ABSENT" });
  }
  const claimedUser = String(row.userId || row.id || "").trim();
  if (isAiActorId(claimedUser) || isAiActorId(row.email) || isAiActorId(row.name) || isAiActorId(row.actorId) || isAiActorId(row.role)) {
    return closed({ code: "AI_SELF_APPROVAL_DENIED", reason: "AI_ACTOR" });
  }
  const sessionId = sessionIdOf(row);
  if (!sessionId) {
    return closed({
      code: NEEDS_HUMAN_APPROVAL,
      reason: claimedCallerFlags(row) ? "CALLER_FLAGS_ARE_NOT_AUTHENTICATION" : "SESSION_AUTH_ABSENT",
    });
  }
  const record = lookupVerifiedRecord(store, sessionId);
  if (!record) {
    return closed({
      code: claimedCallerFlags(row) ? "SESSION_SPOOF_REJECTED" : "SESSION_NOT_VERIFIED",
      reason: claimedCallerFlags(row) ? "CALLER_FLAGS_ARE_NOT_AUTHENTICATION" : "SESSION_NOT_VERIFIED",
    });
  }
  const identity = recordIdentity(record, sessionId);
  if (!identity.userId) {
    return closed({ code: "SESSION_NOT_VERIFIED", reason: "SESSION_IDENTITY_ABSENT" });
  }
  if (isAiActorId(identity.userId) || isAiActorId(identity.role) || isAiActorId(record.email) || isAiActorId(record.name)) {
    return closed({ code: "AI_SELF_APPROVAL_DENIED", reason: "AI_ACTOR" });
  }
  if (claimedUser && claimedUser !== identity.userId) {
    return closed({
      code: "SESSION_SPOOF_REJECTED",
      reason: "CALLER_FLAGS_ARE_NOT_AUTHENTICATION",
    });
  }
  return {
    ok: true,
    authenticated: true,
    authorized: false,
    sessionId: identity.sessionId,
    userId: identity.userId,
    role: identity.role,
    live: false,
    dryRun: true,
    liveIdentity: false,
    identityProvider: "NONE",
    accessStatus: "EXTERNAL ACCESS REQUIRED",
    identityReason: "NO_LIVE_IDENTITY_PROVIDER",
  };
}

function authenticateSession(session) {
  if (typeof session === "string") {
    return closed({ code: NEEDS_HUMAN_APPROVAL, reason: "NAME_STRING_IS_NOT_A_SESSION" });
  }
  const row = asObject(session);
  if (!row) {
    return closed({ code: NEEDS_HUMAN_APPROVAL, reason: "SESSION_AUTH_ABSENT" });
  }
  const userId = String(row.userId || row.id || "").trim();
  if (isAiActorId(userId) || isAiActorId(row.email) || isAiActorId(row.name) || isAiActorId(row.actorId) || isAiActorId(row.role)) {
    return closed({ code: "AI_SELF_APPROVAL_DENIED", reason: "AI_ACTOR" });
  }
  const contract = loadG08SessionStore();
  if (!contract.ok) return missingContract(session);
  return authenticateFromStore(session, contract.store);
}

function authorizeApprover(authenticated) {
  const contract = loadG08SessionStore();
  if (!contract.ok) {
    if (authenticated && authenticated.ok === false) return authenticated;
    return missingContract(authenticated);
  }
  const row = asObject(authenticated);
  if (!row || row.ok !== true || row.authenticated !== true) {
    return row && row.ok === false ? row : closed({ code: NEEDS_HUMAN_APPROVAL, reason: "SESSION_AUTH_ABSENT" });
  }
  const sessionId = sessionIdOf(row);
  const record = lookupVerifiedRecord(contract.store, sessionId);
  if (!record) {
    return closed({ code: "SESSION_NOT_VERIFIED", reason: "SESSION_NOT_VERIFIED" });
  }
  const identity = recordIdentity(record, sessionId);
  if (!identity.userId) {
    return closed({ code: "SESSION_NOT_VERIFIED", reason: "SESSION_IDENTITY_ABSENT" });
  }
  if (isAiActorId(identity.userId) || isAiActorId(identity.role)) {
    return closed({ code: "AI_SELF_APPROVAL_DENIED", reason: "AI_ACTOR" });
  }
  if (row.userId && String(row.userId).trim() !== identity.userId) {
    return closed({ code: "SESSION_SPOOF_REJECTED", reason: "CALLER_FLAGS_ARE_NOT_AUTHENTICATION" });
  }
  if (!HUMAN_ROLES.includes(identity.role)) {
    return closed({ code: "PERMISSION_DENIED", reason: "HUMAN_ROLE_REQUIRED" });
  }
  return {
    ok: true,
    authenticated: true,
    authorized: true,
    sessionId: identity.sessionId,
    userId: identity.userId,
    role: identity.role,
    live: false,
    dryRun: true,
    liveIdentity: false,
    identityProvider: "NONE",
    accessStatus: "EXTERNAL ACCESS REQUIRED",
    identityReason: "NO_LIVE_IDENTITY_PROVIDER",
  };
}

function verifySignedInSession(session) {
  return authorizeApprover(authenticateSession(session));
}

function verifySessionApprover({ session, actorId, humanActorId, requestedBy } = {}) {
  if (isAiActorId(actorId) || isAiActorId(humanActorId)) {
    return closed({ code: "AI_SELF_APPROVAL_DENIED", reason: "AI_ACTOR" });
  }
  const verified = verifySignedInSession(session);
  if (!verified.ok) return verified;
  const requester = String(requestedBy || "").trim();
  if (requester && verified.userId === requester) {
    return closed({ code: "AI_SELF_APPROVAL_DENIED", reason: "AI_ACTOR" });
  }
  return {
    ok: true,
    actorId: "human",
    humanActorId: verified.userId,
    sessionId: verified.sessionId,
    signedIn: true,
    live: false,
    dryRun: true,
    liveIdentity: false,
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
  loadG08SessionStore,
};
