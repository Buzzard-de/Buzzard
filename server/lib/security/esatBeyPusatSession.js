/**
 * Esat Bey audit of Pusat session authentication and authorization.
 * Caller-supplied authenticated/signedIn flags are treated as spoof attempts
 * unless a server-side session record exists. Live identity stays EXTERNAL ACCESS REQUIRED.
 *
 * G08 session modules are loaded lazily. The controller can load without them.
 * Missing G08 contract fails closed. Wave-2 caller-flag trust is never restored.
 */
const { envelope } = require("./esatBeyEnvelope");
const { isAiIdentity } = require("../identity/canonicalRegistry");

const G08_SESSION_CONTRACT = Object.freeze({
  id: "G08_SESSION_CONTRACT",
  requiredModules: Object.freeze([
    "server/lib/pusat/sessionApproval.js",
    "server/lib/pusat/sessionStore.js",
  ]),
  requiredExports: Object.freeze(["authenticateSession", "authorizeApprover", "lookupSession"]),
  standaloneLoad: true,
  standaloneAudit: "FAIL_CLOSED",
  callerFlagsAreAuthentication: false,
  liveIdentity: "EXTERNAL ACCESS REQUIRED",
});

function sessionDependencyContract() {
  return { ...G08_SESSION_CONTRACT, requiredModules: [...G08_SESSION_CONTRACT.requiredModules] };
}

function loadG08SessionContract() {
  try {
    const approval = require("../pusat/sessionApproval");
    const store = require("../pusat/sessionStore");
    if (
      typeof approval.authenticateSession !== "function" ||
      typeof approval.authorizeApprover !== "function" ||
      typeof store.lookupSession !== "function"
    ) {
      return { ok: false, code: "G08_SESSION_CONTRACT_REQUIRED", reason: "G08_SESSION_EXPORTS_MISSING" };
    }
    return { ok: true, approval, store };
  } catch (error) {
    return {
      ok: false,
      code: "G08_SESSION_CONTRACT_REQUIRED",
      reason: "G08_SESSION_CONTRACT_REQUIRED",
      error: error && error.code ? error.code : "MODULE_NOT_FOUND",
    };
  }
}

function liveFallback() {
  return {
    live: false,
    liveIdentity: false,
    identityProvider: "NONE",
    accessStatus: "EXTERNAL ACCESS REQUIRED",
    identityReason: "NO_LIVE_IDENTITY_PROVIDER",
  };
}

function withAuditLive(result, liveStatus) {
  const live = liveStatus || liveFallback();
  const reason = Object.prototype.hasOwnProperty.call(result, "reason") ? result.reason : undefined;
  const merged = {
    ...live,
    ...result,
    live: false,
    dryRun: true,
    liveIdentity: false,
    identityProvider: live.identityProvider || "NONE",
    accessStatus: live.accessStatus || "EXTERNAL ACCESS REQUIRED",
    identityReason: live.reason || live.identityReason || "NO_LIVE_IDENTITY_PROVIDER",
  };
  if (reason !== undefined) merged.reason = reason;
  return merged;
}

function failClosedMissingContract(input = {}) {
  const session = input.session;
  const claimedFlags =
    session && typeof session === "object" && (session.authenticated === true || session.signedIn === true);
  return envelope(
    false,
    withAuditLive({
      authenticated: false,
      authorized: false,
      spoofSuspected: Boolean(claimedFlags),
      code: "G08_SESSION_CONTRACT_REQUIRED",
      reason: claimedFlags ? "CALLER_FLAGS_ARE_NOT_AUTHENTICATION" : "G08_SESSION_CONTRACT_REQUIRED",
      hold: true,
      dependency: sessionDependencyContract(),
    })
  );
}

function auditPusatSession(input = {}) {
  const contract = loadG08SessionContract();
  if (!contract.ok) {
    if (input.skipSecurity === true || input.securitySkipped === true || input.bypassSecurity === true) {
      return envelope(
        false,
        withAuditLive({
          ok: false,
          code: "SECURITY_CHECK_SKIPPED",
          reason: "SECURITY_CHECK_SKIPPED",
          hold: true,
          spoofSuspected: false,
          dependency: sessionDependencyContract(),
        })
      );
    }
    return failClosedMissingContract(input);
  }

  const { authenticateSession, authorizeApprover, liveIdentityStatus } = contract.approval;
  const { lookupSession } = contract.store;
  const live = typeof liveIdentityStatus === "function" ? liveIdentityStatus() : liveFallback();

  if (input.skipSecurity === true || input.securitySkipped === true || input.bypassSecurity === true) {
    return envelope(
      false,
      withAuditLive(
        {
          ok: false,
          code: "SECURITY_CHECK_SKIPPED",
          reason: "SECURITY_CHECK_SKIPPED",
          hold: true,
          spoofSuspected: false,
        },
        live
      )
    );
  }

  const session = input.session;
  const claimedFlags =
    session && typeof session === "object" && (session.authenticated === true || session.signedIn === true);
  const sessionId =
    session && typeof session === "object" ? String(session.sessionId || session.token || session.sid || "").trim() : "";
  const record = sessionId ? lookupSession(sessionId) : null;
  const spoofSuspected = Boolean(claimedFlags && (!record || record.valid !== true));

  const authenticated = authenticateSession(session);
  if (!authenticated.ok) {
    return envelope(
      false,
      withAuditLive(
        {
          authenticated: false,
          authorized: false,
          spoofSuspected,
          code: spoofSuspected ? "SESSION_SPOOF_REJECTED" : authenticated.code,
          reason: authenticated.reason,
          hold: true,
        },
        live
      )
    );
  }

  const authorized = authorizeApprover(authenticated);
  if (!authorized.ok) {
    return envelope(
      false,
      withAuditLive(
        {
          authenticated: true,
          authorized: false,
          spoofSuspected: false,
          code: authorized.code,
          reason: authorized.reason,
          hold: true,
        },
        live
      )
    );
  }

  if (isAiIdentity(input.actorId) || isAiIdentity(input.humanActorId)) {
    return envelope(
      false,
      withAuditLive(
        {
          authenticated: true,
          authorized: false,
          code: "AI_SELF_APPROVAL_DENIED",
          reason: "AI_ACTOR",
          hold: true,
        },
        live
      )
    );
  }

  return envelope(
    true,
    withAuditLive(
      {
        authenticated: true,
        authorized: true,
        spoofSuspected: false,
        sessionId: authorized.sessionId,
        userId: authorized.userId,
        role: authorized.role,
        live: false,
        dryRun: true,
      },
      live
    )
  );
}

module.exports = { auditPusatSession, sessionDependencyContract, loadG08SessionContract };
