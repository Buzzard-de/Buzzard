/**
 * Pusat execution loop over the durable queue. Isolated SQLite. Not a hosted factory.
 */
const path = require("path");
const { createDurableTaskQueue } = require("./durableTaskQueue");
const { createIdempotencyService } = require("./idempotencyService");
const { createMemoryStore } = require("./memory");
const { createApprovalCenter } = require("./humanApproval");
const { dispatch, AGENT_KINDS } = require("../buzzardNative/core/specialistDispatch");
const { verifyDispatch } = require("./dispatchVerify");
const { ids, getAgent } = require("../buzzardNative/core/identityRegistry");
const { canUse } = require("../buzzardNative/core/capabilityRegistry");
const { openDurableFile } = require("./durable");
const { approvalInputHash } = require("../buzzardNative/core/specialists/brandDraft");
const { isSalesEnabled } = require("../salesMode");
const { modelGate, consultReasoning } = require("../buzzardNative/thinking/modelGate");
const aslan = require("../buzzardNative/core/aslanBey");
const council = require("./council");
const {
  authorizeCouncilTask,
  bindCouncilResult,
  councilCannotApprove,
  isCouncilOnlyAssignee,
  readSharedForCouncil,
} = require("./councilBridge");
const { createExceptionStore } = require("./exceptionStore");
const esat = require("../security/esatBey");
const { check } = require("../buzzardNative/core/permissionEngine");

const SENSITIVE_KEY = /secret|password|token|authorization|cookie|card|iban|cvv/i;

function loadOptionalModule(modulePath) {
  try {
    return { ok: true, module: require(modulePath), code: null };
  } catch (error) {
    const missing = error && (error.code === "MODULE_NOT_FOUND" || /Cannot find module/.test(String(error.message || "")));
    return {
      ok: false,
      module: null,
      code: missing ? "SPEECH_MODULE_MISSING" : "SPEECH_MODULE_LOAD_FAILED",
    };
  }
}

function absentSpeechResult(code) {
  return {
    ok: false,
    code: code || "PROVIDER_ABSENT",
    bytes: 0,
    wav: null,
    audio: false,
    naturalSpeech: false,
    officialVoiceUsed: false,
    personalActive: false,
    modelCreated: false,
    realPersonalAudio: false,
    fallback: false,
    provider: null,
    requestedProvider: null,
    modelFile: null,
    turkishNatural: false,
    ownVoice: false,
    personalAsset: "BLOCKED_ASSET",
    sharedVoice: false,
    synthetic: false,
    voiceId: null,
    sha256: null,
  };
}

function speakForAgentSafe(input) {
  const loaded = loadOptionalModule("../voice/personalVoice");
  if (!loaded.ok || typeof loaded.module.speakForAgent !== "function") {
    return absentSpeechResult(loaded.code || "SPEECH_MODULE_MISSING");
  }
  try {
    return loaded.module.speakForAgent(input);
  } catch {
    return absentSpeechResult("SPEECH_MODULE_LOAD_FAILED");
  }
}

function speakNaturalSafe(input) {
  const loaded = loadOptionalModule("../voice/naturalSpeech");
  if (!loaded.ok || typeof loaded.module.speakNatural !== "function") {
    return absentSpeechResult(loaded.code || "SPEECH_MODULE_MISSING");
  }
  try {
    return loaded.module.speakNatural(input);
  } catch {
    return absentSpeechResult("SPEECH_MODULE_LOAD_FAILED");
  }
}

function councilAssetsSafe() {
  const loaded = loadOptionalModule("../voice/naturalSpeech");
  if (!loaded.ok || typeof loaded.module.councilAssets !== "function") {
    return { ok: false, code: loaded.code || "SPEECH_MODULE_MISSING", live: false, members: [] };
  }
  try {
    return loaded.module.councilAssets();
  } catch {
    return { ok: false, code: "SPEECH_MODULE_LOAD_FAILED", live: false, members: [] };
  }
}

function turkishCatalogSafe() {
  const loaded = loadOptionalModule("../voice/turkishCatalog");
  if (!loaded.ok || typeof loaded.module.turkishCatalog !== "function") {
    return { ok: false, code: loaded.code || "SPEECH_MODULE_MISSING", live: false, entries: [], missingPronunciation: "UNKNOWN" };
  }
  try {
    return loaded.module.turkishCatalog();
  } catch {
    return { ok: false, code: "SPEECH_MODULE_LOAD_FAILED", live: false, entries: [], missingPronunciation: "UNKNOWN" };
  }
}

function redactMemoryValue(value) {
  if (Array.isArray(value)) return value.map(redactMemoryValue);
  if (!value || typeof value !== "object") return value;
  const clean = {};
  for (const [key, item] of Object.entries(value)) {
    clean[key] = SENSITIVE_KEY.test(key) ? "[redacted]" : redactMemoryValue(item);
  }
  return clean;
}

function siblingDbPath(dbPath, suffix) {
  const resolved = path.resolve(String(dbPath || ""));
  return `${resolved}.${suffix}.sqlite`;
}

const LIFECYCLE = Object.freeze([
  "RECEIVED",
  "CLASSIFIED",
  "QUEUED",
  "ASSIGNED",
  "RUNNING",
  "WAITING_FOR_DEPENDENCY",
  "WAITING_FOR_HUMAN_APPROVAL",
  "RETRYING",
  "VERIFYING",
  "COMPLETED",
  "FAILED",
  "CANCELLED",
]);

const CLASSIFIERS = Object.freeze([
  { re: /sat[ıi]n al|purchase stock/i, code: "HUMAN_GATE_REQUIRED" },
  { re: /sat[ıi][şs].{0,12}(aç|ac)|sales unlock|enable sales/i, code: "SALES_LOCKED" },
  { re: /yay[ıi]n|publish/i, domain: "publish", priority: "P0" },
  { re: /fiyat|price|preis|k[âa]r/i, domain: "price", priority: "P1" },
  { re: /stok|envanter|lager/i, domain: "stock", priority: "P1" },
  { re: /güvenlik|security|sicherheit|adli/i, domain: "security", priority: "P0" },
  { re: /vergi|steuer|\btax\b/i, domain: "tax", priority: "P1" },
  { re: /gümrük|yapt[ıi]r[ıi]m|sanction|customs/i, domain: "customs", priority: "P1" },
  { re: /ara[şs]t[ıi]r|research|kategori/i, domain: "research", priority: "P2" },
  { re: /marka|brand/i, domain: "brand", priority: "P2" },
  { re: /kampanya|influencer/i, domain: "campaign", priority: "P2" },
  { re: /\bseo\b/i, domain: "seo", priority: "P2" },
  { re: /mü[şs]teri|customer/i, domain: "customer", priority: "P1" },
  { re: /sat[ıi][şs] analiz|sales report/i, domain: "sales", priority: "P2" },
  { re: /telefon|ça[ğg]r[ıi]|phone/i, domain: "phone", priority: "P1" },
  { re: /kod|mimar|software|yaz[ıi]l[ıi]m/i, domain: "software", priority: "P1" },
  { re: /durum|merhaba|\bstatus\b|mevcut|buzzard/i, domain: "coordination", priority: "P2" },
]);

function withPhase(payload, phase) {
  const phases = Array.isArray(payload.phases) ? payload.phases.slice() : [];
  if (phases[phases.length - 1] !== phase) phases.push(phase);
  return { ...payload, lifecycle: phase, phases };
}

function classifyRequest(text) {
  const hit = CLASSIFIERS.find((row) => row.re.test(String(text || "")));
  if (!hit) return { ok: false, code: "UNCLASSIFIED" };
  if (hit.code) return { ok: false, code: hit.code };
  return { ok: true, domain: hit.domain, priority: hit.priority };
}

const STAFF_DUTY = Object.freeze({
  pusat: { kind: "ASSIGN_TASK", input: {} },
  sinan_bey: { kind: "ANALYZE_CODE", input: {} },
  esat_bey: { kind: "SECURITY_STATUS", input: {} },
  dogu_bey: { kind: "RESEARCH_REQUEST", input: { topic: "categories", question: "local_only" } },
  nedim_bey: { kind: "TAX_SPLIT", input: { netProfit: 10, taxEstimate: 1, country: "DE" } },
  tuncay_bey: { kind: "SANCTIONS_SCREEN", input: {} },
  amelia: { kind: "BRAND_DRAFT", input: { product: "catalog" } },
  adrian: { kind: "BRAND_DRAFT", input: { product: "catalog" } },
  mira: { kind: "CAMPAIGN_ANALYZE", input: { rows: [] } },
  leon: { kind: "CAMPAIGN_ANALYZE", input: { rows: [] } },
  stock_ai: { kind: "STOCK_READ", input: { feeds: [] } },
  category_ai: { kind: "CATEGORY_READ", input: {} },
  pricing_ai: {
    kind: "PRICE_CALCULATE",
    input: { supplierCost: 10, shipping: 2, marketplaceCommission: 1, vat: 2, returnReserve: 0.5, paymentFees: 0.4, category: "other" },
  },
  seo_ai: { kind: "SEO_DRAFT", input: { titleFacts: ["Bremsscheibe"], lang: "de" } },
  banu_hanim: { kind: "CUSTOMER_REPLY", input: { intent: "order_status", verifiedFacts: { orderId: "dry", answer: "not sent" } } },
  sales_analysis_ai: { kind: "SALES_REPORT", input: { rows: [{ units: 1, revenue: 10, returns: 0, net: 1 }] } },
  zeynep_hanim: { kind: "PHONE_SESSION", input: {} },
});

const STAFF_DOMAIN = Object.freeze({
  all: Object.keys(STAFF_DUTY),
  software: ["sinan_bey"],
  security: ["esat_bey"],
  research: ["dogu_bey"],
  tax: ["nedim_bey"],
  customs: ["tuncay_bey"],
  brand: ["amelia", "adrian"],
  campaign: ["mira", "leon"],
  stock: ["stock_ai"],
  category: ["category_ai"],
  price: ["pricing_ai"],
  seo: ["seo_ai"],
  customer: ["banu_hanim"],
  sales: ["sales_analysis_ai"],
  phone: ["zeynep_hanim"],
  coordination: ["pusat"],
  publish: ["amelia"],
});

const SECURITY_KINDS = Object.freeze(["SECURITY_STATUS", "INCIDENT_CLASSIFY", "SECURITY_REPORT", "STOCK_BUY"]);

function isSecuritySensitive(task) {
  const kind = task?.payload?.kind || "";
  return (
    task?.assigneeId === "esat_bey" ||
    SECURITY_KINDS.includes(kind) ||
    task?.payload?.domain === "security" ||
    task?.payload?.securitySensitive === true ||
    task?.payload?.classification === "restricted"
  );
}

function refuseSecurityDelegation(actorId, perm = "SECURITY_POLICY_CHANGE") {
  if (actorId !== "esat_bey") {
    return { ok: false, code: "PERMISSION_DENIED", actorId, perm, delegated: false };
  }
  const verdict = check("esat_bey", perm);
  return { ...verdict, delegated: false };
}

function createOrchestrator({ dbPath, approvalDbPath, idempotencyDbPath, memoryDbPath, sharedMemoryDbPath, exceptionDbPath } = {}) {
  const queue = createDurableTaskQueue({ dbPath });
  let memory;
  try {
    memory = createMemoryStore({
      dbPath: memoryDbPath || siblingDbPath(dbPath, "memory"),
      sharedDbPath: sharedMemoryDbPath || siblingDbPath(dbPath, "shared"),
    });
  } catch (error) {
    queue.close();
    throw error;
  }
  let approvalCenter;
  try {
    approvalCenter = createApprovalCenter({ dbPath: approvalDbPath || siblingDbPath(dbPath, "approvals") });
  } catch (error) {
    memory.close();
    queue.close();
    const err = new Error("APPROVAL_DB_BLOCKED");
    err.code = "APPROVAL_DB_BLOCKED";
    err.reason = error && error.code ? error.code : "APPROVAL_UNAVAILABLE";
    throw err;
  }
  let exceptions;
  try {
    exceptions = createExceptionStore({ dbPath: exceptionDbPath || siblingDbPath(dbPath, "exceptions") });
  } catch (error) {
    memory.close();
    approvalCenter.close();
    queue.close();
    const err = new Error("EXCEPTION_DB_BLOCKED");
    err.code = "EXCEPTION_DB_BLOCKED";
    err.reason = error && error.code ? error.code : "EXCEPTION_UNAVAILABLE";
    throw err;
  }
  const Database = require("better-sqlite3");
  const idemDb = new Database(idempotencyDbPath || siblingDbPath(dbPath, "idempotency"));
  const idempotency = createIdempotencyService(idemDb);
  const taskOperations = new Map();
  let startupRecovery;
  try {
    startupRecovery = queue.recoverOnStartup({ holder: `orchestrator:${dbPath}` });
  } catch (error) {
    memory.close();
    approvalCenter.close();
    exceptions.close();
    idemDb.close();
    queue.close();
    const err = new Error("RECOVERY_FAILED");
    err.code = "RECOVERY_FAILED";
    err.reason = error && error.message ? error.message : "RECOVERY_FAILED";
    throw err;
  }
  if (!startupRecovery || startupRecovery.ok !== true) {
    memory.close();
    approvalCenter.close();
    exceptions.close();
    idemDb.close();
    queue.close();
    const err = new Error(startupRecovery?.code || "RECOVERY_FAILED");
    err.code = startupRecovery?.code || "RECOVERY_FAILED";
    err.reason = startupRecovery?.reason || startupRecovery?.code || "RECOVERY_FAILED";
    throw err;
  }

  function rememberTask(taskId, record) {
    try {
      const entry = memory.putPersonal("pusat", {
        key: taskId,
        taskId,
        value: redactMemoryValue({
          taskId,
          userId: "pusat",
          status: record.status || null,
          code: record.code || null,
          assigneeId: record.assigneeId || null,
          kind: record.kind || null,
          completed: record.status === "COMPLETED",
        }),
      });
      if (!entry || entry.key !== taskId || entry.userId !== "pusat") return { ok: false, code: "MEMORY_WRITE_FAILED" };
      const readBack = memory.getPersonal("pusat", "pusat");
      const stored = readBack.ok ? readBack.records.find((row) => row.key === taskId) : null;
      if (!stored || stored.value?.status !== (record.status || null)) {
        return { ok: false, code: "MEMORY_STATE_MISMATCH", taskId };
      }
      return { ok: true, taskId, key: entry.key, status: stored.value.status };
    } catch (error) {
      return { ok: false, code: error && error.code === "MEMORY_DB_BLOCKED" ? "MEMORY_DB_BLOCKED" : "MEMORY_WRITE_FAILED", reason: error && error.message ? error.message : "WRITE_FAILED" };
    }
  }

  function readTaskMemory(taskId, requesterId = "pusat") {
    const owned = memory.getPersonal("pusat", requesterId);
    if (!owned.ok) return owned;
    const records = owned.records.filter((row) => row.key === taskId);
    return { ok: true, records };
  }

  function approvalRecord(task) {
    try {
      const approvalId = task?.payload?.approvalId;
      if (!approvalId) return { ok: false, code: "APPROVAL_RECORD_MISSING" };
      const item = approvalCenter.list().find((row) => row.id === approvalId) || null;
      if (!item) return { ok: false, code: "APPROVAL_RECORD_MISSING" };
      if (item.task_id !== task.id) return { ok: false, code: "APPROVAL_TASK_MISMATCH" };
      return { ok: true, item };
    } catch (error) {
      return { ok: false, code: "APPROVAL_DB_BLOCKED", reason: error && error.message ? error.message : "APPROVAL_UNAVAILABLE" };
    }
  }

  function taskIdempotency(task) {
    const tracked = taskOperations.get(task.id);
    if (tracked) return tracked;
    if (task?.idempotencyKey) {
      return { operation: task.payload?.idempotencyOperation || "PUSAT_TASK", key: task.idempotencyKey };
    }
    return null;
  }

  function beginTaskIdempotency(spec) {
    if (!spec || !spec.idempotencyKey) return { ok: true, claimed: false, replayed: false };
    const operation = spec.idempotencyOperation || "PUSAT_TASK";
    const begun = idempotency.beginSync({
      operation,
      idempotencyKey: spec.idempotencyKey,
      payload: {
        title: spec.title || null,
        assigneeId: spec.assigneeId || null,
        ownerId: spec.ownerId || "pusat",
        kind: spec.kind || "THINK",
        input: spec.input || {},
        needsApproval: Boolean(spec.needsApproval),
        fingerprint: spec.idempotencyFingerprint || null,
      },
      actorId: spec.ownerId || "pusat",
    });
    if (begun.replayed) {
      const prior = begun.result || {};
      const priorTaskId = prior.taskId || begun.error?.taskId || null;
      return {
        ok: begun.status === "SUCCEEDED",
        duplicate: true,
        replayed: true,
        code: begun.status === "FAILED" ? "IDEMPOTENCY_REPLAY_FAILED" : prior.code || null,
        task: priorTaskId ? queue.get(priorTaskId) : null,
        status: begun.status,
        result: prior,
      };
    }
    return begun;
  }

  function finishTaskIdempotency(spec, result, failed) {
    if (!spec || !spec.idempotencyKey) return;
    const operation = spec.idempotencyOperation || "PUSAT_TASK";
    if (failed) idempotency.failSync({ operation, idempotencyKey: spec.idempotencyKey, error: { code: result.code || "FAILED", message: result.code || "FAILED", taskId: result.taskId || null } });
    else idempotency.completeSync({ operation, idempotencyKey: spec.idempotencyKey, result });
  }

  function recordException(taskId, { type, code, severity = "HIGH", message = null, details = {} } = {}) {
    const saved = exceptions.emit({ taskId, type, code, severity, message, details });
    if (!saved.ok || saved.persisted !== true) {
      return { ok: false, code: saved.code || "EXCEPTION_PERSIST_FAILED", persisted: false };
    }
    return saved;
  }

  function routeCriticalException(task, exceptionItem) {
    if (!task || !exceptionItem) return { ok: false, code: "EXCEPTION_PERSIST_FAILED" };
    const submitted = approvalCenter.submit({
      action: "CRITICAL_EXCEPTION",
      requestedBy: "pusat",
      reason: exceptionItem.code || "CRITICAL_EXCEPTION",
      risk: "CRITICAL",
      taskId: task.id,
      payload: { taskId: task.id, exceptionId: exceptionItem.id },
    });
    if (!submitted || submitted.ok === false || !submitted.item) {
      return { ok: false, code: "APPROVAL_SUBMIT_FAILED" };
    }
    const bound = exceptions.bindApproval(exceptionItem.id, submitted.item.id);
    if (!bound.ok) return bound;
    queue.setPayload(task.id, withPhase({
      ...(queue.get(task.id)?.payload || task.payload || {}),
      approvalId: submitted.item.id,
      approvalStatus: submitted.item.status || "WAITING_APPROVAL",
      criticalExceptionId: exceptionItem.id,
    }, "WAITING_FOR_HUMAN_APPROVAL"));
    queue.block(task.id, { reason: "CRITICAL_EXCEPTION" });
    rememberTask(task.id, {
      status: "WAITING_APPROVAL",
      code: exceptionItem.code || "CRITICAL_EXCEPTION",
      assigneeId: task.assigneeId,
      kind: task.payload?.kind || null,
    });
    return { ok: true, approval: submitted.item, exception: bound.item };
  }

  function failClosedTask(task, code, { critical = false, details = {} } = {}) {
    const recorded = recordException(task.id, {
      type: code,
      code,
      severity: critical ? "CRITICAL" : "HIGH",
      message: code,
      details,
    });
    if (!recorded.ok) {
      queue.failClosed(task.id, { reason: recorded.code || "EXCEPTION_PERSIST_FAILED" });
      return { taskId: task.id, status: "FAILED", code: recorded.code || "EXCEPTION_PERSIST_FAILED", ok: false, inventedSuccess: false };
    }
    if (critical) {
      const routed = routeCriticalException(task, recorded.item);
      if (!routed.ok) {
        queue.failClosed(task.id, { reason: routed.code || "APPROVAL_SUBMIT_FAILED" });
        return { taskId: task.id, status: "FAILED", code: routed.code || "APPROVAL_SUBMIT_FAILED", ok: false, inventedSuccess: false };
      }
      return {
        taskId: task.id,
        status: "GATED",
        code,
        approvalId: routed.approval.id,
        exceptionId: recorded.item.id,
        ran: false,
        inventedSuccess: false,
      };
    }
    queue.failClosed(task.id, { reason: code });
    rememberTask(task.id, { status: "FAILED", code, assigneeId: task.assigneeId, kind: task.payload?.kind || null });
    const tracked = taskIdempotency(task);
    if (tracked) idempotency.failSync({ operation: tracked.operation, idempotencyKey: tracked.key, error: { code, taskId: task.id } });
    return { taskId: task.id, status: "FAILED", code, exceptionId: recorded.item.id, inventedSuccess: false };
  }

  function securityGate(task) {
    if (!isSecuritySensitive(task)) return { ok: true, skipped: true };
    const kind = task.payload?.kind || "THINK";
    const inspectType = kind === "STOCK_BUY" ? "PURCHASE_ORDER" : kind === "INCIDENT_CLASSIFY" ? task.payload?.input?.type || "WATCH" : "WATCH";
    const verdict = esat.inspect({
      type: inspectType,
      details: { taskId: task.id, kind, assigneeId: task.assigneeId },
      actor: "pusat",
    });
    if (!verdict || verdict.persisted !== true) {
      return {
        ok: false,
        code: verdict?.code === "BLOCKED" ? "BLOCKED" : "ESAT_EVENT_PERSIST_FAILED",
        persisted: false,
        verdict,
      };
    }
    if (kind !== "STOCK_BUY" && verdict.hold === true) {
      return { ok: false, code: "SECURITY_HOLD", persisted: true, verdict };
    }
    return { ok: true, persisted: true, eventId: verdict.eventId, verdict };
  }

  function executeCouncilOnly(task) {
    const payload = task.payload || {};
    const auth = authorizeCouncilTask({
      fromId: payload.councilFromId || "pusat",
      assigneeId: payload.councilAssigneeId || task.requestedAssignee || task.assigneeId,
      classification: payload.classification || council.CLASSIFICATION.PUBLIC,
    });
    if (!auth.ok) {
      return { ok: false, code: auth.code, result: { ok: false, code: auth.code, taskId: task.id } };
    }
    const resultBody = {
      ok: true,
      taskId: task.id,
      councilTaskId: payload.councilTaskId,
      assigneeId: payload.councilAssigneeId || task.requestedAssignee || task.assigneeId,
      status: "RECORDED",
      live: false,
      llmCompleted: false,
    };
    const bound = bindCouncilResult({
      taskId: task.id,
      councilTaskId: payload.councilTaskId,
      assigneeId: resultBody.assigneeId,
      result: resultBody,
    });
    if (!bound.ok) return { ok: false, code: bound.code, result: resultBody };
    return {
      ok: true,
      code: "COUNCIL_RECORDED",
      agentId: resultBody.assigneeId,
      kind: "COUNCIL_TASK",
      llmCompleted: false,
      live: false,
      result: resultBody,
      council: bound,
    };
  }

  function schedule(spec) {
    const begun = beginTaskIdempotency(spec);
    if (begun.replayed || begun.code === "IDEMPOTENCY_CONFLICT" || begun.code === "IDEMPOTENCY_IN_PROGRESS") {
      return begun;
    }
    let councilTask = null;
    if (spec.councilFlow) {
      const fromId = spec.councilFromId || spec.fromId || "pusat";
      const assigneeId = spec.councilAssigneeId || spec.assigneeId;
      const classification = spec.classification || council.CLASSIFICATION.PUBLIC;
      const authorized = authorizeCouncilTask({ fromId, assigneeId, classification });
      if (!authorized.ok) {
        finishTaskIdempotency(spec, { code: authorized.code }, true);
        return authorized;
      }
      if (spec.councilTaskId) {
        councilTask = { id: spec.councilTaskId, fromId, assigneeId: authorized.assigneeId, classification, title: spec.title };
      } else {
        const created = council.createTask({ fromId, title: spec.title, assigneeId: authorized.assigneeId, classification });
        if (!created.ok) {
          finishTaskIdempotency(spec, { code: created.code }, true);
          return created;
        }
        councilTask = created.task;
      }
    }
    const queued = queue.enqueue(spec);
    if (queued.code === "IN_PROGRESS") {
      return { ...queued, code: "IDEMPOTENCY_IN_PROGRESS" };
    }
    if (!queued.ok || !queued.task || queued.duplicate) {
      if (begun.claimed && queued.code === "IDEMPOTENCY_CONFLICT") {
        finishTaskIdempotency(spec, { code: "IDEMPOTENCY_CONFLICT" }, true);
      }
      return queued;
    }
    if (spec.idempotencyKey) {
      taskOperations.set(queued.task.id, { operation: spec.idempotencyOperation || "PUSAT_TASK", key: spec.idempotencyKey });
      queue.setPayload(queued.task.id, { ...(queue.get(queued.task.id).payload || {}), idempotencyOperation: spec.idempotencyOperation || "PUSAT_TASK" });
    }
    let approval = null;
    if (spec.needsApproval) {
      approval = approvalCenter.submit({
        action: spec.kind || "THINK",
        requestedBy: spec.requestedBy || spec.assigneeId || "pusat",
        reason: spec.reason || "HUMAN_APPROVAL_REQUIRED",
        risk: spec.risk || "HIGH",
        taskId: queued.task.id,
        payload: { taskId: queued.task.id },
      });
      if (!approval || approval.ok === false || !approval.item) {
        queue.rejectTerminal(queued.task.id, "APPROVAL_SUBMIT_FAILED");
        finishTaskIdempotency(spec, { code: "APPROVAL_SUBMIT_FAILED", taskId: queued.task.id }, true);
        return { ok: false, code: "APPROVAL_SUBMIT_FAILED", task: queue.get(queued.task.id) };
      }
    }
    const stamped = queue.setPayload(queued.task.id, withPhase({
      ...queued.task.payload,
      domain: spec.domain || null,
      receivedAt: new Date().toISOString(),
      approvalId: approval?.item?.id || null,
      approvalStatus: approval?.item?.status || null,
      councilFlow: Boolean(spec.councilFlow),
      councilTaskId: councilTask?.id || spec.councilTaskId || null,
      councilFromId: spec.councilFromId || spec.fromId || (spec.councilFlow ? "pusat" : null),
      councilAssigneeId: councilTask?.assigneeId || spec.councilAssigneeId || null,
      classification: spec.classification || queued.task.payload?.classification || null,
      securitySensitive: spec.securitySensitive === true || spec.domain === "security",
      phases: ["RECEIVED", "CLASSIFIED", "QUEUED", "ASSIGNED"],
    }, spec.needsApproval ? "WAITING_FOR_HUMAN_APPROVAL" : "ASSIGNED"));
    if (spec.needsApproval) queue.block(queued.task.id, { reason: "HUMAN_APPROVAL_REQUIRED" });
    const memoryWrite = rememberTask(queued.task.id, {
      status: spec.needsApproval ? "WAITING_APPROVAL" : "QUEUED",
      assigneeId: stamped.task.assigneeId,
      kind: spec.kind || "THINK",
    });
    if (!memoryWrite.ok) {
      queue.failClosed(queued.task.id, { reason: memoryWrite.code || "MEMORY_WRITE_FAILED" });
      finishTaskIdempotency(spec, { code: memoryWrite.code || "MEMORY_WRITE_FAILED", taskId: queued.task.id }, true);
      return { ok: false, code: memoryWrite.code || "MEMORY_WRITE_FAILED", task: queue.get(queued.task.id), memory: memoryWrite };
    }
    return {
      ...queued,
      task: queue.get(queued.task.id),
      approval: approval ? approval.item : null,
      memory: memoryWrite,
      councilTask,
    };
  }

  function assignCouncilTask(spec = {}) {
    const fromId = spec.fromId || spec.councilFromId || "pusat";
    const assigneeId = spec.assigneeId;
    const classification = spec.classification || council.CLASSIFICATION.PUBLIC;
    const authorized = authorizeCouncilTask({ fromId, assigneeId, classification });
    if (!authorized.ok) return authorized;
    const created = council.createTask({
      fromId,
      title: spec.title,
      assigneeId: authorized.assigneeId,
      classification,
    });
    if (!created.ok) return created;
    const councilOnly = isCouncilOnlyAssignee(authorized.assigneeId);
    return schedule({
      ...spec,
      ownerId: "pusat",
      assigneeId: authorized.assigneeId,
      kind: spec.kind || (councilOnly ? "COUNCIL_TASK" : "THINK"),
      councilFlow: true,
      councilTaskId: created.task.id,
      councilFromId: fromId,
      councilAssigneeId: authorized.assigneeId,
      classification,
      securitySensitive: spec.securitySensitive === true || authorized.assigneeId === "esat_bey" || classification === "restricted",
    });
  }

  function lifecycleOf(task) {
    if (!task) return null;
    if (task.payload?.lifecycle === "CANCELLED" || task.state === "REJECTED") return "CANCELLED";
    if (task.state === "DEAD_LETTER" || task.state === "FAILED") return "FAILED";
    if (task.state === "BLOCKED_APPROVAL") return "WAITING_FOR_HUMAN_APPROVAL";
    if (task.state === "COMPLETED") return "COMPLETED";
    if (task.state === "RUNNING") return "RUNNING";
    const waiting = (task.dependsOn || []).some((depId) => queue.get(depId)?.state !== "COMPLETED");
    if (task.state === "QUEUED" && waiting) return "WAITING_FOR_DEPENDENCY";
    if (task.state === "QUEUED" && task.payload?.lifecycle === "RETRYING") return "RETRYING";
    if (task.state === "QUEUED") return "QUEUED";
    return task.payload?.lifecycle || task.state;
  }

  function executeTask(task) {
    if (!task) return { taskId: null, status: "FAILED", code: "NOT_FOUND" };
    if (task.state === "REJECTED" || task.state === "COMPLETED" || task.state === "FAILED" || task.state === "DEAD_LETTER") {
      return { taskId: task.id, status: task.state, code: "TASK_NOT_RUNNABLE" };
    }
    if (task.state === "BLOCKED_APPROVAL" || task.needsApproval || task.payload?.approvalId) {
      const approval = approvalRecord(task);
      if (!approval.ok) {
        queue.block(task.id, { reason: approval.code });
        return { taskId: task.id, status: "GATED", code: approval.code, ran: false };
      }
      if (approval.item.status === "REJECTED") {
        queue.rejectTerminal(task.id, "APPROVAL_REJECTED");
        return { taskId: task.id, status: "REJECTED", code: "APPROVAL_REJECTED", ran: false };
      }
      if (approval.item.status !== "APPROVED") {
        queue.block(task.id, { reason: "WAITING_APPROVAL" });
        return { taskId: task.id, status: "GATED", code: "WAITING_APPROVAL", ran: false };
      }
      if (task.payload?.approvalId && task.payload.approvalId !== approval.item.id) {
        queue.block(task.id, { reason: "APPROVAL_TASK_MISMATCH" });
        return { taskId: task.id, status: "GATED", code: "APPROVAL_TASK_MISMATCH", ran: false };
      }
    }
    const payload = task.payload || {};
    const kind = payload.kind || "THINK";
    const input = { ...(payload.input || {}), humanApproved: Boolean(payload.humanApproved) };
    let boundApproval = null;
    try {
      boundApproval = approvalCenter.list().find((row) => row.task_id === task.id && row.payload?.inputHash) || null;
    } catch (error) {
      queue.block(task.id, { reason: "APPROVAL_DB_BLOCKED" });
      return { taskId: task.id, status: "GATED", code: "APPROVAL_DB_BLOCKED", ran: false, reason: error && error.message ? error.message : "APPROVAL_UNAVAILABLE" };
    }
    if (boundApproval) {
      const current = approvalInputHash({
        actorId: task.assigneeId,
        action: input.action || kind,
        input,
      });
      if (current !== boundApproval.payload.inputHash) {
        queue.fail(task.id, { reason: "INPUT_HASH_MISMATCH" });
        return { taskId: task.id, status: "FAILED", code: "INPUT_HASH_MISMATCH" };
      }
    }
    const gatedSecurity = securityGate(task);
    if (!gatedSecurity.ok) {
      return failClosedTask(task, gatedSecurity.code || "ESAT_EVENT_PERSIST_FAILED", {
        critical: true,
        details: { persisted: gatedSecurity.persisted === true, eventId: gatedSecurity.verdict?.eventId || null },
      });
    }
    if (gatedSecurity.eventId) {
      queue.setPayload(task.id, { ...payload, esatEventId: gatedSecurity.eventId, esatPersisted: true });
    }
    const councilOnly = payload.councilFlow === true && (kind === "COUNCIL_TASK" || isCouncilOnlyAssignee(task.assigneeId));
    const result = councilOnly
      ? executeCouncilOnly(queue.get(task.id) || task)
      : dispatch({ agentId: task.assigneeId, kind, input });
    const stamped = withPhase({
      ...(queue.get(task.id)?.payload || payload),
      result,
      executedAt: new Date().toISOString(),
    }, "VERIFYING");
    queue.setPayload(task.id, stamped);
    if (!result.ok && result.code === "HUMAN_GATE_REQUIRED" && !payload.humanApproved) {
      const inputHash = result.result?.inputHash || null;
      const approvalPayload = { taskId: task.id, kind };
      let gatePayload = stamped;
      if (inputHash) {
        const bound = { actorId: task.assigneeId, action: input.action || kind, input };
        if (approvalInputHash(bound) !== inputHash) {
          queue.fail(task.id, { reason: "INPUT_HASH_MISMATCH" });
          return { taskId: task.id, status: "FAILED", code: "INPUT_HASH_MISMATCH" };
        }
        gatePayload = { ...stamped, gateInputHash: inputHash, gateBound: bound };
        approvalPayload.inputHash = inputHash;
        approvalPayload.bound = bound;
      }
      const submitted = approvalCenter.submit({
        taskId: task.id,
        action: kind,
        requestedBy: task.assigneeId,
        reason: result.code,
        risk: "HIGH",
        payload: approvalPayload,
      });
      queue.setPayload(task.id, withPhase({
        ...gatePayload,
        approvalId: submitted?.item?.id || null,
        approvalStatus: submitted?.item?.status || "WAITING_APPROVAL",
      }, "WAITING_FOR_HUMAN_APPROVAL"));
      queue.block(task.id, { reason: "HUMAN_GATE_REQUIRED" });
      rememberTask(task.id, { status: "WAITING_APPROVAL", code: "HUMAN_GATE_REQUIRED", assigneeId: task.assigneeId, kind });
      return { taskId: task.id, status: "GATED", result, verification: { code: "NOT_VERIFIED" }, approvalId: submitted?.item?.id || null };
    }
    const verification = councilOnly
      ? (result.ok === true && result.council?.ok === true && result.result?.taskId === task.id
        ? { ok: true, code: "INDEPENDENT_OK", testsPassed: true, acceptancePassed: true, independent: true }
        : { ok: false, code: result.code || "NOT_VERIFIED", testsPassed: false, acceptancePassed: false, independent: true })
      : verifyDispatch({ kind, result });
    if (!verification.testsPassed || !verification.acceptancePassed) {
      const phase = verification.code === "HUMAN_GATE_REQUIRED" ? "WAITING_FOR_HUMAN_APPROVAL" : "RETRYING";
      queue.setPayload(task.id, withPhase({ ...stamped, verification, error: verification.code }, phase));
      if (verification.code === "HUMAN_GATE_REQUIRED") {
        queue.block(task.id, { reason: verification.code });
        return { taskId: task.id, status: "GATED", result, verification };
      }
      const failed = queue.fail(task.id, { reason: verification.code || "NOT_VERIFIED" });
      if (failed.task?.state === "DEAD_LETTER") {
        queue.setPayload(task.id, withPhase({ ...stamped, verification, error: verification.code }, "FAILED"));
      }
      const recorded = recordException(task.id, {
        type: verification.code || "NOT_VERIFIED",
        code: verification.code || "NOT_VERIFIED",
        severity: kind === "STOCK_BUY" || verification.code === "BLOCKED" ? "HIGH" : "HIGH",
        details: { kind, assigneeId: task.assigneeId },
      });
      if (!recorded.ok) {
        queue.failClosed(task.id, { reason: recorded.code || "EXCEPTION_PERSIST_FAILED" });
        return { taskId: task.id, status: "FAILED", result, verification, ok: false, code: recorded.code || "EXCEPTION_PERSIST_FAILED", inventedSuccess: false };
      }
      const failedMemory = rememberTask(task.id, { status: "FAILED", code: verification.code || "NOT_VERIFIED", assigneeId: task.assigneeId, kind });
      const tracked = taskIdempotency(task);
      if (tracked) idempotency.failSync({ operation: tracked.operation, idempotencyKey: tracked.key, error: { code: verification.code || "FAILED", taskId: task.id } });
      if (!failedMemory.ok) return { taskId: task.id, status: "FAILED", result, verification, memory: failedMemory, ok: false, code: failedMemory.code };
      return { taskId: task.id, status: "FAILED", result, verification, memory: failedMemory, exceptionId: recorded.item.id };
    }
    if (payload.councilFlow) {
      const councilResult = {
        taskId: task.id,
        councilTaskId: payload.councilTaskId,
        assigneeId: payload.councilAssigneeId || task.requestedAssignee || task.assigneeId,
        status: "COMPLETED",
      };
      const bound = bindCouncilResult({
        taskId: task.id,
        councilTaskId: payload.councilTaskId,
        assigneeId: councilResult.assigneeId,
        result: councilResult,
      });
      if (!bound.ok) {
        return failClosedTask(task, bound.code || "COUNCIL_RESULT_MISMATCH", { critical: true, details: { councilTaskId: payload.councilTaskId } });
      }
      queue.setPayload(task.id, { ...(queue.get(task.id)?.payload || stamped), councilResult: bound });
    }
    const openCritical = exceptions.unresolvedCritical(task.id);
    if (openCritical.length) {
      const routed = routeCriticalException(task, openCritical[0]);
      if (!routed.ok) {
        queue.failClosed(task.id, { reason: routed.code || "CRITICAL_EXCEPTION" });
        return { taskId: task.id, status: "FAILED", code: routed.code || "CRITICAL_EXCEPTION", ok: false, inventedSuccess: false };
      }
      return {
        taskId: task.id,
        status: "GATED",
        code: "CRITICAL_EXCEPTION",
        result,
        verification,
        approvalId: routed.approval.id,
        exceptionId: openCritical[0].id,
        inventedSuccess: false,
      };
    }
    const finishedPayload = queue.get(task.id)?.payload || stamped;
    queue.setPayload(task.id, withPhase({ ...finishedPayload, verification, finishedAt: new Date().toISOString() }, "COMPLETED"));
    queue.markTests(task.id, {
      testsPassed: verification.testsPassed,
      acceptancePassed: verification.acceptancePassed,
    });
    const done = queue.complete(task.id);
    const memoryWrite = rememberTask(task.id, {
      status: done.ok ? "COMPLETED" : done.code,
      code: done.ok ? "OK" : done.code,
      assigneeId: task.assigneeId,
      kind,
    });
    const tracked = taskIdempotency(task);
    if (!memoryWrite.ok || memoryWrite.status !== "COMPLETED") {
      queue.failClosed(task.id, { reason: memoryWrite.code || "MEMORY_WRITE_FAILED" });
      if (tracked) idempotency.failSync({ operation: tracked.operation, idempotencyKey: tracked.key, error: { code: memoryWrite.code || "MEMORY_WRITE_FAILED", taskId: task.id } });
      return { taskId: task.id, status: "FAILED", result, verification, memory: memoryWrite, ok: false, code: memoryWrite.code || "MEMORY_WRITE_FAILED" };
    }
    const sharedWrite = memory.putShared({
      fromId: "pusat",
      toIds: ["dogu_bey", "textile_ai", "automotive_ai"],
      key: task.id,
      taskId: task.id,
      recordType: "TASK_RESULT",
      accessLevel: "public",
      classification: "public",
      value: { taskId: task.id, status: "COMPLETED", kind, assigneeId: task.assigneeId },
    });
    if (!sharedWrite.ok) {
      queue.failClosed(task.id, { reason: sharedWrite.code || "MEMORY_WRITE_FAILED" });
      if (tracked) idempotency.failSync({ operation: tracked.operation, idempotencyKey: tracked.key, error: { code: sharedWrite.code || "MEMORY_WRITE_FAILED", taskId: task.id } });
      return { taskId: task.id, status: "FAILED", memory: memoryWrite, shared: sharedWrite, ok: false, code: sharedWrite.code || "MEMORY_WRITE_FAILED" };
    }
    if (tracked) {
      if (done.ok) idempotency.completeSync({ operation: tracked.operation, idempotencyKey: tracked.key, result: { taskId: task.id, status: "COMPLETED" } });
      else idempotency.failSync({ operation: tracked.operation, idempotencyKey: tracked.key, error: { code: done.code || "FAILED", taskId: task.id } });
    }
    return { taskId: task.id, status: done.ok ? "COMPLETED" : done.code, result, verification, memory: memoryWrite };
  }

  function tick({ workerId = "pusat-worker", limit = 8 } = {}) {
    const bounded = Math.max(0, Math.min(32, Number(limit) || 0));
    queue.registerWorker({ workerId, identity: workerId });
    queue.heartbeat({ workerId });
    const executed = [];
    for (let i = 0; i < bounded; i += 1) {
      const leased = queue.lease({ workerId });
      if (!leased.ok) break;
      try {
        executed.push(executeTask(leased.task));
      } catch (error) {
        try { queue.fail(leased.task.id, { reason: "MEMBER_FAILED" }); } catch { /* the task is already closed */ }
        const recorded = recordException(leased.task.id, {
          type: "MEMBER_FAILED",
          code: "MEMBER_FAILED",
          severity: "CRITICAL",
          details: { reason: error && error.message ? error.message : "MEMBER_FAILED" },
        });
        if (recorded.ok) routeCriticalException(leased.task, recorded.item);
        executed.push({
          taskId: leased.task.id,
          status: recorded.ok ? "GATED" : "FAILED",
          code: recorded.ok ? "MEMBER_FAILED" : recorded.code || "EXCEPTION_PERSIST_FAILED",
          inventedSuccess: false,
        });
      }
    }
    return { ok: true, executed, health: queue.health(), live: false, llmCouncil: false };
  }

  function coordinateCouncil({ kind = "THINK" } = {}) {
    const created = ids().map((id) => schedule({ title: `coord-${id}`, assigneeId: id, kind, ownerId: "pusat" }));
    const ran = tick({ limit: 17 });
    return { created: created.length, ran: ran.executed, health: queue.health(), live: false, llmCouncil: false };
  }

  function routeStaff({ domain = "all", input = null, maxAttempts = 3 } = {}) {
    const roster = ids();
    if (roster.length !== 17 || roster.some((id) => !STAFF_DUTY[id] || !AGENT_KINDS[id])) {
      return { ok: false, code: "ROSTER_INCOMPLETE", live: false, salesEnabled: isSalesEnabled() };
    }
    const selected = STAFF_DOMAIN[domain];
    if (!selected) return { ok: false, code: "UNKNOWN_DOMAIN", live: false, salesEnabled: isSalesEnabled() };
    for (const id of selected) {
      const duty = STAFF_DUTY[id];
      const kind = domain === "publish" ? "APPROVAL_REQUEST" : duty.kind;
      schedule({
        title: `staff-${domain}-${id}`,
        assigneeId: id,
        ownerId: "pusat",
        kind,
        input: input || (kind === "APPROVAL_REQUEST" ? { action: "BRAND_LIVE_PUBLISH" } : duty.input),
        maxAttempts,
      });
    }
    const ran = tick({ limit: Math.max(selected.length, maxAttempts) });
    const { factPairs } = require("../buzzardNative/thinking/localLanguageModel");
    const reports = ran.executed.map((row) => ({
      taskId: row.taskId,
      status: row.status,
      agentId: row.result?.agentId || null,
      kind: row.result?.kind || null,
      code: row.result?.code || row.code || null,
      fact: factPairs(row.result?.result).join("; "),
    }));
    const note = rememberTask(`staff-${domain}`, {
      status: reports.every((row) => row.status === "COMPLETED" || row.status === "GATED") ? "COMPLETED" : "FAILED",
      code: "STAFF_ROUTE",
      assigneeId: "pusat",
      kind: "REPORT",
    });
    return {
      ok: reports.length === selected.length && reports.every((row) => row.status === "COMPLETED" || row.status === "GATED"),
      domain,
      members: selected.length,
      reports,
      merged: { count: reports.length, completed: reports.filter((row) => row.status === "COMPLETED").length, gated: reports.filter((row) => row.status === "GATED").length },
      memory: { ok: note.ok === true, taskId: `staff-${domain}`, store: memory },
      audit: queue.health(),
      salesEnabled: isSalesEnabled(),
      live: false,
      network: false,
      llmCouncil: false,
    };
  }

  function handleRequest({ text = "", requester = "suleyman_bey", idempotencyKey = null, voice = false, voiceProvider = "antalia", artifact = null, maxAttempts = 3, modelFile = null, llamaBin = null } = {}) {
    if (!["suleyman_bey", "pusat"].includes(requester)) {
      return { ok: false, code: "PERMISSION_DENIED", salesEnabled: isSalesEnabled(), live: false };
    }
    const classified = classifyRequest(text);
    if (!classified.ok && classified.code !== "UNCLASSIFIED") {
      return { ...classified, purchased: false, salesEnabled: isSalesEnabled(), live: false, pusatDidSpecialistWork: false };
    }
    if (/genel muhakeme|serbest yorum|open reasoning/i.test(String(text || ""))) {
      const reasoning = consultReasoning({ file: modelFile, prompt: String(text || ""), bin: llamaBin });
      const accepted = reasoning.code === "LOCAL_MODEL" && Boolean(reasoning.answer);
      const queuedReason = schedule({
        title: "general-reasoning",
        assigneeId: "pusat",
        ownerId: "pusat",
        kind: "REPORT",
        input: { prompt: String(text || "") },
        maxAttempts: accepted ? 1 : 0,
        domain: "coordination",
        idempotencyKey,
      });
      if (queuedReason.ok && queuedReason.task && !queuedReason.duplicate) {
        if (accepted) {
          queue.setPayload(queuedReason.task.id, withPhase({
            ...(queuedReason.task.payload || {}),
            answer: reasoning.answer,
            execution: "LOCAL_MODEL",
            basis: "LOCAL_MODEL",
            error: null,
            llmCompleted: false,
            actionsExecuted: false,
            model: reasoning.model,
            license: reasoning.license,
            verified: true,
          }, "COMPLETED"));
          queue.markTests(queuedReason.task.id, { testsPassed: true, acceptancePassed: true });
          queue.complete(queuedReason.task.id);
        } else {
          queue.fail(queuedReason.task.id, { reason: reasoning.code });
          queue.setPayload(queuedReason.task.id, withPhase({
            ...(queuedReason.task.payload || {}),
            error: reasoning.code,
            answer: null,
            execution: reasoning.code,
            llmCompleted: false,
            basis: reasoning.code === "GENERAL_REASONING_UNAVAILABLE" ? "RULE_BASED" : reasoning.code,
            actionsExecuted: false,
          }, "FAILED"));
        }
      }
      const stored = queue.get(queuedReason.task?.id);
      const failed = !accepted;
      return {
        ok: accepted,
        code: accepted ? "LOCAL_MODEL" : reasoning.code,
        answer: accepted ? stored?.payload?.answer || reasoning.answer : null,
        execution: accepted ? "LOCAL_MODEL" : reasoning.code,
        llmCompleted: false,
        basis: failed && reasoning.code === "MODEL_NOT_CONFIGURED" ? "RULE_BASED" : (accepted ? "LOCAL_MODEL" : reasoning.code),
        actionsExecuted: false,
        model: reasoning.health,
        taskId: queuedReason.task?.id || null,
        lifecycle: lifecycleOf(stored),
        salesEnabled: isSalesEnabled(),
        live: false,
        saas: false,
        purchased: false,
        pusatDidSpecialistWork: false,
      };
    }
    if (!classified.ok) {
      return { ...classified, purchased: false, salesEnabled: isSalesEnabled(), live: false, pusatDidSpecialistWork: false };
    }
    const attempts = Math.max(1, Math.min(5, Number(maxAttempts) || 1));
    const selected = STAFF_DOMAIN[classified.domain];
    const requestFingerprint = require("crypto")
      .createHash("sha256")
      .update(JSON.stringify({ text: String(text || ""), requester, voice: Boolean(voice), artifact: artifact || null, domain: classified.domain }))
      .digest("hex");
    if (idempotencyKey) {
      const prior = queue.list().filter((task) => String(task.idempotencyKey || "").startsWith(`${idempotencyKey}:`));
      if (prior.length) {
        const previous = prior[0].payload?.idempotencyFingerprint || null;
        if (previous && previous !== requestFingerprint) {
          return {
            ok: false,
            code: "IDEMPOTENCY_CONFLICT",
            duplicate: true,
            salesEnabled: isSalesEnabled(),
            live: false,
            purchased: false,
            pusatDidSpecialistWork: false,
          };
        }
        if (prior.some((task) => task.state === "QUEUED" || task.state === "RUNNING")) {
          return {
            ok: false,
            code: "IDEMPOTENCY_IN_PROGRESS",
            duplicate: true,
            salesEnabled: isSalesEnabled(),
            live: false,
            purchased: false,
            pusatDidSpecialistWork: false,
          };
        }
      }
    }
    const queued = [];
    for (const id of selected) {
      const duty = STAFF_DUTY[id];
      const kind = classified.domain === "publish" ? "APPROVAL_REQUEST" : duty.kind;
      queued.push(schedule({
        title: `auto-${classified.domain}-${id}`,
        assigneeId: id,
        ownerId: "pusat",
        priority: classified.priority,
        domain: classified.domain,
        kind,
        input: kind === "APPROVAL_REQUEST" ? { action: "BRAND_LIVE_PUBLISH" } : duty.input,
        maxAttempts: attempts,
        idempotencyKey: idempotencyKey ? `${idempotencyKey}:${id}` : null,
        idempotencyFingerprint: idempotencyKey ? requestFingerprint : null,
      }));
    }
    const conflict = queued.find((row) => row.code === "IDEMPOTENCY_CONFLICT");
    if (conflict) {
      return {
        ok: false,
        code: "IDEMPOTENCY_CONFLICT",
        duplicate: true,
        salesEnabled: isSalesEnabled(),
        live: false,
        purchased: false,
        pusatDidSpecialistWork: false,
      };
    }
    const inflight = queued.find((row) => row.code === "IN_PROGRESS" || row.code === "IDEMPOTENCY_IN_PROGRESS");
    if (inflight) {
      return {
        ok: false,
        code: "IDEMPOTENCY_IN_PROGRESS",
        duplicate: true,
        taskId: inflight.task?.id || null,
        salesEnabled: isSalesEnabled(),
        live: false,
        purchased: false,
        pusatDidSpecialistWork: false,
      };
    }
    const fresh = queued.filter((row) => row.ok && !row.duplicate);
    const replayed = queued.filter((row) => row.duplicate && row.task);
    const ran = fresh.length
      ? tick({ limit: Math.min(32, fresh.length * attempts) })
      : {
          executed: replayed.map((row) => ({
            taskId: row.task.id,
            status: row.task.state === "COMPLETED" ? "COMPLETED" : row.task.state === "BLOCKED_APPROVAL" ? "GATED" : "FAILED",
            result: row.task.payload?.result || null,
            verification: row.task.payload?.verification || null,
            code: row.task.payload?.error || row.task.state,
          })),
        };
    const { factPairs, groundedSentence } = require("../buzzardNative/thinking/localLanguageModel");
    const specialists = (ran.executed || []).map((row) => {
      const fact = factPairs(row.result?.result).join("; ");
      const agentId = row.result?.agentId || null;
      const kind = row.result?.kind || null;
      return {
      taskId: row.taskId,
      status: row.status,
      agentId,
      kind,
      fact,
      verifiedSentence: groundedSentence({ agentId, kind, status: row.status, fact }),
      verification: row.verification?.code || row.code || null,
      basis: "specialistDispatch",
      execution: "RULE_BASED",
      llmCompleted: false,
      confidence: row.verification?.testsPassed ? "rule_verified" : "unverified",
      error: row.status === "COMPLETED" ? null : row.verification?.code || row.code || null,
      lifecycle: lifecycleOf(queue.get(row.taskId)),
    };
    });
    let research = null;
    if (classified.domain === "research") {
      research = aslan.coordinate({ topic: "categories", question: String(text).slice(0, 180), sources: [] });
    }
    let next = null;
    if (research && research.report?.verification !== "SOURCED") {
      const follow = schedule({
        title: `auto-research-follow-${selected[0]}`,
        assigneeId: "dogu_bey",
        ownerId: "pusat",
        priority: classified.priority,
        domain: "research",
        kind: "RESEARCH_REQUEST",
        input: STAFF_DUTY.dogu_bey.input,
        maxAttempts: 1,
        idempotencyKey: idempotencyKey ? `${idempotencyKey}:follow` : null,
      });
      const followed = follow.ok && !follow.duplicate ? tick({ limit: 1 }) : { executed: [] };
      const row = followed.executed?.[0] || null;
      next = {
        taskId: row?.taskId || follow.task?.id || null,
        agentId: "dogu_bey",
        status: row?.status || null,
        verified: false,
        reason: "UNVERIFIED",
        lifecycle: lifecycleOf(queue.get(row?.taskId || follow.task?.id)),
      };
    }
    let defense = null;
    if (artifact) {
      const exam = aslan.examine({ artifacts: [artifact] });
      defense = exam.ok ? aslan.handToDefense(exam) : exam;
    }
    const spoken = [];
    if (voice) {
      for (const row of specialists) {
        if (!row.taskId) continue;
        if (!canUse(row.agentId, "speech")) {
          spoken.push({ taskId: row.taskId, agentId: row.agentId, audio: false, written: true, speechGranted: false, provider: "antalia", personalActive: false, modelCreated: false, realPersonalAudio: false });
          continue;
        }
        const clip = speakForAgentSafe({ agentId: row.agentId, text: row.verifiedSentence, lang: "tr", provider: voiceProvider });
        spoken.push({
          taskId: row.taskId,
          agentId: row.agentId,
          audio: clip.ok === true,
          bytes: clip.bytes || 0,
          written: true,
          error: clip.ok ? null : clip.code,
          officialVoiceUsed: clip.officialVoiceUsed === true,
          network: false,
          placedOnCarrier: false,
          provider: clip.provider || "antalia",
          requestedProvider: clip.requestedProvider || "antalia",
          personalActive: clip.personalActive === true,
          modelCreated: clip.modelCreated === true,
          realPersonalAudio: clip.realPersonalAudio === true,
          fallback: clip.fallback === true,
          voiceModel: clip.modelFile || null,
        });
      }
    }
    const report = {
      ok: specialists.length === selected.length && specialists.every((row) => row.status === "COMPLETED" || row.status === "GATED"),
      to: "suleyman_bey",
      from: "pusat",
      requester,
      domain: classified.domain,
      priority: classified.priority,
      duplicate: queued.some((row) => row.duplicate),
      specialists,
      research,
      next,
      defense,
      spoken,
      pusatDidSpecialistWork: specialists.some((row) => row.agentId === "pusat" && classified.domain !== "coordination"),
      model: modelGate(),
      salesEnabled: isSalesEnabled(),
      live: false,
      network: false,
      saas: false,
    };
    const writes = specialists.map((row) => rememberTask(row.taskId, {
      status: row.status,
      code: row.error || row.status,
      assigneeId: row.agentId,
      kind: row.kind,
    }));
    const memoryOk = writes.every((row) => row.ok);
    if (!memoryOk) {
      return { ...report, ok: false, code: "MEMORY_WRITE_FAILED", memory: { ok: false, writes, store: memory } };
    }
    return { ...report, memory: { ok: true, writes, store: memory } };
  }

  async function convene({ topic = "kurmay", requester = "suleyman_bey", speak = true, modelFile = null, llamaBin = null } = {}) {
    if (!["suleyman_bey", "pusat"].includes(requester)) {
      return { ok: false, code: "PERMISSION_DENIED", salesEnabled: isSalesEnabled(), live: false };
    }
    const reasoned = await reasonMembers({ modelFile, llamaBin });
    const session = holdCouncil({ topic, modelFile, llamaBin, speak, analysis: reasoned.analysis });
    return {
      ...session,
      requester,
      analysis: reasoned.analysis,
      taskId: reasoned.taskId,
      actionsExecuted: false,
    };
  }

  async function reasonMembers({ modelFile = null, llamaBin = null } = {}) {
    const staff = routeStaff({ domain: "all" });
    const { analyzeCouncil } = require("../buzzardNative/thinking/localLanguageModel");
    const analysis = await analyzeCouncil({ reports: staff.reports, modelFile, bin: llamaBin });
    const queued = schedule({
      title: "specialist-analysis",
      assigneeId: "pusat",
      ownerId: "pusat",
      kind: "REPORT",
      input: {},
      maxAttempts: 1,
      domain: "coordination",
    });
    if (queued.ok && queued.task && !queued.duplicate) {
      queue.setPayload(queued.task.id, withPhase({
        ...(queued.task.payload || {}),
        analysis: analysis.rows,
        model: analysis.model,
        specialistChecksPassed: analysis.grounded,
        specialistChecksFailed: analysis.failed,
        modelAccepted: analysis.modelAccepted,
        allSpecialistsAccepted: analysis.failed === 0,
        actionsExecuted: false,
      }, "COMPLETED"));
      queue.markTests(queued.task.id, { testsPassed: true, acceptancePassed: true });
      queue.complete(queued.task.id);
    }
    return {
      ok: staff.ok === true,
      to: "suleyman_bey",
      members: staff.members,
      merged: staff.merged,
      analysis,
      taskId: queued.task?.id || null,
      actionsExecuted: false,
      salesEnabled: isSalesEnabled(),
      paid: false,
    };
  }

  function meetingSummary(events) {
    const opinions = events.filter((row) => row.kind === "opinion");
    return {
      source: "ENGINE",
      members: opinions.length,
      speechPermitted: opinions.filter((row) => row.payload?.speech === true).length,
      faults: events.filter((row) => row.kind === "voice_error").length,
      salesEnabled: isSalesEnabled(),
      unverified: 0,
    };
  }

  function holdCouncil({ topic = "kurmay", modelFile = null, llamaBin = null, speak = false, analysis = null, interruptAfter = null, speechFault = null, pause = false } = {}) {
    if (!dbPath || String(dbPath).endsWith(`${require("path").sep}buzzard.db`) || String(dbPath).endsWith("/buzzard.db")) {
      return { ok: false, code: "PRODUCTION_DB_LOCKED", digitalHuman: false, carrier: false, placedOnCarrier: false };
    }
    const opened = openDurableFile(`${dbPath}.meetings`);
    if (!opened.ok) return { ...opened, digitalHuman: false, carrier: false };
    const meeting = opened.store.openMeeting({ chairId: "pusat" });
    const councilRoster = council.roster();
    const councilTask = council.createTask({ fromId: "pusat", title: topic, assigneeId: "dogu_bey", classification: council.CLASSIFICATION.PUBLIC });
    if (!councilTask.ok) {
      opened.db.close();
      return { ok: false, code: councilTask.code || "COUNCIL_TASK_FAILED", digitalHuman: false, carrier: false, placedOnCarrier: false };
    }
    opened.store.addMeetingEvent({
      meetingId: meeting.id,
      kind: "agenda",
      speakerId: "pusat",
      payload: { topic, councilMembers: councilRoster.length, councilTaskId: councilTask.task.id },
    });
    const staff = routeStaff({ domain: "all" });
    for (const report of staff.reports) {
      const agent = getAgent(report.agentId);
      const speech = canUse(report.agentId, "speech");
      opened.store.addMeetingEvent({
        meetingId: meeting.id,
        kind: "opinion",
        speakerId: report.agentId,
        payload: {
          status: report.status,
          kind: report.kind,
          execution: "RULE_BASED",
          speech,
          audio: false,
          naturalSpeech: false,
          generalStt: false,
          voiceMatchesWritten: false,
          avatarStatus: agent?.avatar_profile?.status || "NOT_CONFIGURED",
          is3d: agent?.avatar_profile?.is3d === true,
          digitalHuman: false,
          mesh: "NOT_CONFIGURED",
        },
      });
    }
    const assist = consultReasoning({
      file: modelFile,
      bin: llamaBin,
      prompt: "Reply with JSON only: {\"chair\":\"pusat\",\"actionsExecuted\":false}",
      predict: 32,
      context: 256,
      system: "Reply with one JSON object and no other text. Do not take actions.",
      accept: (answer) => {
        const start = String(answer || "").indexOf("{");
        const end = String(answer || "").lastIndexOf("}");
        if (start < 0 || end < start) return false;
        try {
          const parsed = JSON.parse(answer.slice(start, end + 1));
          return parsed.chair === "pusat" && parsed.actionsExecuted === false;
        } catch {
          return false;
        }
      },
    });
    if (Array.isArray(analysis?.rows)) {
      for (const row of analysis.rows) {
        opened.store.addMeetingEvent({
          meetingId: meeting.id,
          kind: "verdict",
          speakerId: row.agentId,
          payload: {
            execution: row.execution,
            modelAccepted: row.modelAccepted === true,
            grounded: row.grounded === true,
            answer: row.answer || null,
            rejected: row.rejected || null,
            fact: row.fact || "",
          },
        });
      }
    }
    opened.store.addMeetingEvent({
      meetingId: meeting.id,
      kind: "model",
      speakerId: "pusat",
      payload: {
        code: assist.code,
        answer: assist.code === "LOCAL_MODEL" ? assist.answer : null,
        actionsExecuted: false,
      },
    });
    const clips = [];
    const spokenRows = speak && Array.isArray(analysis?.rows) ? analysis.rows : [];
    let interrupted = false;
    if (speak) {
      const { presentSpeaker } = require("../voice/meshAvatar");
      const { groundedSentence } = require("../buzzardNative/thinking/localLanguageModel");
      let order = 0;
      for (const report of staff.reports) {
        if (interrupted) break;
        if (!canUse(report.agentId, "speech")) {
          clips.push({ agentId: report.agentId, audio: false, speech: false, naturalSpeech: false, analysisSpoken: false, groundedSpoken: false, order: null });
          continue;
        }
        const row = spokenRows.find((item) => item.agentId === report.agentId);
        const text = row?.answer || groundedSentence(report);
        if (speechFault && speechFault === report.agentId) {
          const fault = {
            agentId: report.agentId,
            audio: false,
            speech: true,
            naturalSpeech: false,
            error: "TTS_FAILED",
            analysisSpoken: false,
            groundedSpoken: false,
            order: order,
            kind: report.kind,
          };
          clips.push(fault);
          opened.store.addMeetingEvent({ meetingId: meeting.id, kind: "voice_error", speakerId: report.agentId, payload: fault });
          order += 1;
          continue;
        }
        let spoken;
        let face = null;
        try {
          spoken = speakNaturalSafe({ text, lang: "tr", agentId: report.agentId, turkish: true });
          face = spoken.ok ? presentSpeaker({ agentId: report.agentId, wav: spoken.wav }) : null;
        } catch (error) {
          spoken = { ok: false, code: "MEMBER_FAILED" };
        }
        const clip = {
          agentId: report.agentId,
          kind: report.kind,
          fact: report.fact || "",
          order,
          audio: spoken.ok === true,
          error: spoken.ok ? null : spoken.code || "TTS_FAILED",
          speech: true,
          naturalSpeech: spoken.naturalSpeech === true,
          voiceId: spoken.voiceId || null,
          voiceModel: spoken.modelFile || null,
          profileModel: spoken.profileModel || null,
          turkishNatural: spoken.turkishNatural === true,
          ownVoice: spoken.ownVoice === true,
          personalAsset: spoken.personalAsset || "BLOCKED_ASSET",
          sharedVoice: spoken.sharedVoice === true,
          synthetic: spoken.synthetic === true,
          bytes: spoken.bytes || 0,
          sha256: spoken.sha256 || null,
          digitalHuman: face?.digitalHuman === true,
          lipSync: face?.lipSync === true,
          photoreal: false,
          scannedBody: false,
          css: false,
          is3d: face?.is3d === true,
          assetStatus: face?.assetStatus || "BLOCKED_ASSET",
          onScreen: report.agentId,
          displayedCharacter: face?.is3d === true,
          avatarError: face?.avatarError || "AVATAR_FILE_MISSING",
          previewMesh: face?.previewMesh === true,
          realCharacter: false,
          pose: face?.state || null,
          mesh: face?.mesh || "NOT_CONFIGURED",
          vertices: face?.vertices || 0,
          analysisSpoken: row?.modelAccepted === true,
          groundedSpoken: Boolean(row ? row.grounded : text),
        };
        clips.push(clip);
        opened.store.addMeetingEvent({ meetingId: meeting.id, kind: spoken.ok ? "voice" : "voice_error", speakerId: report.agentId, payload: clip });
        order += 1;
        if (interruptAfter && interruptAfter === report.agentId) {
          interrupted = true;
          opened.store.addMeetingEvent({
            meetingId: meeting.id,
            kind: "interrupt",
            speakerId: "pusat",
            payload: { after: report.agentId, stopped: true },
          });
        }
      }
    }
    const done = new Set(clips.filter((clip) => clip.order !== null && clip.order !== undefined).map((clip) => clip.agentId));
    const remaining = staff.reports.filter((report) => canUse(report.agentId, "speech") && !done.has(report.agentId)).map((report) => report.agentId);
    if (interrupted || pause) {
      opened.store.addMeetingEvent({
        meetingId: meeting.id,
        kind: "pause",
        speakerId: "pusat",
        payload: { speak: speak === true, remaining, after: interruptAfter || null },
      });
      opened.store.pauseMeeting(meeting.id);
      const stored = opened.store.getMeeting(meeting.id);
      opened.db.close();
      return {
        ok: staff.ok === true && stored?.status === "PAUSED",
        to: "suleyman_bey",
        from: "pusat",
        topic,
        status: "PAUSED",
        paused: true,
        meetingId: meeting.id,
        members: staff.members,
        merged: staff.merged,
        reports: staff.reports,
        model: {
          code: assist.code,
          answer: assist.code === "LOCAL_MODEL" ? assist.answer : null,
          actionsExecuted: false,
          generalPurpose: false,
        },
        stockSpeech: staff.reports.some((row) => row.agentId === "stock_ai" && canUse("stock_ai", "speech")),
        spoken: clips,
        assets: councilAssetsSafe(),
        catalog: turkishCatalogSafe(),
        interrupted,
        simultaneousSpeech: false,
        naturalSpeech: clips.some((clip) => clip.naturalSpeech === true),
        generalStt: false,
        digitalHuman: false,
        photoreal: false,
        mesh: "NOT_CONFIGURED",
        carrier: false,
        placedOnCarrier: false,
        salesEnabled: isSalesEnabled(),
        minutes: null,
        live: false,
        network: false,
        saas: false,
        paid: false,
      };
    }
    const summary = meetingSummary(opened.store.getMeeting(meeting.id).events);
    const decisions = staff.reports.map((report) => ({
      agentId: report.agentId,
      taskId: report.taskId,
      status: report.status,
      kind: report.kind,
      source: "ENGINE",
      unverified: false,
    }));
    opened.store.addMeetingEvent({ meetingId: meeting.id, kind: "summary", speakerId: "pusat", payload: summary });
    opened.store.addMeetingEvent({ meetingId: meeting.id, kind: "decision", speakerId: "pusat", payload: { decisions, salesEnabled: isSalesEnabled() } });
    opened.store.addMeetingEvent({
      meetingId: meeting.id,
      kind: "assignment",
      speakerId: "pusat",
      payload: { tasks: decisions.map((row) => ({ taskId: row.taskId, agentId: row.agentId, kind: row.kind })) },
    });
    const closed = opened.store.closeMeeting(meeting.id);
    const stored = opened.store.getMeeting(meeting.id);
    opened.db.close();
    return {
      ok: staff.ok === true && stored?.status === "CLOSED",
      status: stored?.status || "CLOSED",
      summary,
      decisions,
      to: "suleyman_bey",
      from: "pusat",
      topic,
      meetingId: meeting.id,
      members: staff.members,
      merged: staff.merged,
      reports: staff.reports,
      model: {
        code: assist.code,
        answer: assist.code === "LOCAL_MODEL" ? assist.answer : null,
        actionsExecuted: false,
        generalPurpose: false,
      },
      stockSpeech: staff.reports.some((row) => row.agentId === "stock_ai" && canUse("stock_ai", "speech")),
      spoken: clips,
      assets: councilAssetsSafe(),
      catalog: turkishCatalogSafe(),
      interrupted,
      simultaneousSpeech: false,
      naturalSpeech: clips.some((clip) => clip.naturalSpeech === true),
      generalStt: false,
      digitalHuman: clips.some((clip) => clip.digitalHuman === true),
      photoreal: false,
      mesh: clips.some((clip) => clip.is3d) ? "council-head" : "NOT_CONFIGURED",
      carrier: false,
      placedOnCarrier: false,
      salesEnabled: isSalesEnabled(),
      minutes: closed.minutes,
      live: false,
      network: false,
      saas: false,
      paid: false,
    };
  }

  function resumeCouncil(meetingId) {
    const opened = openDurableFile(`${dbPath}.meetings`);
    if (!opened.ok) return opened;
    const stored = opened.store.getMeeting(meetingId);
    if (!stored) {
      opened.db.close();
      return { ok: false, code: "NOT_FOUND" };
    }
    if (stored.status !== "PAUSED") {
      opened.db.close();
      return { ok: false, code: "NOT_PAUSED", status: stored.status };
    }
    const pauseEvent = [...stored.events].reverse().find((row) => row.kind === "pause");
    const resumed = opened.store.resumeMeeting(meetingId);
    if (!resumed.ok) {
      opened.db.close();
      return resumed;
    }
    const clips = [];
    const remaining = Array.isArray(pauseEvent?.payload?.remaining) ? pauseEvent.payload.remaining : [];
    if (pauseEvent?.payload?.speak === true) {
      const { presentSpeaker } = require("../voice/meshAvatar");
      let order = stored.events.filter((row) => row.kind === "voice" || row.kind === "voice_error").length;
      for (const agentId of remaining) {
        if (!canUse(agentId, "speech")) continue;
        const verdict = stored.events.find((row) => row.kind === "verdict" && row.speakerId === agentId);
        const text = verdict?.payload?.answer || `${agentId} kaydi suruyor.`;
        let spoken;
        let face = null;
        try {
          spoken = speakNaturalSafe({ text, lang: "tr", agentId, turkish: true });
          face = spoken.ok ? presentSpeaker({ agentId, wav: spoken.wav }) : null;
        } catch (error) {
          spoken = { ok: false, code: "MEMBER_FAILED" };
        }
        const clip = {
          agentId,
          order,
          audio: spoken.ok === true,
          error: spoken.ok ? null : spoken.code || "TTS_FAILED",
          onScreen: agentId,
          displayedCharacter: face?.is3d === true,
          avatarError: face?.avatarError || "AVATAR_FILE_MISSING",
          ownVoice: false,
          personalAsset: spoken.personalAsset || "BLOCKED_ASSET",
        };
        clips.push(clip);
        opened.store.addMeetingEvent({ meetingId, kind: spoken.ok ? "voice" : "voice_error", speakerId: agentId, payload: clip });
        order += 1;
      }
    }
    const events = opened.store.getMeeting(meetingId).events;
    const summary = meetingSummary(events);
    opened.store.addMeetingEvent({ meetingId, kind: "summary", speakerId: "pusat", payload: summary });
    opened.store.addMeetingEvent({ meetingId, kind: "decision", speakerId: "pusat", payload: { resumed: true, salesEnabled: isSalesEnabled(), source: "ENGINE" } });
    const closed = opened.store.closeMeeting(meetingId);
    const finalStored = opened.store.getMeeting(meetingId);
    opened.db.close();
    return {
      ok: finalStored?.status === "CLOSED",
      status: finalStored?.status || null,
      meetingId,
      summary,
      spoken: clips,
      minutes: closed.minutes,
      simultaneousSpeech: false,
      salesEnabled: isSalesEnabled(),
      paid: false,
    };
  }

  function reviewMeeting(meetingId) {
    const opened = openDurableFile(`${dbPath}.meetings`);
    if (!opened.ok) return opened;
    const stored = opened.store.getMeeting(meetingId);
    opened.db.close();
    if (!stored) return { ok: false, code: "NOT_FOUND" };
    return {
      ok: true,
      status: stored.status,
      chairId: stored.chairId,
      events: stored.events,
      minutes: stored.minutes,
      voice: stored.events.filter((row) => row.kind === "voice").map((row) => ({
        order: row.payload.order,
        agentId: row.speakerId,
        kind: row.payload.kind,
        voiceId: row.payload.voiceId,
      })),
    };
  }

  function cancel(taskId) {
    const task = queue.get(taskId);
    if (!task) return { ok: false, code: "NOT_FOUND" };
    if (task.state === "COMPLETED") return { ok: false, code: "ALREADY_COMPLETED" };
    queue.setPayload(taskId, withPhase(task.payload || {}, "CANCELLED"));
    const rejected = queue.rejectTerminal(taskId, "CANCELLED");
    return { ...rejected, lifecycle: lifecycleOf(queue.get(taskId)) };
  }

  function dailyReport() {
    const tasks = queue.list().map((task) => ({
      id: task.id,
      assigneeId: task.assigneeId,
      lifecycle: lifecycleOf(task),
      attempts: task.attempts,
      maxAttempts: task.maxAttempts,
      error: task.payload?.error || null,
      startedAt: task.payload?.executedAt || null,
      finishedAt: task.payload?.finishedAt || null,
    }));
    const count = (name) => tasks.filter((row) => row.lifecycle === name).length;
    return {
      ok: true,
      to: "suleyman_bey",
      from: "pusat",
      completed: count("COMPLETED"),
      queued: count("QUEUED") + count("RETRYING") + count("WAITING_FOR_DEPENDENCY"),
      failed: count("FAILED"),
      waitingApproval: count("WAITING_FOR_HUMAN_APPROVAL"),
      cancelled: count("CANCELLED"),
      tasks,
      model: modelGate(),
      salesEnabled: isSalesEnabled(),
      live: false,
    };
  }

  function status() {
    return {
      ...queue.health(),
      executor: "specialistDispatch",
      llmCouncil: false,
      durableIsolatedSqlite: true,
      inMemory: false,
      live: false,
      hostedFactory: false,
      pendingApprovals: approvalCenter.pending().length,
      approvalDbPath: approvalCenter.dbPath,
      memoryDbPath: memory.dbPath,
      sharedMemoryDbPath: memory.sharedDbPath,
      memoryDurable: memory.durable === true,
      sharedMemoryDurable: memory.sharedDurable === true,
      exceptionDbPath: exceptions.dbPath,
      exceptionDurable: exceptions.durable === true,
      councilLinked: true,
      startupRecovery,
    };
  }

  function close() {
    queue.close();
    approvalCenter.close();
    idemDb.close();
    memory.close();
    exceptions.close();
  }

  return {
    schedule,
    assignCouncilTask,
    refuseSecurityDelegation,
    tick,
    coordinateCouncil,
    routeStaff,
    handleRequest,
    holdCouncil,
    resumeCouncil,
    reviewMeeting,
    convene,
    reasonMembers,
    cancel,
    dailyReport,
    lifecycleOf,
    executeTask,
    status,
    recovery: () => startupRecovery,
    queue,
    memory: {
      store: memory,
      readTask: readTaskMemory,
      getPersonal: (ownerId, requesterId) => memory.getPersonal(ownerId, requesterId),
      putPersonal: (ownerId, record) => memory.putPersonal(ownerId, record),
      putShared: (row) => memory.putShared(row),
      readShared: (requesterId) => memory.readShared(requesterId),
      readSharedForCouncil: (requesterId) => readSharedForCouncil(memory, requesterId),
    },
    exceptions: {
      emit: (row) => exceptions.emit(row),
      list: (row) => exceptions.list(row),
      unresolvedCritical: (taskId) => exceptions.unresolvedCritical(taskId),
      dbPath: exceptions.dbPath,
    },
    council: {
      roster: () => council.roster(),
      createTask: (row) => council.createTask(row),
      canShare: (row) => council.canShare(row),
    },
    approvals: {
      submit: (row) => approvalCenter.submit(row),
      decide: (row) => {
        const actorId = row?.actorId;
        const councilActor = councilCannotApprove(actorId);
        if (row?.skipSecurity === true || row?.securitySkipped === true || row?.bypassSecurity === true) {
          return { ok: false, code: "SECURITY_CHECK_SKIPPED" };
        }
        let verifySessionApprover;
        try {
          require("./sessionStore");
          ({ verifySessionApprover } = require("./sessionApproval"));
        } catch {
          return { ok: false, code: "SESSION_NOT_VERIFIED", reason: "SESSION_GATE_UNAVAILABLE" };
        }
        if (typeof verifySessionApprover !== "function") {
          return { ok: false, code: "SESSION_NOT_VERIFIED", reason: "SESSION_GATE_UNAVAILABLE" };
        }
        let preview = null;
        try {
          preview = approvalCenter.list().find((entry) => entry.id === row.id) || null;
        } catch (error) {
          return { ok: false, code: "APPROVAL_DB_BLOCKED", reason: error && error.message ? error.message : "APPROVAL_UNAVAILABLE" };
        }
        const verified = verifySessionApprover({
          session: row?.session,
          actorId,
          humanActorId: row?.humanActorId,
          requestedBy: preview?.requested_by,
        });
        if (!verified.ok || councilActor.councilActor) {
          return { ok: false, code: verified.code || "PERMISSION_DENIED", reason: verified.reason || verified.code };
        }
        let item = null;
        try {
          item = approvalCenter.list().find((entry) => entry.id === row.id) || null;
        } catch (error) {
          return { ok: false, code: "APPROVAL_DB_BLOCKED", reason: error && error.message ? error.message : "APPROVAL_UNAVAILABLE" };
        }
        const task = item ? queue.get(item.task_id) : null;
        const gateHash = task?.payload?.gateInputHash;
        const approvalHash = item?.payload?.inputHash;
        if (gateHash || approvalHash) {
          const actual = approvalInputHash(task?.payload?.gateBound || {});
          if (!gateHash || approvalHash !== gateHash || actual !== gateHash) {
            return { ok: false, code: "INPUT_HASH_MISMATCH" };
          }
        }
        if (!item) return { ok: false, code: "APPROVAL_RECORD_MISSING" };
        if (item.status !== "WAITING_APPROVAL") return { ok: false, code: "ALREADY_DECIDED", item };
        const decided = approvalCenter.decide({
          id: row.id,
          approved: row.approved,
          actorId: verified.actorId,
          humanActorId: verified.humanActorId,
          session: { sessionId: verified.sessionId },
          skipSecurity: row.skipSecurity,
          securitySkipped: row.securitySkipped,
          bypassSecurity: row.bypassSecurity,
        });
        if (!decided.ok) return decided;
        const taskId = decided.item?.task_id || item?.task_id;
        if (!taskId || !queue.get(taskId)) return { ok: false, code: "APPROVAL_TASK_MISMATCH", item: decided.item };
        if (queue.get(taskId).payload?.approvalId && queue.get(taskId).payload.approvalId !== row.id) {
          return { ok: false, code: "APPROVAL_TASK_MISMATCH" };
        }
        if (row.approved) {
          const current = queue.get(taskId);
          queue.setPayload(taskId, { ...(current.payload || {}), humanApproved: true, approvalId: row.id, approvalStatus: "APPROVED" });
          queue.releaseToQueued(taskId);
          rememberTask(taskId, { status: "QUEUED", code: "APPROVED", assigneeId: current.assigneeId, kind: current.payload?.kind });
          return { ...decided, task: queue.get(taskId) };
        }
        queue.rejectTerminal(taskId, "APPROVAL_REJECTED");
        rememberTask(taskId, { status: "REJECTED", code: "APPROVAL_REJECTED", assigneeId: queue.get(taskId)?.assigneeId, kind: queue.get(taskId)?.payload?.kind });
        return { ...decided, task: queue.get(taskId), ran: false };
      },
      pending: () => {
        try {
          return approvalCenter.pending();
        } catch (error) {
          const err = new Error("APPROVAL_DB_BLOCKED");
          err.code = "APPROVAL_DB_BLOCKED";
          err.reason = error && error.message ? error.message : "APPROVAL_UNAVAILABLE";
          throw err;
        }
      },
      list: () => {
        try {
          return approvalCenter.list();
        } catch {
          const err = new Error("APPROVAL_DB_BLOCKED");
          err.code = "APPROVAL_DB_BLOCKED";
          throw err;
        }
      },
      dbPath: approvalCenter.dbPath,
    },
    close,
    live: false,
  };
}

module.exports = { createOrchestrator, STAFF_DUTY, STAFF_DOMAIN, LIFECYCLE, classifyRequest, refuseSecurityDelegation };
