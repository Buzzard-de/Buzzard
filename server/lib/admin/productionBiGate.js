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
const localFacts = new Map();
const factAttempts = new Map();
const transfers = [];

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

function moneyField(value) {
  if (value == null || value === "") return { present: false, cents: null };
  if (!Number.isInteger(value) || value < 0) return { invalid: true };
  return { present: true, cents: value };
}

function periodOf(observedAt) {
  const day = observedAt.slice(0, 10);
  const date = new Date(`${day}T00:00:00Z`);
  const start = Date.UTC(date.getUTCFullYear(), 0, 1);
  const week = Math.floor((date.getTime() - start) / 86400000 / 7) + 1;
  return { day, week: `${date.getUTCFullYear()}-W${String(week).padStart(2, "0")}`, month: day.slice(0, 7) };
}

function recordTransfer(sourceId, code, ok, extra = {}) {
  const entry = { sourceId, code, ok, at: new Date().toISOString(), warehouseConnected: false, ...extra };
  transfers.push(entry);
  return entry;
}

function emptyBucket() {
  return {
    recognizedCents: 0,
    grossCents: 0,
    netCents: 0,
    vatCents: 0,
    reserveCents: 0,
    uncollectedCents: 0,
    orders: 0,
    returns: 0,
    cancels: 0,
    recognizedCount: 0,
    vatFinal: false,
  };
}

function addBucket(bucket, fact) {
  if (fact.recognizedCents != null) {
    bucket.recognizedCents += fact.recognizedCents;
    bucket.recognizedCount += 1;
  }
  if (fact.grossCents != null) bucket.grossCents += fact.grossCents;
  if (fact.netCents != null) bucket.netCents += fact.netCents;
  if (fact.vatCents != null) bucket.vatCents += fact.vatCents;
  if (fact.reserveCents != null) bucket.reserveCents += fact.reserveCents;
  if (fact.uncollectedCents != null) bucket.uncollectedCents += fact.uncollectedCents;
  if (fact.orderId && !fact.cancelled) bucket.orders += 1;
  if (fact.returned) bucket.returns += 1;
  if (fact.cancelled) bucket.cancels += 1;
  bucket.vatFinal = bucket.vatFinal || fact.vatUsedAsFinal === true;
}

function ingestLocalFact(input = {}) {
  const safety = evaluateBiSafety();
  if (!safety.ok) return { ok: false, code: safety.code, warehouseConnected: false, actuals: false };
  const sourceId = String(input.sourceId || "");
  if (!/^src_[a-z0-9_]+$/.test(sourceId)) return recordTransfer(sourceId || "missing", "SOURCE_ID_INVALID", false);
  if (localFacts.has(sourceId)) return recordTransfer(sourceId, "DUPLICATE", false, { retryable: false });
  const attempts = (factAttempts.get(sourceId) || 0) + 1;
  factAttempts.set(sourceId, attempts);
  const source = String(input.source || "");
  const observedAt = String(input.observedAt || "");
  if (!source || !/^\d{4}-\d{2}-\d{2}T/.test(observedAt)) {
    const exhausted = attempts >= 2;
    return recordTransfer(sourceId, exhausted ? "RETRY_EXHAUSTED" : "SOURCE_REQUIRED", false, { retryable: !exhausted, attempts });
  }
  const country = countryKey(input.country);
  if (!/^[A-Z]{2}$/.test(country)) return recordTransfer(sourceId, "COUNTRY_REQUIRED", false);
  const fields = ["collectedCents", "uncollectedCents", "grossCents", "netCents", "vatCents", "reserveCents"].map((name) => moneyField(input[name]));
  if (fields.some((field) => field.invalid)) return recordTransfer(sourceId, "MONEY_INVALID", false);
  const [collected, uncollected, gross, net, vat, reserve] = fields;
  const vatVerified = input.vatStatus === "VERIFIED";
  if (vatVerified && gross.present && net.present && vat.present && gross.cents !== net.cents + vat.cents) {
    return recordTransfer(sourceId, "CONSISTENCY_FAILED", false);
  }
  const fact = {
    ok: true,
    code: "ACCEPTED_LOCAL",
    sourceId,
    source,
    observedAt,
    period: periodOf(observedAt),
    country,
    germanySeparate: country === "DE",
    productId: input.productId || null,
    categoryId: input.categoryId || null,
    orderId: input.orderId || null,
    supplierId: input.supplierId || null,
    grossCents: gross.present ? gross.cents : null,
    netCents: net.present ? net.cents : null,
    vatCents: vatVerified && vat.present ? vat.cents : null,
    vatStatus: vatVerified ? "VERIFIED" : (input.vatStatus || "UNVERIFIED"),
    vatUsedAsFinal: vatVerified && vat.present,
    reserveCents: reserve.present ? reserve.cents : null,
    recognizedCents: collected.present ? collected.cents : null,
    uncollectedCents: uncollected.present ? uncollected.cents : null,
    stockQty: Number.isInteger(input.stockQty) && input.stockQty >= 0 ? input.stockQty : null,
    priceCents: Number.isInteger(input.priceCents) && input.priceCents >= 0 ? input.priceCents : null,
    returned: input.returned === true,
    cancelled: input.cancelled === true,
    campaignId: input.campaignId || null,
    aiTaskId: input.aiTaskId || null,
    aiOk: input.aiOk === true,
    sourceTimed: true,
    actuals: false,
    warehouseConnected: false,
  };
  localFacts.set(sourceId, fact);
  transfers.push({ sourceId, code: fact.code, ok: true, at: new Date().toISOString(), warehouseConnected: false });
  return fact;
}

function localBiReport() {
  const germany = emptyBucket();
  const other = emptyBucket();
  const periods = { day: {}, week: {}, month: {} };
  const products = {};
  const suppliers = {};
  const marketing = {};
  let aiOk = 0;
  let aiFailed = 0;
  for (const fact of localFacts.values()) {
    addBucket(fact.country === "DE" ? germany : other, fact);
    for (const key of ["day", "week", "month"]) {
      const bucket = fact.period[key];
      periods[key][bucket] = periods[key][bucket] || { germany: emptyBucket(), other: emptyBucket() };
      addBucket(fact.country === "DE" ? periods[key][bucket].germany : periods[key][bucket].other, fact);
    }
    if (fact.productId) {
      products[fact.productId] = {
        categoryId: fact.categoryId,
        stockQty: fact.stockQty,
        priceCents: fact.priceCents,
        country: fact.country,
      };
    }
    if (fact.supplierId) suppliers[fact.supplierId] = (suppliers[fact.supplierId] || 0) + 1;
    if (fact.campaignId) marketing[fact.campaignId] = (marketing[fact.campaignId] || 0) + 1;
    if (fact.aiTaskId) {
      if (fact.aiOk) aiOk += 1;
      else aiFailed += 1;
    }
  }
  return {
    warehouseConnected: false,
    actuals: false,
    mixed: false,
    germany,
    other,
    periods,
    products,
    suppliers,
    marketing,
    aiTasks: { ok: aiOk, failed: aiFailed },
    transfers: transfers.map((row) => ({ ...row })),
    consistencyFailures: transfers.filter((row) => row.code === "CONSISTENCY_FAILED").length,
    duplicates: transfers.filter((row) => row.code === "DUPLICATE").length,
  };
}

function getProductionBiAudit() {
  return auditLog.map((entry) => ({ ...entry }));
}

function clearProductionBiState() {
  terminal.clear();
  pending.clear();
  auditLog.length = 0;
  localFacts.clear();
  factAttempts.clear();
  transfers.length = 0;
}

module.exports = {
  ARM_FLAG,
  HOST_FLAG,
  requestProductionBi,
  ingestLocalFact,
  localBiReport,
  evaluateBiSafety,
  getProductionBiAudit,
  clearProductionBiState,
};
