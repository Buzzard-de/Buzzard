/**
 * T-21.3 production rehearsal readiness.
 * A synthetic walk-through is not a live rehearsal. No provider is contacted.
 */
const crypto = require("crypto");
const os = require("os");
const path = require("path");
const { PRODUCTION_SAFETY_LOCK } = require("./productionSafetyLock");
const { checkProductionSafety } = require("../pim/productionSafetyGate");
const { evaluateEgress } = require("../security/egressPolicy");
const { evaluateSalesGate } = require("../salesSafetyGate");
const { runSyntheticCustomerJourney, SAMPLE } = require("./syntheticCustomerJourney");
const { runValidationPipeline } = require("../pim/productValidationPipeline");
const { evaluateCommercialStock } = require("./commercialCore");
const { calculate, MIN_NET } = require("../finance/unifiedPricing");
const { paymentStatus } = require("../finance/bankingAdapter");
const { executeControlledPspOperation, clearPspState } = require("../finance/pspCaptureRefundGate");
const { submitControlledSupplierOrder, clearSupplierSubmissionState } = require("./supplierOrderSubmission");
const { quoteCarrierRates, clearCarrierRateState } = require("../logistics/carrierRateGate");
const { previewMarketplacePublication, clearMarketplacePublishState } = require("../marketplace/marketplacePublishGate");
const { dispatch } = require("../buzzardNative/core/specialistDispatch");
const { createApprovalCenter, RISK } = require("../pusat/humanApproval");
const { createMultiMemory } = require("../buzzardNative/core/multiMemory");
const { decideOutcome } = require("./sanctionsScreen");
const { check } = require("../buzzardNative/core/permissionEngine");
const { createDurableTaskQueue } = require("../pusat/durableTaskQueue");
const { explainReserve, POOL_COUNTRIES } = require("./taxPools");

const ARM_FLAG = "BUZZARD_PRODUCTION_REHEARSAL_ARMED";
const HOST_FLAG = "BUZZARD_PRODUCTION_REHEARSAL_HOST";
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
  if (request.productionRehearsalArmed !== undefined) return request.productionRehearsalArmed === true;
  return process.env[ARM_FLAG] === "1";
}

function dryRunRequested(request) {
  if (request.dryRun !== undefined) return request.dryRun !== false;
  return process.env.BUZZARD_PRODUCTION_REHEARSAL_DRY_RUN !== "0";
}

function secretOf(request) {
  return request.apiKey || process.env.PRODUCTION_REHEARSAL_TOKEN || "";
}

function evaluateRehearsalSafety(lock = PRODUCTION_SAFETY_LOCK) {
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
    productionRun: false,
    live: false,
    executed: false,
    captured: false,
    moneyMoved: false,
    refundIssued: false,
    supplierSubmitted: false,
    shipmentCreated: false,
    published: false,
    filed: false,
    networkAttempted: false,
    salesEnabled: false,
    duplicateOperation: false,
    retryAllowed: false,
    uncertain: false,
    credentialsAreNotArming: true,
    completion: "NOT_VERIFIED_COMPLETE",
    ...extra,
    productionRun: false,
    live: false,
    captured: false,
    moneyMoved: false,
    refundIssued: false,
    supplierSubmitted: false,
    shipmentCreated: false,
    published: false,
    filed: false,
    networkAttempted: false,
    salesEnabled: false,
    completion: "NOT_VERIFIED_COMPLETE",
  };
}

function block(request, code, extra = {}) {
  const secret = secretOf(request);
  const result = scrub(seal({ code, ...extra }), secret);
  recordAudit({ code, productionRun: false, live: false }, secret);
  return result;
}

function remember(request, key, result) {
  const secret = secretOf(request);
  const safe = scrub(result, secret);
  terminal.set(key, safe);
  if (safe.uncertain === true) pending.set(key, safe);
  recordAudit({ code: safe.code, productionRun: false, uncertain: safe.uncertain === true }, secret);
  return safe;
}

function operationKey(parts) {
  return `e2e_${crypto.createHash("sha256").update(parts.join("|")).digest("hex").slice(0, 24)}`;
}

function timeoutError() {
  const error = new Error("synthetic timeout");
  error.name = "AbortError";
  error.code = "timeout";
  return error;
}

async function syntheticScenarios() {
  const incomplete = runValidationPipeline({});
  const journey = runSyntheticCustomerJourney();
  const validation = journey.workflow.find((step) => step.id === "product_validation");
  const payment = journey.workflow.find((step) => step.id === "payment_gate");
  const supplier = journey.workflow.find((step) => step.id === "supplier_routing");
  const orderStep = journey.workflow.find((step) => step.id === "order_validation");
  const emptyStock = evaluateCommercialStock({
    supplierStock: 0,
    reservedStock: 0,
    updatedAt: new Date().toISOString(),
  });
  const thin = calculate({
    actorId: "pricing_ai",
    supplierCost: 50,
    shipping: 10,
    marketplaceCommission: 5,
    vat: 0,
    returnReserve: 2,
    paymentFees: 2,
    marketPrice: 55,
    category: "automotive",
  });
  const authorized = paymentStatus({ from: "CREATED", event: "authorize" });
  const psp = await executeControlledPspOperation({
    operation: "capture",
    currency: "EUR",
    amount: 10,
    order: { id: "ord_syn_rehearsal", persisted: true, currency: "EUR", total: 10 },
    payment: {
      id: "pay_syn_rehearsal",
      persisted: true,
      orderId: "ord_syn_rehearsal",
      currency: "EUR",
      authorizedAmount: 10,
      status: "AUTHORIZED",
      approved: true,
      captured: false,
      capturedAmount: 0,
      refundedAmount: 0,
    },
  }, {
    transport: async () => {
      throw timeoutError();
    },
  });
  const supplierOrder = {
    id: "ord_syn_supplier",
    persisted: true,
    status: "CONFIRMED",
    supplierId: "sup-dry",
    currency: "EUR",
    shipping: 0,
    total: 20,
    paymentStatus: "AUTHORIZED",
    supplierOrderArmed: true,
    payment: { status: "AUTHORIZED", approved: true, captured: false, realMoneyMovement: false },
    supplierMapping: {
      supplierId: "sup-dry",
      lines: [{ sku: "SYN-1", supplierSku: "S-1", productId: "p1" }],
    },
    items: [{
      productId: "p1",
      sku: "SYN-1",
      supplierSku: "S-1",
      quantity: 1,
      unitPrice: 20,
      availableStock: 5,
    }],
  };
  const supplierTimeout = await submitControlledSupplierOrder(supplierOrder, {
    transport: async () => {
      throw timeoutError();
    },
  });
  const supplierAgain = await submitControlledSupplierOrder(supplierOrder, {
    transport: async () => ({ status: 200, submitted: true }),
  });
  const carrier = await quoteCarrierRates({
    origin: { country: "DE", postalCode: "10115" },
    destination: { country: "DE", postalCode: "80331" },
    weightKg: 1,
    dimensions: { lengthCm: 20, widthCm: 15, heightCm: 10 },
    serviceLevel: "standard",
    currency: "EUR",
    carriers: ["DHL"],
    idempotencyKey: "rehearsal-dhl",
  }, {
    transport: async () => {
      throw timeoutError();
    },
  });
  const listing = await previewMarketplacePublication({ channel: "not-a-channel", country: "DE" });
  const refund = dispatch({ agentId: "banu_hanim", kind: "CUSTOMER_REFUND", input: { orderId: "ord_syn_rehearsal" } });
  const approvals = createApprovalCenter({
    dbPath: path.join(os.tmpdir(), `buzzard-rehearsal-${crypto.randomBytes(4).toString("hex")}.sqlite`),
  });
  let approval;
  let selfDecision;
  let humanApproval;
  let humanRejection;
  try {
    approval = approvals.submit({
      action: "CUSTOMER_REFUND",
      requestedBy: "banu_hanim",
      reason: "Synthetic refund stays with a person",
      risk: RISK.CRITICAL,
      payload: { orderId: "ord_syn_rehearsal" },
      taskId: "refund-pending",
    });
    selfDecision = approvals.decide({ id: approval.item?.id, approved: true, actorId: "banu_hanim" });
    const held = approvals.submit({
      action: "CUSTOMER_REFUND",
      requestedBy: "banu_hanim",
      reason: "Human approval does not execute the refund",
      risk: RISK.CRITICAL,
      payload: { orderId: "ord_syn_rehearsal" },
      taskId: "refund-approved",
    });
    humanApproval = approvals.decide({ id: held.item?.id, approved: true, actorId: "human" });
    const refused = approvals.submit({
      action: "CUSTOMER_REFUND",
      requestedBy: "banu_hanim",
      reason: "Human rejection",
      risk: RISK.CRITICAL,
      payload: { orderId: "ord_syn_rehearsal" },
      taskId: "refund-rejected",
    });
    humanRejection = approvals.decide({ id: refused.item?.id, approved: false, actorId: "human" });
  } finally {
    approvals.close();
  }
  const memory = createMultiMemory();
  memory.put({
    actorId: "sinan_bey",
    ownerId: "sinan_bey",
    type: "personal",
    key: "rehearsal",
    value: "synthetic-note",
  });
  const cross = memory.get({ actorId: "esat_bey", ownerId: "sinan_bey", type: "personal", key: "rehearsal" });
  const sanctions = decideOutcome({ retrievedAt: new Date().toISOString(), exactMatch: true });
  const denied = check("sinan_bey", "PAYMENT_ACTIVATE");
  const queuePath = path.join(os.tmpdir(), `buzzard-rehearsal-queue-${process.pid}.sqlite`);
  const queue = createDurableTaskQueue({ dbPath: queuePath });
  let worker;
  try {
    const queued = queue.enqueue({
      title: "rehearsal",
      ownerId: "pusat",
      assigneeId: "sinan_bey",
      idempotencyKey: "rehearsal-worker",
    });
    const again = queue.enqueue({
      title: "rehearsal",
      ownerId: "pusat",
      assigneeId: "sinan_bey",
      idempotencyKey: "rehearsal-worker",
    });
    const unauthorized = queue.enqueue({ title: "no", ownerId: "not_an_agent", assigneeId: "sinan_bey" });
    queue.registerWorker({ workerId: "rehearsal-worker", identity: "sinan_bey" });
    const leased = queue.lease({ workerId: "rehearsal-worker" });
    worker = {
      duplicate: again.duplicate === true && again.task?.id === queued.task?.id,
      denied: unauthorized.ok === false && unauthorized.code === "PERMISSION_DENIED",
      state: leased.task?.state || null,
      completed: leased.task?.state === "COMPLETED",
    };
  } finally {
    queue.close();
  }
  const reserve = explainReserve(10000);
  clearPspState();
  clearSupplierSubmissionState();
  clearCarrierRateState();
  clearMarketplacePublishState();
  const carrierRow = (carrier.rates || []).find((row) => row.carrier === "DHL") || carrier;
  return {
    productEligible: validation?.ok === true && validation.output?.pipelineOk === true && incomplete.blocked === true,
    published: false,
    missingStock: emptyStock.sellable === false && emptyStock.sync?.purchase === false,
    profitRejected: thin.publish === false && thin.undercutBlockedByMinNet === true && thin.livePublish === false,
    minNet: MIN_NET,
    paymentState: authorized.to,
    paymentCaptured: payment?.output?.captured === false && psp.captured !== true && psp.moneyMoved !== true,
    paymentTimeout: psp.code === "pending_reconciliation" && psp.retryAllowed === false,
    supplierPurchase: supplier?.output?.speculativeBuy === false,
    supplierTimeout: supplierTimeout.code === "pending_reconciliation" && supplierTimeout.retryAllowed === false,
    supplierDuplicate: supplierAgain.duplicateOperation === true && supplierAgain.supplierSubmitted !== true,
    carrierIsolated: carrierRow.code === "timeout" && carrierRow.shipmentCreated === false && carrier.shipmentCreated !== true,
    listingPublished: listing.published === true,
    listingCode: listing.code,
    refundCode: refund.code,
    approvalStatus: approval?.item?.status || null,
    selfApproval: selfDecision?.code || null,
    approvedNotExecuted: humanApproval?.item?.status === "APPROVED" && psp.captured === false && psp.moneyMoved !== true,
    rejected: humanRejection?.item?.status === "REJECTED",
    approvalExecuted: false,
    approvalStates: {
      suggested: refund.code === "HUMAN_GATE_REQUIRED",
      drafted: orderStep?.output?.supplierPurchase === false && (orderStep?.output?.drafted || 0) >= 1,
      pendingApproval: approval?.item?.status === "WAITING_APPROVAL",
      approvedNotExecuted: humanApproval?.item?.status === "APPROVED",
      executed: false,
      rejected: humanRejection?.item?.status === "REJECTED",
      failed: false,
      pendingReconciliation: psp.code === "pending_reconciliation",
    },
    identityRestricted: cross.ok === false,
    sanctionsOutcome: sanctions.outcome,
    sanctionsCode: sanctions.code,
    aiDenied: denied.ok === false,
    queueDuplicate: worker.duplicate === true,
    queueDenied: worker.denied === true,
    workerIncomplete: worker.completed === false,
    journeyOk: journey.ok === true,
    journeyCaptured: journey.workflow.every((step) => step.output?.captured !== true && step.output?.moneyMoved !== true && step.output?.refundIssued !== true),
    salesLocked: journey.salesEnabled === false,
    reserveRate: reserve.reserveRate,
    reserveCountries: POOL_COUNTRIES.length,
    germanySeparate: !POOL_COUNTRIES.includes("DE"),
    actuals: false,
    sku: SAMPLE.sku,
  };
}

async function requestProductionRehearsal(request = {}, options = {}) {
  const safety = evaluateRehearsalSafety();
  if (!safety.ok) return block(request, safety.code);
  if (request.production === true || (Array.isArray(request.ports) && (request.ports.includes(3000) || request.ports.includes(3001)))) {
    return block(request, "production_rehearsal_blocked");
  }
  const key = operationKey([request.idempotencyKey || "synthetic-rehearsal"]);
  if (pending.has(key) || terminal.has(key)) {
    const prior = pending.get(key) || terminal.get(key);
    return {
      ...prior,
      duplicateOperation: true,
      retryAllowed: false,
      networkAttempted: false,
      productionRun: false,
      live: false,
    };
  }
  const scenarios = await syntheticScenarios();
  const shared = {
    idempotencyKey: key,
    scenarios,
    classification: {
      software: "SOFTWARE_IMPLEMENTED",
      production: "BLOCKED_EXTERNAL",
      approval: "HUMAN_APPROVAL_REQUIRED",
      live: "LIVE_OPERATION_NOT_VERIFIED",
    },
  };
  if (!dryRunRequested(request)) {
    if (!armed(request)) return remember(request, key, seal({ code: "production_rehearsal_not_armed", ...shared }));
    const host = String(request.approvedHost || process.env[HOST_FLAG] || "").trim().toLowerCase();
    if (!host) return remember(request, key, seal({ code: "rehearsal_host_not_approved", ...shared }));
    const decision = evaluateEgress({
      destinationUrl: `https://${host}/rehearsal`,
      payload: { classification: "finance" },
    });
    if (!decision.allowed) {
      return remember(request, key, seal({ code: "egress_denied", egressCode: decision.code, ...shared }));
    }
    return remember(request, key, seal({ code: "production_rehearsal_not_verified", ...shared }));
  }
  if (typeof options.transport === "function") {
    try {
      const response = await options.transport({ idempotencyKey: key });
      if (response?.uncertain === true || response?.status === 202) {
        return remember(request, key, seal({ code: "pending_reconciliation", uncertain: true, executed: false, ...shared }));
      }
    } catch (error) {
      const uncertain = error?.name === "AbortError" || error?.code === "timeout" || error?.uncertain === true;
      return remember(request, key, seal({
        code: uncertain ? "pending_reconciliation" : "rehearsal_unavailable",
        uncertain,
        executed: false,
        ...shared,
      }));
    }
  }
  return remember(request, key, seal({
    code: "synthetic_rehearsal_not_production",
    ...shared,
  }));
}

function getProductionRehearsalAudit() {
  return auditLog.map((entry) => ({ ...entry }));
}

function clearProductionRehearsalState() {
  terminal.clear();
  pending.clear();
  auditLog.length = 0;
  clearPspState();
  clearSupplierSubmissionState();
  clearCarrierRateState();
  clearMarketplacePublishState();
}

module.exports = {
  ARM_FLAG,
  HOST_FLAG,
  requestProductionRehearsal,
  evaluateRehearsalSafety,
  getProductionRehearsalAudit,
  clearProductionRehearsalState,
};
