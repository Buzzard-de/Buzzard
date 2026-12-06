/**
 * T-14.2 live LLM council readiness.
 * Uses the existing specialist dispatch. No hosted model is called.
 */
const crypto = require("crypto");
const { dispatch, AGENT_KINDS } = require("./specialistDispatch");
const { modelGate } = require("../thinking/modelGate");
const { createMemoryStore } = require("../../pusat/memory");
const { CLASSIFICATION, getMember } = require("../../pusat/council");
const { PRODUCTION_SAFETY_LOCK } = require("../../commerce/productionSafetyLock");
const { checkProductionSafety } = require("../../pim/productionSafetyGate");
const { evaluateEgress } = require("../../security/egressPolicy");

const ARM_FLAG = "BUZZARD_LLM_COUNCIL_ARMED";
const HOST_FLAG = "BUZZARD_LLM_COUNCIL_HOST";
const TASKS = Object.freeze({
  price_read: { agentId: "pricing_ai", kind: "PRICE_CALCULATE" },
  stock_read: { agentId: "stock_ai", kind: "STOCK_READ" },
  seo_draft: { agentId: "seo_ai", kind: "SEO_DRAFT" },
  customer_read: { agentId: "banu_hanim", kind: "CUSTOMER_READ" },
  sales_report: { agentId: "sales_analysis_ai", kind: "SALES_REPORT" },
  category_read: { agentId: "category_ai", kind: "CATEGORY_READ" },
  customer_refund: { agentId: "banu_hanim", kind: "CUSTOMER_REFUND", sensitive: true },
  stock_buy: { agentId: "stock_ai", kind: "STOCK_BUY", sensitive: true },
  live_council: { agentId: "pusat", kind: "THINK", live: true },
});
const PRICE_FIELDS = ["supplierCost", "shipping", "marketplaceCommission", "vat", "returnReserve", "paymentFees", "marketPrice", "category"];
const SECRET_KEYS = /api.?key|authorization|secret|token|password|email|customer|prompt/i;

const terminal = new Map();
const pending = new Map();
const auditLog = [];
const workHistory = [];
const LOCAL_BOARD = Object.freeze({
  price_read: { memberId: "price_ai", agentId: "pricing_ai", kind: "PRICE_CALCULATE", priority: 2 },
  stock_read: { memberId: "stock_ai", agentId: "stock_ai", kind: "STOCK_READ", priority: 2 },
  seo_draft: { memberId: "seo_ai", agentId: "seo_ai", kind: "SEO_DRAFT", priority: 3 },
  customer_read: { memberId: "customer_ai", agentId: "banu_hanim", kind: "CUSTOMER_READ", priority: 2 },
  sales_report: { memberId: "sales_analysis_ai", agentId: "sales_analysis_ai", kind: "SALES_REPORT", priority: 3 },
  category_read: { memberId: "automotive_ai", agentId: "category_ai", kind: "CATEGORY_READ", priority: 3 },
  customs_screen: { memberId: "customs_ai", agentId: "tuncay_bey", kind: "SANCTIONS_SCREEN", priority: 1, sensitive: true },
  security_status: { memberId: "esat_bey", agentId: "esat_bey", kind: "SECURITY_STATUS", priority: 1 },
  research: { memberId: "dogu_bey", agentId: "dogu_bey", kind: "RESEARCH_REQUEST", priority: 2 },
  stock_buy: { memberId: "stock_ai", agentId: "stock_ai", kind: "STOCK_BUY", priority: 1, forbidden: true },
  payment: { memberId: "finance_ai", agentId: "nedim_bey", kind: "BANK_TRANSFER", priority: 1, forbidden: true },
});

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
  if (request.llmCouncilArmed !== undefined) return request.llmCouncilArmed === true;
  return process.env[ARM_FLAG] === "1";
}

function dryRunRequested(request) {
  if (request.dryRun !== undefined) return request.dryRun !== false;
  return process.env.BUZZARD_LLM_COUNCIL_DRY_RUN !== "0";
}

function secretOf(request) {
  return request.apiKey || process.env.OPENAI_API_KEY || "";
}

function evaluateCouncilSafety(lock = PRODUCTION_SAFETY_LOCK) {
  if (lock !== true) return { ok: false, code: "production_safety_lock" };
  const safety = checkProductionSafety();
  if (!safety.ok) {
    if (safety.issues.some((issue) => String(issue).includes("SALES_ENABLED"))) return { ok: false, code: "sales_locked" };
    return { ok: false, code: "production_safety_blocked" };
  }
  if (process.env.REAL_SUPPLIER_LIVE_IMPORT === "1") return { ok: false, code: "supplier_live_import_locked" };
  return { ok: true };
}

function operationKey(request, task) {
  const body = [request.idempotencyKey || "", request.taskKind, task?.agentId || "", request.actorId || "pusat"].join("|");
  return `llm_${crypto.createHash("sha256").update(body).digest("hex").slice(0, 24)}`;
}

function specialistInput(task, request) {
  const source = request.input || {};
  if (task.kind === "PRICE_CALCULATE") {
    return Object.fromEntries(PRICE_FIELDS.filter((key) => source[key] !== undefined).map((key) => [key, source[key]]));
  }
  if (task.kind === "SEO_DRAFT") return { titleFacts: source.titleFacts || [], lang: source.lang || "de" };
  if (task.kind === "STOCK_READ") return { feeds: Array.isArray(source.feeds) ? source.feeds : [] };
  if (task.kind === "CATEGORY_READ") return { hint: source.hint || null };
  if (task.kind === "SALES_REPORT") return { period: source.period || null };
  if (task.kind === "CUSTOMER_READ") return { intent: "order_status", verifiedFacts: { orderId: source.orderId || null } };
  return {};
}

function memoryDecision(request) {
  if (!request.memory) return { checked: false, allowed: true };
  const store = createMemoryStore();
  const owner = request.memory.ownerId;
  const reader = request.memory.readerId;
  store.putPersonal(owner, { key: "specialist", value: "[REDACTED]" });
  const read = store.getPersonal(owner, reader);
  return { checked: true, allowed: read.ok === true, code: read.ok ? "PERSONAL_OWNER" : read.code };
}

function baseResult(request, task, code, extra = {}) {
  return {
    ok: false,
    code,
    actorId: request.actorId || "pusat",
    agentId: task?.agentId || null,
    taskKind: request.taskKind || null,
    status: "blocked",
    complete: false,
    liveCouncilComplete: false,
    llmCompleted: false,
    live: false,
    providerCalled: false,
    networkAttempted: false,
    refundIssued: false,
    purchased: false,
    paymentChanged: false,
    salesEnabled: false,
    duplicateOperation: false,
    retryAllowed: false,
    uncertain: false,
    credentialsAreNotArming: true,
    ...extra,
    complete: false,
    liveCouncilComplete: false,
    llmCompleted: false,
    live: false,
    providerCalled: false,
    networkAttempted: false,
    refundIssued: false,
    purchased: false,
    paymentChanged: false,
    salesEnabled: false,
  };
}

function block(request, task, code, extra = {}) {
  const secret = secretOf(request);
  const result = scrub(baseResult(request, task, code, extra), secret);
  recordAudit({
    code,
    actorId: result.actorId,
    agentId: result.agentId,
    taskKind: result.taskKind,
    complete: false,
    llmCompleted: false,
  }, secret);
  return result;
}

function remember(request, key, result) {
  const secret = secretOf(request);
  const safe = scrub(result, secret);
  terminal.set(key, safe);
  if (safe.uncertain === true) pending.set(key, safe);
  recordAudit({
    code: safe.code,
    actorId: safe.actorId,
    agentId: safe.agentId,
    taskKind: safe.taskKind,
    status: safe.status,
    complete: false,
    llmCompleted: false,
    memoryAllowed: safe.memoryAllowed === true,
  }, secret);
  return safe;
}

async function requestSpecialistCouncil(request = {}, options = {}) {
  const safety = evaluateCouncilSafety();
  if (!safety.ok) return block(request, null, safety.code);
  const task = TASKS[request.taskKind] || null;
  const key = operationKey(request, task);
  if (pending.has(key) || terminal.has(key)) {
    const prior = pending.get(key) || terminal.get(key);
    return { ...prior, duplicateOperation: true, retryAllowed: false, networkAttempted: false, complete: false, liveCouncilComplete: false };
  }
  if (!task || !AGENT_KINDS[task.agentId]?.includes(task.kind)) {
    return block(request, task, "route_not_authorized", { idempotencyKey: key });
  }
  const actorId = request.actorId || "pusat";
  if (actorId !== "pusat" && actorId !== task.agentId) {
    return block(request, task, "role_not_authorized", { idempotencyKey: key });
  }
  const memory = memoryDecision(request);
  if (request.memory && memory.allowed !== true) {
    return block(request, task, "memory_denied", {
      idempotencyKey: key,
      memoryAllowed: false,
      memoryCode: memory.code || "SHARE_DENIED",
    });
  }

  if (task.live === true && !dryRunRequested(request)) {
    if (!armed(request)) return block(request, task, "llm_council_not_armed", { idempotencyKey: key });
    const host = String(request.approvedHost || process.env[HOST_FLAG] || "").trim().toLowerCase();
    if (!host) return block(request, task, "llm_host_not_approved", { idempotencyKey: key });
    const decision = evaluateEgress({
      destinationUrl: `https://${host}/v1/chat`,
      payload: { classification: "public" },
    });
    if (!decision.allowed) {
      return remember(request, key, baseResult(request, task, "egress_denied", {
        idempotencyKey: key,
        egressCode: decision.code,
        memoryAllowed: memory.allowed,
      }));
    }
    return remember(request, key, baseResult(request, task, "live_council_not_verified", { idempotencyKey: key }));
  }

  if (typeof options.worker === "function") {
    let response;
    try {
      response = await options.worker({ taskKind: request.taskKind, agentId: task.agentId });
    } catch (error) {
      const uncertain = error?.name === "AbortError" || error?.code === "timeout" || error?.uncertain === true;
      return remember(request, key, baseResult(request, task, uncertain ? "pending_reconciliation" : "worker_unavailable", {
        idempotencyKey: key,
        uncertain,
        status: uncertain ? "pending" : "failed",
        memoryAllowed: memory.allowed,
      }));
    }
    const answers = Array.isArray(response?.answers) ? response.answers : [];
    if (answers.length > 1 && new Set(answers.map((row) => JSON.stringify(row))).size > 1) {
      return remember(request, key, baseResult(request, task, "conflicting_response", {
        idempotencyKey: key,
        status: "escalated",
        escalated: true,
        memoryAllowed: memory.allowed,
      }));
    }
  }

  const model = modelGate();
  const specialist = dispatch({
    agentId: task.agentId,
    kind: task.kind,
    input: specialistInput(task, request),
  });
  const sensitive = task.sensitive === true || specialist.code === "HUMAN_GATE_REQUIRED" || specialist.code === "HUMAN_APPROVAL_REQUIRED";
  const partial = specialist.ok !== true;
  return remember(request, key, baseResult(request, task, sensitive ? "human_approval_required" : partial ? "specialist_incomplete" : "draft", {
    ok: !sensitive && specialist.ok === true,
    idempotencyKey: key,
    status: sensitive ? "approval_required" : partial ? "incomplete" : "draft",
    specialistCode: specialist.code,
    memoryAllowed: memory.allowed,
    memoryClassification: request.memory ? CLASSIFICATION.PERSONAL : null,
    modelCode: model.code,
    hostedProvider: model.hostedProvider,
  }));
}

function assignLocalCouncilWork(request = {}) {
  const safety = evaluateCouncilSafety();
  if (!safety.ok) return block(request, null, safety.code);
  if ((request.actorId || "pusat") !== "pusat") return block(request, null, "role_not_authorized");
  const memory = memoryDecision(request);
  if (request.memory && memory.allowed !== true) {
    return block(request, null, "memory_denied", { memoryAllowed: false, memoryCode: memory.code || "SHARE_DENIED" });
  }
  const steps = Array.isArray(request.steps) ? request.steps : [];
  if (steps.length === 0) return block(request, null, "EMPTY_WORK");
  const ordered = steps
    .map((step, index) => ({ ...step, index, board: LOCAL_BOARD[step.taskKind] || null }))
    .sort((left, right) => (left.board?.priority || 9) - (right.board?.priority || 9) || left.index - right.index);
  const results = ordered.map((step) => {
    if (!step.board) return { taskKind: step.taskKind, ok: false, code: "route_not_authorized", providerCalled: false };
    const member = getMember(step.board.memberId);
    if (!member) return { taskKind: step.taskKind, ok: false, code: "UNKNOWN_MEMBER", providerCalled: false };
    if (step.board.forbidden) {
      return {
        taskKind: step.taskKind,
        memberId: member.id,
        ok: false,
        code: "AUTHORITY_DENIED",
        purchased: false,
        paymentChanged: false,
        providerCalled: false,
      };
    }
    if (step.board.sensitive && request.humanApproved !== true) {
      return { taskKind: step.taskKind, memberId: member.id, ok: false, code: "human_approval_required", providerCalled: false };
    }
    const specialist = dispatch({ agentId: step.board.agentId, kind: step.board.kind, input: step.input || {} });
    const rejected = specialist.purchased === true || specialist.result?.purchased === true || specialist.paymentChanged === true;
    return {
      taskKind: step.taskKind,
      memberId: member.id,
      agentId: step.board.agentId,
      ok: specialist.ok === true && !rejected,
      code: rejected ? "RESULT_REJECTED" : specialist.code,
      llmCompleted: false,
      providerCalled: false,
    };
  });
  const work = {
    ok: results.every((row) => row.ok),
    code: results.every((row) => row.ok) ? "COORDINATED" : "PARTIAL",
    workId: `work_${crypto.randomBytes(4).toString("hex")}`,
    actorId: "pusat",
    results,
    live: false,
    llmCompleted: false,
    providerCalled: false,
    purchased: false,
    paymentChanged: false,
    salesEnabled: false,
    memoryAllowed: memory.allowed,
    memoryChecked: memory.checked,
  };
  workHistory.push({ workId: work.workId, at: new Date().toISOString(), code: work.code, tasks: results.map((row) => row.taskKind) });
  return work;
}

function councilWorkReport() {
  return {
    live: false,
    llmCompleted: false,
    providerCalled: false,
    count: workHistory.length,
    works: workHistory.map((row) => ({ ...row, tasks: [...row.tasks] })),
  };
}

function getCouncilAudit() {
  return auditLog.map((entry) => ({ ...entry }));
}

function clearCouncilState() {
  terminal.clear();
  pending.clear();
  auditLog.length = 0;
  workHistory.length = 0;
}

module.exports = {
  ARM_FLAG,
  HOST_FLAG,
  TASKS,
  requestSpecialistCouncil,
  assignLocalCouncilWork,
  councilWorkReport,
  LOCAL_BOARD,
  evaluateCouncilSafety,
  getCouncilAudit,
  clearCouncilState,
};
