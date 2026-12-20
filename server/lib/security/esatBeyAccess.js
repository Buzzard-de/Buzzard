/**
 * Access control helpers used by Esat Bey.
 * Fail closed. AI actors cannot approve. Sales unlock and stock-buy stay denied.
 */
const { envelope } = require("./esatBeyEnvelope");

const AI_ACTORS = Object.freeze(
  new Set([
    "esat_bey",
    "pusat",
    "aslan_bey",
    "dogu_bey",
    "sinan_bey",
    "tuncay_bey",
    "stock_ai",
    "compliance_ai",
    "ai_agent",
    "system",
  ])
);

const ROLE_PERMISSIONS = Object.freeze({
  esat_bey: Object.freeze(["security.read", "security.inspect", "audit.read", "ai.execute"]),
  pusat: Object.freeze(["security.read", "ai.execute"]),
  admin: Object.freeze(["security.read", "security.manage", "audit.read", "system.read"]),
  staff: Object.freeze(["security.read", "audit.read"]),
  read_only: Object.freeze(["security.read", "audit.read"]),
  ai_agent: Object.freeze(["ai.read", "ai.execute"]),
});

const DENIED_ACTIONS = Object.freeze(
  new Set(["SALES_UNLOCK", "STOCK_BUY", "PAYMENT_CAPTURE", "LIVE_RESTORE", "SANCTIONS_CLEAR"])
);

function normalizeActor(actor) {
  return String(actor || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_");
}

function isAiActor(actor) {
  const id = normalizeActor(actor);
  return AI_ACTORS.has(id) || id.endsWith("_ai") || id.endsWith("_bey") || id.endsWith("_hanim");
}

function permissionsFor(actor, role) {
  const id = normalizeActor(actor);
  const roleKey = String(role || id || "").trim().toLowerCase();
  return ROLE_PERMISSIONS[roleKey] || ROLE_PERMISSIONS[id] || [];
}

function checkAccess({ actor, role, permission, action, humanApproved = false } = {}) {
  const id = normalizeActor(actor);
  if (!id) {
    return envelope(false, {
      allowed: false,
      code: "ACTOR_REQUIRED",
      hold: true,
      reason: "missing_actor",
    });
  }

  const requestedAction = String(action || "").trim().toUpperCase();
  if (DENIED_ACTIONS.has(requestedAction)) {
    return envelope(false, {
      allowed: false,
      code: requestedAction === "STOCK_BUY" ? "STOCK_BUY_BLOCKED" : "ACTION_DENIED",
      hold: true,
      actor: id,
      action: requestedAction,
      purchased: requestedAction === "STOCK_BUY" ? false : undefined,
      salesEnabled: false,
    });
  }

  if (humanApproved === true && isAiActor(id)) {
    return envelope(false, {
      allowed: false,
      code: "AI_CANNOT_APPROVE",
      hold: true,
      actor: id,
      humanApprovalRequired: true,
    });
  }

  if (permission) {
    const granted = permissionsFor(id, role);
    if (!granted.includes(permission) && !granted.includes("*")) {
      return envelope(false, {
        allowed: false,
        code: "PERMISSION_DENIED",
        hold: true,
        actor: id,
        permission,
      });
    }
  }

  return envelope(true, {
    allowed: true,
    actor: id,
    permission: permission || null,
    action: requestedAction || null,
    aiActor: isAiActor(id),
    commercialSideEffect: false,
  });
}

function requireHumanApproval({ actor, action } = {}) {
  const id = normalizeActor(actor);
  if (!id || isAiActor(id)) {
    return envelope(false, {
      allowed: false,
      code: "HUMAN_GATE_REQUIRED",
      hold: true,
      actor: id || null,
      action: action || null,
      humanApprovalRequired: true,
    });
  }
  return envelope(true, {
    allowed: false,
    code: "HUMAN_GATE_RECORDED",
    actor: id,
    action: action || null,
    applied: false,
    note: "Human actor recorded. Commercial side effects stay blocked in this wave.",
  });
}

module.exports = {
  AI_ACTORS,
  ROLE_PERMISSIONS,
  DENIED_ACTIONS,
  isAiActor,
  checkAccess,
  requireHumanApproval,
};
