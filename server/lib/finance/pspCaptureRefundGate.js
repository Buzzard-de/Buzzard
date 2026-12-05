/**
 * T-7.2 controlled PSP capture and refund readiness.
 * Uses the existing payment state machine and sandbox connector.
 * Dry-run is the default. No card charge, refund, settlement, or PSP request is made.
 */
const crypto = require("crypto");
const { paymentStatus } = require("./bankingAdapter");
const { createPaymentConnector } = require("./paymentConnectorRegistry");
const { PRODUCTION_SAFETY_LOCK } = require("../commerce/productionSafetyLock");
const { checkProductionSafety } = require("../pim/productionSafetyGate");
const { evaluateEgress } = require("../security/egressPolicy");

const CAPTURE_ARM = "BUZZARD_PSP_CAPTURE_ARMED";
const REFUND_ARM = "BUZZARD_PSP_REFUND_ARMED";
const HOST_FLAG = "BUZZARD_PSP_HOST";
const AUTHORIZED = new Set(["AUTHORIZED", "SANDBOX_HOLD"]);
const SECRET_KEYS = /api.?key|authorization|secret|token|password|email|name|address|phone|iban|card|pan|cvv|cvc|customer/i;

const terminal = new Map();
const ledgers = new Map();
const auditLog = [];
const reconciliation = [];

function cents(amount) {
  const value = Number(amount);
  if (!Number.isFinite(value)) return null;
  const scaled = Math.round(value * 100);
  if (Math.abs(value * 100 - scaled) > 0.001) return null;
  return scaled;
}

function money(value) {
  return value / 100;
}

function scrub(value, secret) {
  if (!secret || !value) return value;
  const encoded = JSON.stringify(value);
  if (!encoded.includes(secret)) return value;
  return JSON.parse(encoded.split(secret).join("[REDACTED]"));
}

function publicCopy(entry) {
  const copy = {};
  for (const [key, field] of Object.entries(entry || {})) {
    if (SECRET_KEYS.test(key)) continue;
    copy[key] = field;
  }
  return copy;
}

function recordAudit(entry, secret) {
  auditLog.push(scrub(publicCopy(entry), secret));
  if (auditLog.length > 200) auditLog.shift();
}

function armed(input, flag, field) {
  if (input[field] !== undefined) return input[field] === true;
  return process.env[flag] === "1";
}

function dryRunRequested(input) {
  if (input.dryRun !== undefined) return input.dryRun !== false;
  return process.env.BUZZARD_PSP_DRY_RUN !== "0";
}

function operationKey(input) {
  const supplied = String(input.idempotencyKey || "").trim();
  const body = supplied || [input.operation, input.payment?.id, input.amount, input.currency].join("|");
  return `psp_${crypto.createHash("sha256").update(body).digest("hex").slice(0, 24)}`;
}

function secretOf(input) {
  return input.apiKey || input.secret || input.payment?.apiKey || "";
}

function baseResult(input, ledger, code, extra = {}) {
  const capturedCents = ledger?.capturedCents || 0;
  const refundedCents = ledger?.refundedCents || 0;
  return {
    ok: false,
    code,
    orderId: input.order?.id || null,
    paymentId: input.payment?.id || null,
    operation: input.operation || null,
    state: ledger?.state || input.payment?.status || null,
    settlement: "NOT_SETTLED",
    authorizedAmount: ledger ? money(ledger.authorizedCents) : null,
    capturedAmount: ledger ? money(capturedCents) : 0,
    refundedAmount: ledger ? money(refundedCents) : 0,
    remainingCaptured: ledger ? money(capturedCents - refundedCents) : 0,
    moneyMoved: false,
    captured: false,
    refundIssued: false,
    live: false,
    liveVerified: false,
    voided: false,
    networkAttempted: false,
    retryAllowed: false,
    duplicateOperation: false,
    uncertain: false,
    idempotencyKey: extra.idempotencyKey || null,
    ...extra,
    moneyMoved: false,
    captured: false,
    refundIssued: false,
    live: false,
    liveVerified: false,
  };
}

function block(input, code, extra = {}) {
  const secret = secretOf(input);
  const result = scrub(baseResult(input, ledgers.get(input.payment?.id), code, extra), secret);
  recordAudit({
    orderId: result.orderId,
    paymentId: result.paymentId,
    operation: result.operation,
    code,
    status: extra.status || "blocked",
    moneyMoved: false,
  }, secret);
  return result;
}

function remember(input, ledger, result) {
  const secret = secretOf(input);
  const safe = scrub(result, secret);
  terminal.set(result.idempotencyKey, safe);
  reconciliation.push({
    idempotencyKey: safe.idempotencyKey,
    orderId: safe.orderId,
    paymentId: safe.paymentId,
    operation: safe.operation,
    code: safe.code,
    status: safe.reconciliation || "blocked",
    uncertain: safe.uncertain === true,
    duplicate: safe.duplicateOperation === true,
    moneyMoved: false,
  });
  recordAudit({
    orderId: safe.orderId,
    paymentId: safe.paymentId,
    operation: safe.operation,
    code: safe.code,
    status: safe.reconciliation || "blocked",
    moneyMoved: false,
  }, secret);
  if (safe.uncertain === true && ledger) ledger.pending = safe;
  return safe;
}

function evaluatePspSafety(lock = PRODUCTION_SAFETY_LOCK) {
  if (lock !== true) return { ok: false, code: "production_safety_lock" };
  const safety = checkProductionSafety();
  if (!safety.ok) {
    if (safety.issues.some((issue) => String(issue).includes("SALES_ENABLED"))) return { ok: false, code: "sales_locked" };
    if (safety.issues.some((issue) => /Stripe|PayPal/i.test(String(issue)))) return { ok: false, code: "payment_provider_locked" };
    return { ok: false, code: "production_safety_blocked" };
  }
  if (process.env.REAL_SUPPLIER_LIVE_IMPORT === "1") return { ok: false, code: "supplier_live_import_locked" };
  return { ok: true };
}

function validateStructure(input) {
  const order = input.order;
  const payment = input.payment;
  if (!order || !order.id) return "missing_order";
  if (order.persisted !== true || !String(order.id).startsWith("ord_")) return "invalid_order";
  if (!payment || !payment.id) return "missing_payment";
  if (payment.persisted !== true || !String(payment.id).startsWith("pay_")) return "invalid_payment";
  if (payment.orderId !== order.id) return "order_payment_mismatch";
  if (!["capture", "refund", "void", "settle"].includes(input.operation)) return "invalid_operation";
  if (order.currency !== "EUR" || payment.currency !== "EUR" || input.currency !== "EUR") return "invalid_currency";
  if (input.operation !== "void" && input.operation !== "settle") {
    if (cents(input.amount) == null || cents(input.amount) <= 0) return "invalid_amount";
  }
  if (cents(order.total) == null || cents(payment.authorizedAmount ?? payment.amount) == null) return "invalid_amount";
  if (cents(order.total) !== cents(payment.authorizedAmount ?? payment.amount)) return "amount_mismatch";
  return null;
}

function loadLedger(payment) {
  const existing = ledgers.get(payment.id);
  if (existing) return existing;
  const authorizedCents = cents(payment.authorizedAmount ?? payment.amount);
  const capturedCents = cents(payment.capturedAmount || 0) || 0;
  const refundedCents = cents(payment.refundedAmount || 0) || 0;
  const state = payment.status === "SANDBOX_HOLD" ? "AUTHORIZED" : payment.status;
  const row = {
    state,
    authorizedCents,
    capturedCents,
    refundedCents,
    captureApplied: capturedCents > 0 || payment.status === "CAPTURED" || payment.captured === true,
    pending: null,
  };
  ledgers.set(payment.id, row);
  return row;
}

function validateBusiness(input, ledger) {
  const payment = input.payment;
  if (input.operation === "settle") return "settlement_not_supported";
  if (input.operation === "capture" || input.operation === "void") {
    if (!AUTHORIZED.has(String(payment.status || "")) || payment.approved !== true) return "unauthorized_payment";
    if (payment.captured === true || payment.realMoneyMovement === true) return "duplicate_capture";
  }
  if (input.operation === "capture") {
    if (ledger.captureApplied || ledger.state === "CAPTURED" || ledger.state === "REFUNDED" || ledger.state === "CANCELLED") {
      return "duplicate_capture";
    }
    if (cents(input.amount) > ledger.authorizedCents) return "capture_exceeds_authorization";
  }
  if (input.operation === "refund") {
    if (ledger.capturedCents <= 0) return "refund_without_capture";
    const remaining = ledger.capturedCents - ledger.refundedCents;
    if (cents(input.amount) > remaining) return "refund_exceeds_captured";
  }
  if (input.operation === "void") {
    if (ledger.capturedCents > 0 || ledger.state !== "AUTHORIZED") return "invalid_transition";
    if (input.amount != null && cents(input.amount) !== ledger.authorizedCents) return "invalid_amount";
  }
  return null;
}

function applyDryRun(input, ledger, key) {
  const connector = createPaymentConnector(input.provider || "stripe");
  if (!connector || connector.ok === false) {
    return block(input, "unknown_provider", { idempotencyKey: key });
  }
  if (input.operation === "capture") {
    const transition = paymentStatus({ from: "AUTHORIZED", event: "capture" });
    const rehearsal = connector.capture({ amount: input.amount, currency: input.currency });
    if (!transition.ok || rehearsal.moneyMoved !== false) return block(input, "invalid_transition", { idempotencyKey: key });
    ledger.capturedCents = cents(input.amount);
    ledger.state = transition.to;
    ledger.captureApplied = true;
    return remember(input, ledger, baseResult(input, ledger, "dry_run", {
      ok: true,
      idempotencyKey: key,
      reconciliation: "rehearsal",
      voided: false,
    }));
  }
  if (input.operation === "refund") {
    const amount = cents(input.amount);
    const full = ledger.refundedCents + amount === ledger.capturedCents;
    if (full) {
      const transition = paymentStatus({ from: "CAPTURED", event: "refund" });
      if (!transition.ok) return block(input, "invalid_transition", { idempotencyKey: key });
      ledger.state = transition.to;
    }
    const connectorRefund = connector.refund({});
    ledger.refundedCents += amount;
    return remember(input, ledger, baseResult(input, ledger, "dry_run", {
      ok: true,
      idempotencyKey: key,
      reconciliation: "rehearsal",
      connectorCode: connectorRefund.code,
      partial: !full,
    }));
  }
  const transition = paymentStatus({ from: "AUTHORIZED", event: "cancel" });
  if (!transition.ok) return block(input, "invalid_transition", { idempotencyKey: key });
  ledger.state = transition.to;
  return remember(input, ledger, baseResult(input, ledger, "dry_run", {
    ok: true,
    idempotencyKey: key,
    reconciliation: "rehearsal",
    voided: true,
  }));
}

async function withTransport(input, ledger, key, transport) {
  let response;
  try {
    response = await transport({
      idempotencyKey: key,
      operation: input.operation,
      paymentId: input.payment.id,
      orderId: input.order.id,
      amount: input.amount,
      currency: input.currency,
    });
  } catch (error) {
    const uncertain = error?.name === "AbortError" || error?.code === "timeout" || error?.uncertain === true;
    return remember(input, ledger, baseResult(input, ledger, uncertain ? "pending_reconciliation" : "psp_unavailable", {
      idempotencyKey: key,
      uncertain,
      reconciliation: uncertain ? "uncertain" : "failed",
      retryAllowed: false,
    }));
  }
  if (response?.uncertain === true || response?.status === 202) {
    return remember(input, ledger, baseResult(input, ledger, "pending_reconciliation", {
      idempotencyKey: key,
      uncertain: true,
      reconciliation: "uncertain",
    }));
  }
  if (response?.rejected === true || Number(response?.status) >= 400) {
    return remember(input, ledger, baseResult(input, ledger, "psp_rejected", {
      idempotencyKey: key,
      reconciliation: "failed",
    }));
  }
  return applyDryRun(input, ledger, key);
}

function armingBlock(input, key) {
  const flag = input.operation === "refund" ? REFUND_ARM : CAPTURE_ARM;
  const field = input.operation === "refund" ? "refundArmed" : "captureArmed";
  if (armed(input, flag, field)) return null;
  return block(input, input.operation === "refund" ? "psp_refund_not_armed" : "psp_capture_not_armed", {
    idempotencyKey: key,
  });
}

function liveBlocked(input, ledger, key) {
  const host = String(input.approvedHost || process.env[HOST_FLAG] || "").trim().toLowerCase();
  if (!host) {
    return remember(input, ledger, baseResult(input, ledger, "psp_host_not_approved", {
      idempotencyKey: key,
      reconciliation: "blocked",
    }));
  }
  const decision = evaluateEgress({
    destinationUrl: `https://${host}/v1/${input.operation}`,
    payload: { classification: "public" },
  });
  if (!decision.allowed) {
    return remember(input, ledger, baseResult(input, ledger, "egress_denied", {
      idempotencyKey: key,
      reconciliation: "blocked",
      egressCode: decision.code,
    }));
  }
  return remember(input, ledger, baseResult(input, ledger, "live_psp_not_verified", {
    idempotencyKey: key,
    reconciliation: "blocked",
  }));
}

async function executeControlledPspOperation(input = {}, options = {}) {
  const invalid = validateStructure(input);
  if (invalid) return block(input, invalid);
  const safety = evaluatePspSafety();
  if (!safety.ok) return block(input, safety.code);

  const ledger = loadLedger(input.payment);
  if (ledger.pending) {
    return { ...ledger.pending, duplicateOperation: true, retryAllowed: false, networkAttempted: false };
  }
  const key = operationKey(input);
  if (terminal.has(key)) {
    const prior = terminal.get(key);
    reconciliation.push({
      idempotencyKey: key,
      orderId: prior.orderId,
      paymentId: prior.paymentId,
      operation: prior.operation,
      code: prior.code,
      status: "duplicate",
      uncertain: prior.uncertain === true,
      duplicate: true,
      moneyMoved: false,
    });
    return { ...prior, duplicateOperation: true, retryAllowed: false, networkAttempted: false };
  }
  if (!dryRunRequested(input)) {
    const missingArm = armingBlock(input, key);
    if (missingArm) return missingArm;
  }
  const business = validateBusiness(input, ledger);
  if (business) return block(input, business, { idempotencyKey: key, reconciliation: business === "duplicate_capture" ? "duplicate" : "blocked" });
  if (!dryRunRequested(input)) return liveBlocked(input, ledger, key);
  if (typeof options.transport === "function") return withTransport(input, ledger, key, options.transport);
  return applyDryRun(input, ledger, key);
}

function getPspAudit() {
  return auditLog.map((entry) => ({ ...entry }));
}

function getPspReconciliation() {
  return reconciliation.map((entry) => ({ ...entry }));
}

function clearPspState() {
  terminal.clear();
  ledgers.clear();
  auditLog.length = 0;
  reconciliation.length = 0;
}

module.exports = {
  CAPTURE_ARM,
  REFUND_ARM,
  HOST_FLAG,
  executeControlledPspOperation,
  evaluatePspSafety,
  getPspAudit,
  getPspReconciliation,
  clearPspState,
};
