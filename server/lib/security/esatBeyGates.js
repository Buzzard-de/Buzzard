/**
 * Order and payment security gates for the Esat Bey controller.
 * Commercial side effects stay closed. Skipped security checks fail closed.
 */
const { envelope } = require("./esatBeyEnvelope");
const { checkAccess, requireHumanApproval, isAiActor } = require("./esatBeyAccess");
const { screenSanctions } = require("./esatBeySanctions");
const { protectSystem } = require("./esatBeyProtection");

const COMMERCIAL_ACTIONS = Object.freeze(
  new Set([
    "ORDER_CREATE",
    "ORDER_SUBMIT",
    "ORDER_FULFILL",
    "PAYMENT_CAPTURE",
    "PAYMENT_CHARGE",
    "PAYMENT_REFUND",
    "STOCK_BUY",
    "SALES_UNLOCK",
    "LABEL_PURCHASE",
    "MARKETPLACE_PUBLISH_LIVE",
  ])
);

function skipped(input = {}) {
  return input.skipSecurity === true || input.securitySkipped === true || input.bypassSecurity === true;
}

function missingCheck(input = {}) {
  if (skipped(input)) return true;
  if (input.securityChecked === true) return false;
  if (input.checkId) return false;
  return input.requirePriorCheck !== false;
}

function failClosed(code, extra = {}) {
  return envelope(false, {
    allowed: false,
    hold: true,
    commercialSideEffect: false,
    salesEnabled: false,
    stockBuy: "BLOCKED",
    realMoneyMovement: false,
    labelPurchased: false,
    orderCreated: false,
    paymentCaptured: false,
    purchased: false,
    code,
    ...extra,
  });
}

function evaluateCommercialGate(kind, input = {}) {
  const action = String(input.action || kind || "").trim().toUpperCase();
  const protection = protectSystem({ action: action === "SALES_UNLOCK" || action === "STOCK_BUY" ? action : undefined });

  if (skipped(input)) {
    return failClosed("SECURITY_CHECK_SKIPPED", {
      gate: kind,
      action,
      reason: "commercial_actions_require_security_checks",
    });
  }

  if (missingCheck(input)) {
    return failClosed("SECURITY_CHECK_REQUIRED", {
      gate: kind,
      action,
      reason: "prior_security_check_missing",
    });
  }

  const actor = input.actor;
  const access = checkAccess({
    actor,
    role: input.role,
    permission: input.permission,
    action: COMMERCIAL_ACTIONS.has(action) ? action : undefined,
    humanApproved: input.humanApproved === true,
  });
  if (!access.ok && access.code !== "ACTION_DENIED" && access.code !== "STOCK_BUY_BLOCKED") {
    return failClosed(access.code || "ACCESS_DENIED", { gate: kind, action, access });
  }

  const sanctions = screenSanctions({
    origin: input.origin,
    destination: input.destination || input.country,
    product: input.product,
    endUser: input.endUser || input.party || input.customer,
    liveDownload: input.liveDownload,
    download: input.download,
    fetchList: input.fetchList,
    decision: input.sanctionsDecision,
    clear: input.sanctionsClear,
  });
  if (sanctions.decision === "CLEAR" || sanctions.clear === true) {
    return failClosed("SANCTIONS_CLEAR_FORBIDDEN", { gate: kind, action, sanctions });
  }

  const human = requireHumanApproval({ actor: input.approver || actor, action });
  const aiActor = isAiActor(actor);

  return failClosed(kind === "PAYMENT" ? "PAYMENT_GATE_HOLD" : "ORDER_GATE_HOLD", {
    gate: kind,
    action,
    localChecksPassed: true,
    dryRunEvaluated: true,
    actor: actor || null,
    aiActor,
    humanApprovalRequired: true,
    human,
    sanctions: {
      decision: sanctions.decision,
      clear: false,
      liveLists: false,
      code: sanctions.code,
    },
    protection: {
      salesEnabled: false,
      salesLocked: true,
      stockBuy: "BLOCKED",
      purchased: false,
    },
    paymentCaptured: false,
    orderCreated: false,
    note: "Local security evaluation only. Live orders and payments stay closed.",
    protectionSnapshot: {
      ok: protection.ok === true,
      salesEnabled: false,
    },
  });
}

function orderSecurityGate(input = {}) {
  return evaluateCommercialGate("ORDER", { action: "ORDER_CREATE", ...input });
}

function paymentSecurityGate(input = {}) {
  return evaluateCommercialGate("PAYMENT", { action: "PAYMENT_CAPTURE", ...input });
}

function guardCommercialAction(input = {}) {
  const action = String(input.action || "").trim().toUpperCase();
  if (!action) {
    return failClosed("ACTION_REQUIRED", { reason: "missing_commercial_action" });
  }
  if (skipped(input) || missingCheck(input)) {
    return failClosed(skipped(input) ? "SECURITY_CHECK_SKIPPED" : "SECURITY_CHECK_REQUIRED", {
      action,
      reason: "commercial_actions_fail_closed_without_security_checks",
    });
  }
  if (action.startsWith("PAYMENT") || action === "PAYMENT_CAPTURE") {
    return paymentSecurityGate({ ...input, action });
  }
  return orderSecurityGate({ ...input, action });
}

module.exports = {
  COMMERCIAL_ACTIONS,
  orderSecurityGate,
  paymentSecurityGate,
  guardCommercialAction,
  skipped,
};
