/**
 * Supplier pipeline error recovery (exponential backoff, human gate on live).
 */
const { SUPPLIER_ERROR_CODE } = require("../../core/supplierIntegrationConstants");

const RETRYABLE = new Set([
  SUPPLIER_ERROR_CODE.NETWORK_BLOCKED,
  SUPPLIER_ERROR_CODE.TIMEOUT,
  SUPPLIER_ERROR_CODE.RATE_LIMITED,
  "networkBlocked",
  "TIMEOUT",
]);

function planSupplierRecovery(error = {}, { attempt = 1, maxAttempts = 3 } = {}) {
  const code = error.code || error.errorCode || "UNKNOWN";
  if (!RETRYABLE.has(code)) {
    return {
      ok: false,
      retry: false,
      code,
      live: false,
      escalate: "HUMAN_REVIEW",
    };
  }
  if (attempt >= maxAttempts) {
    return {
      ok: false,
      retry: false,
      code: "MAX_ATTEMPTS",
      attempts: attempt,
      live: false,
      escalate: "HUMAN_REVIEW",
    };
  }
  const backoffMs = Math.min(60_000, 500 * 2 ** (attempt - 1));
  return {
    ok: true,
    retry: true,
    attempt: attempt + 1,
    backoffMs,
    live: false,
    dryRunOnly: true,
  };
}

function runSupplierRecovery(error = {}, { maxAttempts = 3 } = {}) {
  const requested = Number(maxAttempts);
  const ceiling = Number.isFinite(requested) ? Math.max(1, Math.min(Math.floor(requested), 8)) : 3;
  const errorCode = error.code || error.errorCode || "UNKNOWN";
  const steps = [];
  let attempt = 1;
  let guard = 0;
  while (guard < ceiling + 2) {
    guard += 1;
    const plan = planSupplierRecovery(error, { attempt, maxAttempts: ceiling });
    steps.push({
      errorCode,
      planCode: plan.code,
      retry: plan.retry === true,
      live: plan.live === true,
      attempt,
      nextAttempt: plan.attempt || null,
      backoffMs: plan.backoffMs || 0,
      escalate: plan.escalate || null,
    });
    if (plan.live !== false || plan.retry !== true) break;
    if (!Number.isFinite(plan.attempt) || plan.attempt <= attempt) break;
    attempt = plan.attempt;
  }
  const final = steps[steps.length - 1] || null;
  return {
    ok: Boolean(final && final.retry === false && final.live === false),
    live: false,
    externalCall: false,
    bounded: steps.length <= ceiling,
    steps: steps.length,
    final,
    record: steps,
  };
}

module.exports = { planSupplierRecovery, runSupplierRecovery, RETRYABLE };