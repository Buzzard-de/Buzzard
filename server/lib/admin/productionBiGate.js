/**
 * T-19.2 production BI readiness.
 * A local report is not a warehouse result. No BI host is contacted.
 */
const crypto = require("crypto");
const { PRODUCTION_SAFETY_LOCK } = require("../commerce/productionSafetyLock");
const { checkProductionSafety } = require("../pim/productionSafetyGate");
const { evaluateEgress } = require("../security/egressPolicy");
const { evaluateSalesGate } = require("../salesSafetyGate");
const { explainReserve, POOL_COUNTRIES } = require("../commerce/taxPools");
const { can } = require("../rbac");

const ARM_FLAG = "BUZZARD_BI_WAREHOUSE_ARMED";
const HOST_FLAG = "BUZZARD_BI_WAREHOUSE_HOST";
const FIGURES = Object.freeze([
  "grossSales",
  "productCosts",
  "shippingCosts",
  "commissions",
  "paymentFees",
  "refunds",
  "operatingExpenses",
  "vatEstimate",
]);
const SECRET_KEYS = /api.?key|authorization|secret|token|password|email|customer/i;

const terminal = new Map();
const pending = new Map();
const auditLog = [];

function scrub(value, secret) {
  if (!secret || value == null) return value;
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

function armed(request) {
  if (request.biWarehouseArmed !== undefined) return request.biWarehouseArmed === true;
  return process.env[ARM_FLAG] === "1";
}

function dryRunRequested(request) {
  if (request.dryRun !== undefined) return request.dryRun !== false;
  return process.env.BUZZARD_BI_WAREHOUSE_DRY_RUN !== "0";
}

function secretOf(request) {
  return request.apiKey || process.env.BI_WAREHOUSE_TOKEN || "";
}

function evaluateBiSafety(lock = PRODUCTION_SAFETY_LOCK) {
  if (lock !== true) return { ok: false, code: "production_safety_lock" };
  const safety = checkProductionSafety();
  if (!safety.ok) {
    if (safety.issues.some((issue) => String(issue).includes("SALES_ENABLED"))) return { ok: false, code: "sales_locked" };
    return { ok: false, code: "production_safety_blocked" };
  }
  if (process.env.REAL_SUPPLIER_LIVE_IMPORT === "1") return { ok: false, code: "supplier_live_import_locked" };
  const sales = evaluateSalesGate();
  if (sales.status !== "LOCKED") return { ok: false, code: "sales_locked" };
  return { ok: true };
}

function seal(extra = {}) {
  return {
    ok: false,
    warehouseConnected: false,
    actuals: false,
    customerExported: false,
    completed: false,
    networkAttempted: false,
    salesEnabled: false,
    duplicateOperation: false,
    retryAllowed: false,
    uncertain: false,
    credentialsAreNotArming: true,
    cashCents: null,
    ...extra,
    ok: false,
    warehouseConnected: false,
    actuals: false,
    customerExported: false,
    completed: false,
    networkAttempted: false,
    salesEnabled: false,
    cashCents: null,
  };
}

function block(request, code, extra = {}) {
  const secret = secretOf(request);
  const result = scrub(seal({ code, ...extra }), secret);
  recordAudit({ code, warehouseConnected: false, actuals: false }, secret);
  return result;
}

function remember(request, key, result) {
  const secret = secretOf(request);
  const safe = scrub(result, secret);
  terminal.set(key, safe);
  if (safe.uncertain === true) pending.set(key, safe);
  recordAudit({ code: safe.code, country: safe.country || null, warehouseConnected: false, actuals: false, uncertain: safe.uncertain === true }, secret);
  return safe;
}

function operationKey(parts) {
  return `bi_${crypto.createHash("sha256").update(parts.join("|")).digest("hex").slice(0, 24)}`;
}

function countryKey(country) {
  const code = String(country || "").trim().toUpperCase();
  return code === "GR" ? "EL" : code;
}

function cents(value) {
  return Number.isInteger(value) && value >= 0 ? value : null;
}

function reportFigures(request) {
  const country = countryKey(request.country);
  if (!country) return { ok: false, code: "country_required" };
  const amounts = {};
  for (const name of FIGURES) {
    const value = cents(request[name]);
    if (value == null) return { ok: false, code: "missing_figure", figure: name };
    amounts[name] = value;
  }
  const deductions = amounts.productCosts + amounts.shippingCosts + amounts.commissions
    + amounts.paymentFees + amounts.refunds + amounts.operatingExpenses;
  const netIncome = amounts.grossSales - deductions;
  if (country === "DE") {
    return {
      ok: true,
      country,
      amounts,
      netIncomeCents: netIncome,
      reserveCents: null,
      reserveRate: null,
      profitCents: null,
      germanySeparate: true,
    };
  }
  if (!POOL_COUNTRIES.includes(country)) return { ok: false, code: "not_a_pool_country", country };
  if (netIncome < 0) {
    return {
      ok: true,
      country,
      amounts,
      netIncomeCents: netIncome,
      reserveCents: 0,
      reserveRate: null,
      profitCents: null,
      lossCents: Math.abs(netIncome),
    };
  }
  const reserve = explainReserve(netIncome);
  return {
    ok: true,
    country,
    amounts,
    netIncomeCents: netIncome,
    reserveCents: reserve.reserve,
    reserveRate: reserve.reserveRate,
    profitCents: netIncome - reserve.reserve,
    lossCents: null,
  };
}

function taskCheck(request) {
  const task = request.task;
  if (!task) return { ok: true };
  if (task.completedBy && task.actorId && task.completedBy === task.actorId) {
    return { ok: false, code: "self_completion_denied" };
  }
  if (task.approvalActor && task.actorId && task.approvalActor === task.actorId) {
    return { ok: false, code: "self_approval_denied" };
  }
  if (task.state === "timeout") return { ok: false, code: "task_timeout" };
  if (task.state === "failed") return { ok: false, code: "task_failed" };
  if (task.state === "pending") return { ok: false, code: "task_pending" };
  return { ok: true };
}

async function requestProductionBi(request = {}, options = {}) {
  const safety = evaluateBiSafety();
  if (!safety.ok) return block(request, safety.code);
  if (request.claimsLive === true) return block(request, "simulated_status_rejected");
  const role = String(request.role || "staff");
  if (request.export === true && can(role, "analytics.export") !== true) {
    return block(request, "export_denied", { role });
  }
  if (request.customerExport === true) return block(request, "customer_export_denied");
  const task = taskCheck(request);
  if (!task.ok) return block(request, task.code);
  const figures = reportFigures(request);
  if (!figures.ok) return block(request, figures.code, { country: figures.country, figure: figures.figure });
  const key = operationKey([
    request.idempotencyKey || "",
    figures.country,
    String(figures.amounts.grossSales),
    String(figures.netIncomeCents),
  ]);
  if (pending.has(key) || terminal.has(key)) {
    const prior = pending.get(key) || terminal.get(key);
    return { ...prior, duplicateOperation: true, retryAllowed: false, networkAttempted: false, actuals: false, warehouseConnected: false };
  }
  const shared = {
    idempotencyKey: key,
    country: figures.country,
    grossCents: figures.amounts.grossSales,
    netIncomeCents: figures.netIncomeCents,
    vatEstimateCents: figures.amounts.vatEstimate,
    reserveCents: figures.reserveCents,
    reserveRate: figures.reserveRate,
    profitCents: figures.profitCents,
    lossCents: figures.lossCents || null,
    germanySeparate: figures.germanySeparate === true,
    source: "local_json",
  };
  if (figures.germanySeparate === true) return remember(request, key, seal({ code: "germany_separate", ...shared }));
  if (figures.lossCents) return remember(request, key, seal({ code: "loss_estimate", ...shared }));
  if (!dryRunRequested(request)) {
    if (!armed(request)) return remember(request, key, seal({ code: "bi_warehouse_not_armed", ...shared }));
    const host = String(request.approvedHost || process.env[HOST_FLAG] || "").trim().toLowerCase();
    if (!host) return remember(request, key, seal({ code: "bi_host_not_approved", ...shared }));
    const decision = evaluateEgress({
      destinationUrl: `https://${host}/query`,
      payload: { classification: "finance" },
    });
    if (!decision.allowed) {
      return remember(request, key, seal({ code: "egress_denied", egressCode: decision.code, ...shared }));
    }
    return remember(request, key, seal({ code: "bi_warehouse_not_verified", ...shared }));
  }
  if (typeof options.transport === "function") {
    try {
      const response = await options.transport({ idempotencyKey: key });
      if (response?.uncertain === true || response?.status === 202) {
        return remember(request, key, seal({ code: "pending_reconciliation", uncertain: true, ...shared }));
      }
      if (Number(response?.status) >= 500 || response?.unavailable === true) {
        return remember(request, key, seal({ code: "bi_warehouse_unavailable", ...shared }));
      }
    } catch (error) {
      const uncertain = error?.name === "AbortError" || error?.code === "timeout" || error?.uncertain === true;
      return remember(request, key, seal({
        code: uncertain ? "pending_reconciliation" : "bi_warehouse_unavailable",
        uncertain,
        ...shared,
      }));
    }
  }
  return remember(request, key, seal({ code: "local_json_not_warehouse", ...shared }));
}

function getProductionBiAudit() {
  return auditLog.map((entry) => ({ ...entry }));
}

function clearProductionBiState() {
  terminal.clear();
  pending.clear();
  auditLog.length = 0;
}

module.exports = {
  ARM_FLAG,
  HOST_FLAG,
  requestProductionBi,
  evaluateBiSafety,
  getProductionBiAudit,
  clearProductionBiState,
};
