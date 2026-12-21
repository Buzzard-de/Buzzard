/**
 * G05 supplier session/approval adapter.
 * Binds to the G08 session contract at runtime when sessionStore canonical
 * exports exist. Does not copy G08 files and does not open a second store.
 * Caller authenticated:true / signedIn:true flags are never identity.
 * Standalone G05 loads fail closed with G08_SESSION_CONTRACT_REQUIRED.
 * Dry-run G08 sessions are not LIVE. Live identity stays EXTERNAL ACCESS REQUIRED.
 */
const fs = require("fs");
const path = require("path");
const { isAiIdentity } = require("../identity/canonicalRegistry");

const HUMAN_ROLES = Object.freeze(["human", "operator", "admin", "administrator"]);
const NEEDS_HUMAN_APPROVAL = "NEEDS HUMAN APPROVAL";
const G08_SESSION_CONTRACT_REQUIRED = "G08_SESSION_CONTRACT_REQUIRED";
const SESSION_STORE_PATH = path.join(__dirname, "sessionStore.js");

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
    code: overrides.code || G08_SESSION_CONTRACT_REQUIRED,
    label: NEEDS_HUMAN_APPROVAL,
    reason: overrides.reason || G08_SESSION_CONTRACT_REQUIRED,
    live: false,
    dryRun: true,
    liveIdentity: false,
    identityProvider: live.identityProvider,
    accessStatus: live.accessStatus,
    identityReason: live.reason,
  };
}

function isCanonicalG08SessionStore(store) {
  if (!store || typeof store !== "object") return false;
  if (typeof store.lookupSession !== "function") return false;
  if (typeof store.liveIdentityStatus !== "function") return false;
  const roles = store.HUMAN_ROLES;
  return Boolean(roles && typeof roles.includes === "function");
}

function loadG08SessionStore() {
  if (!fs.existsSync(SESSION_STORE_PATH)) return null;
  let store;
  try {
    store = require("./sessionStore");
  } catch {
    return null;
  }
  return isCanonicalG08SessionStore(store) ? store : null;
}

function g08ContractPresent() {
  return Boolean(loadG08SessionStore());
}

function authenticateWithG08Store(store, session) {
  if (typeof session === "string") {
    return closed({ code: NEEDS_HUMAN_APPROVAL, reason: "NAME_STRING_IS_NOT_A_SESSION" });
  }
  const row = asObject(session);
  if (!row) {
    return closed({ code: NEEDS_HUMAN_APPROVAL, reason: "SESSION_AUTH_ABSENT" });
  }
  const sessionId = String(row.sessionId || row.token || row.sid || "").trim();
  if (!sessionId) {
    return closed({ code: NEEDS_HUMAN_APPROVAL, reason: "SESSION_AUTH_ABSENT" });
  }
  let record;
  try {
    record = store.lookupSession(sessionId);
  } catch {
    return closed({
      code: "SESSION_NOT_VERIFIED",
      reason: "SESSION_LOOKUP_FAILED",
    });
  }
  if (!record) {
    return closed({
      code: "SESSION_NOT_VERIFIED",
      reason: row.authenticated === true || row.signedIn === true ? "CALLER_FLAGS_ARE_NOT_AUTHENTICATION" : "SESSION_NOT_FOUND",
    });
  }
  if (!record.valid) {
    return closed({
      code: "SESSION_NOT_VERIFIED",
      reason: record.reason || "SESSION_NOT_VERIFIED",
    });
  }
  const claimedUser = String(row.userId || row.id || "").trim();
  if (claimedUser && claimedUser !== record.user_id) {
    return closed({
      code: "SESSION_SPOOF_REJECTED",
      reason: "SESSION_USER_MISMATCH",
    });
  }
  if (isAiActorId(record.user_id) || isAiActorId(record.role)) {
    return closed({ code: "AI_SELF_APPROVAL_DENIED", reason: "AI_ACTOR" });
  }
  return {
    ok: true,
    authenticated: true,
    sessionId: record.session_id,
    userId: record.user_id,
    role: record.role,
    source: record.source,
    live: false,
    dryRun: true,
    liveIdentity: false,
    accessStatus: "EXTERNAL ACCESS REQUIRED",
    identityReason: "NO_LIVE_IDENTITY_PROVIDER",
  };
}

function authenticateSession(session) {
  const store = loadG08SessionStore();
  if (!store) {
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
    const claimedFlags = row.authenticated === true || row.signedIn === true;
    return closed({
      code: G08_SESSION_CONTRACT_REQUIRED,
      reason: claimedFlags ? "CALLER_FLAGS_ARE_NOT_AUTHENTICATION" : G08_SESSION_CONTRACT_REQUIRED,
    });
  }
  return authenticateWithG08Store(store, session);
}

function authorizeApprover(authenticated) {
  if (!authenticated || authenticated.ok !== true || authenticated.authenticated !== true) {
    return authenticated && authenticated.ok === false ? authenticated : closed({});
  }
  const store = loadG08SessionStore();
  if (!store) {
    return closed({ reason: G08_SESSION_CONTRACT_REQUIRED });
  }
  if (authenticated.live === true || authenticated.dryRun === false) {
    return closed({ code: "LIVE_CLAIM_REJECTED", reason: "DRY_RUN_SESSION_IS_NOT_LIVE" });
  }
  if (isAiActorId(authenticated.userId) || isAiActorId(authenticated.role)) {
    return closed({ code: "AI_SELF_APPROVAL_DENIED", reason: "AI_ACTOR" });
  }
  const role = String(authenticated.role || "").trim().toLowerCase();
  const roles = store.HUMAN_ROLES || HUMAN_ROLES;
  if (!roles.includes(role)) {
    return closed({ code: "PERMISSION_DENIED", reason: "HUMAN_ROLE_REQUIRED" });
  }
  return {
    ok: true,
    authorized: true,
    authenticated: true,
    sessionId: authenticated.sessionId,
    userId: authenticated.userId,
    role,
    live: false,
    dryRun: true,
    liveIdentity: false,
    accessStatus: "EXTERNAL ACCESS REQUIRED",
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
    accessStatus: "EXTERNAL ACCESS REQUIRED",
  };
}

module.exports = {
  HUMAN_ROLES,
  NEEDS_HUMAN_APPROVAL,
  G08_SESSION_CONTRACT_REQUIRED,
  authenticateSession,
  authorizeApprover,
  verifySignedInSession,
  verifySessionApprover,
  liveIdentityStatus,
  g08ContractPresent,
};
