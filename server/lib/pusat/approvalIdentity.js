/**
 * Human approval identity checks.
 * AI actors cannot approve. Role tokens alone are not a verified human identity.
 */
const { isAiIdentity } = require("../identity/canonicalRegistry");

const HUMAN_ROLES = Object.freeze(["human", "operator"]);

function verifyHumanApprover({ actorId, humanActorId, requestedBy } = {}) {
  const role = String(actorId || "").trim();
  const identity = String(humanActorId || "").trim();
  const requester = String(requestedBy || "").trim();

  if (!role) return { ok: false, code: "PERMISSION_DENIED" };
  if (isAiIdentity(role) || (requester && role === requester)) {
    return { ok: false, code: "AI_SELF_APPROVAL_DENIED" };
  }
  if (!HUMAN_ROLES.includes(role)) {
    return { ok: false, code: "PERMISSION_DENIED" };
  }
  if (!identity) return { ok: false, code: "HUMAN_IDENTITY_REQUIRED" };
  if (HUMAN_ROLES.includes(identity) || isAiIdentity(identity)) {
    return { ok: false, code: "AI_SELF_APPROVAL_DENIED" };
  }
  if (requester && identity === requester) {
    return { ok: false, code: "AI_SELF_APPROVAL_DENIED" };
  }
  return { ok: true, actorId: role, humanActorId: identity };
}

module.exports = { verifyHumanApprover, HUMAN_ROLES };
