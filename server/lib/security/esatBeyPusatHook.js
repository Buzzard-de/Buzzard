/**
 * Pusat security hook for the Esat Bey controller.
 * Pusat cannot approve commercial or sanctions-clear actions.
 */
const { envelope } = require("./esatBeyEnvelope");
const { checkAccess, requireHumanApproval, isAiActor } = require("./esatBeyAccess");
const { scanText } = require("./esatBey");
const { screenSanctions } = require("./esatBeySanctions");
const { guardCommercialAction } = require("./esatBeyGates");

const PUSAT_DENIED = Object.freeze(
  new Set(["SANCTIONS_CLEAR", "SALES_UNLOCK", "STOCK_BUY", "PAYMENT_CAPTURE", "ORDER_SUBMIT", "HUMAN_APPROVE"])
);

function pusatSecurityHook(input = {}) {
  const actor = String(input.actor || "pusat").trim() || "pusat";
  const action = String(input.action || input.type || "INSPECT").trim().toUpperCase();

  if (input.humanApproved === true && isAiActor(actor)) {
    return envelope(false, {
      allowed: false,
      hold: true,
      code: "AI_CANNOT_APPROVE",
      actor,
      action,
      humanApprovalRequired: true,
      pusat: true,
    });
  }

  if (PUSAT_DENIED.has(action) || input.commercial === true) {
    const commercial = guardCommercialAction({
      ...input,
      actor,
      action: PUSAT_DENIED.has(action) ? action : input.action || "ORDER_CREATE",
    });
    return envelope(false, {
      ...commercial,
      pusat: true,
      code: commercial.code || "PUSAT_COMMERCIAL_HOLD",
      allowed: false,
      hold: true,
    });
  }

  if (input.text) {
    const scanned = scanText(input.text, { actor });
    if (!scanned.safe) {
      return envelope(false, {
        allowed: false,
        hold: true,
        code: "PUSAT_TEXT_HOLD",
        actor,
        action,
        scan: { safe: false, hits: scanned.hits || [] },
        pusat: true,
      });
    }
  }

  const access = checkAccess({
    actor,
    role: input.role || "pusat",
    permission: input.permission || "ai.execute",
    action: null,
    humanApproved: false,
  });
  if (!access.ok) {
    return envelope(false, {
      allowed: false,
      hold: true,
      code: access.code || "PERMISSION_DENIED",
      actor,
      action,
      access,
      pusat: true,
    });
  }

  const sanctions = input.screenSanctions
    ? screenSanctions({
        origin: input.origin,
        destination: input.destination,
        product: input.product,
        endUser: input.endUser,
      })
    : null;

  const human = requireHumanApproval({ actor, action });

  return envelope(true, {
    allowed: true,
    hold: false,
    code: "PUSAT_HOOK_PASS",
    actor,
    action,
    aiActor: true,
    commercialSideEffect: false,
    humanApprovalRequired: human.humanApprovalRequired === true,
    sanctions: sanctions
      ? { decision: sanctions.decision, clear: false, liveLists: false, code: sanctions.code }
      : null,
    pusat: true,
    note: "Pusat may request local inspection. Approval and commercial side effects stay blocked.",
  });
}

module.exports = {
  PUSAT_DENIED,
  pusatSecurityHook,
};
