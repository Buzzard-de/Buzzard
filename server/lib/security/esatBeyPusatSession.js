/**
 * Esat Bey audit of Pusat session authentication and authorization.
 * Caller-supplied authenticated/signedIn flags are treated as spoof attempts
 * unless a server-side session record exists. Live identity stays EXTERNAL ACCESS REQUIRED.
 */
const { envelope } = require("./esatBeyEnvelope");
const { authenticateSession, authorizeApprover, liveIdentityStatus } = require("../pusat/sessionApproval");
const { lookupSession } = require("../pusat/sessionStore");
const { isAiIdentity } = require("../identity/canonicalRegistry");

function auditPusatSession(input = {}) {
  const live = liveIdentityStatus();
  if (input.skipSecurity === true || input.securitySkipped === true || input.bypassSecurity === true) {
    return envelope(false, {
      ok: false,
      code: "SECURITY_CHECK_SKIPPED",
      hold: true,
      spoofSuspected: false,
      live: false,
      ...live,
    });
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
    return envelope(false, {
      authenticated: false,
      authorized: false,
      spoofSuspected,
      code: spoofSuspected ? "SESSION_SPOOF_REJECTED" : authenticated.code,
      reason: authenticated.reason,
      hold: true,
      live: false,
      ...live,
    });
  }

  const authorized = authorizeApprover(authenticated);
  if (!authorized.ok) {
    return envelope(false, {
      authenticated: true,
      authorized: false,
      spoofSuspected: false,
      code: authorized.code,
      reason: authorized.reason,
      hold: true,
      live: false,
      ...live,
    });
  }

  if (isAiIdentity(input.actorId) || isAiIdentity(input.humanActorId)) {
    return envelope(false, {
      authenticated: true,
      authorized: false,
      code: "AI_SELF_APPROVAL_DENIED",
      hold: true,
      live: false,
      ...live,
    });
  }

  return envelope(true, {
    authenticated: true,
    authorized: true,
    spoofSuspected: false,
    sessionId: authorized.sessionId,
    userId: authorized.userId,
    role: authorized.role,
    live: false,
    dryRun: true,
    ...live,
  });
}

module.exports = { auditPusatSession };
