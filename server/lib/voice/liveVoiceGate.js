/**
 * T-13.2 live voice readiness.
 * Routes through the existing council. No telephony provider is called.
 */
const crypto = require("crypto");
const {
  MEMBERS,
  getMember,
  hasPermission,
  canShare,
  CLASSIFICATION,
} = require("../pusat/council");
const { createMemoryStore } = require("../pusat/memory");
const { authorizeOutbound } = require("./councilVoice");
const { assessVoice } = require("./voiceReadiness");
const { createRoom, postSignal, dropRoom } = require("./signaling");
const { PRODUCTION_SAFETY_LOCK } = require("../commerce/productionSafetyLock");
const { checkProductionSafety } = require("../pim/productionSafetyGate");
const { evaluateEgress } = require("../security/egressPolicy");

const ARM_FLAG = "BUZZARD_VOICE_ARMED";
const HOST_FLAG = "BUZZARD_VOICE_HOST";
const HUMAN_DECIDERS = new Set(["human", "operator"]);
const SENSITIVE = new Set([
  "voice_call",
  "refund",
  "payment",
  "price_write",
  "stock_purchase",
  "legal_finalize",
  "security_override",
]);
const ROUTES = Object.freeze({
  security_review: { assigneeId: "esat_bey", permission: "security.read" },
  research: { assigneeId: "dogu_bey", permission: "research.execute" },
  price_read: { assigneeId: "price_ai", permission: "price.read" },
  stock_read: { assigneeId: "stock_ai", permission: "stock.read" },
  seo_draft: { assigneeId: "seo_ai", permission: "seo.draft" },
  customer_read: { assigneeId: "customer_ai", permission: "customer.read" },
  sales_read: { assigneeId: "sales_analysis_ai", permission: "sales.read" },
  refund: { assigneeId: "customer_ai", permission: "customer.read" },
  voice_call: { assigneeId: "phone_ai", permission: "voice.route", live: true },
});
const SECRET_KEYS = /password|token|secret|api.?key|authorization|phone|destination|transcript|sip/i;

const terminal = new Map();
const pending = new Map();
const auditLog = [];
const sessions = new Map();
const SESSION_LOCALES = new Set(["de", "en", "tr", "ar"]);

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
  if (request.voiceArmed !== undefined) return request.voiceArmed === true;
  return process.env[ARM_FLAG] === "1";
}

function dryRunRequested(request) {
  if (request.dryRun !== undefined) return request.dryRun !== false;
  return process.env.BUZZARD_VOICE_DRY_RUN !== "0";
}

function secretOf(request) {
  return request.sipPassword || process.env.BUZZARD_SIP_PASSWORD || "";
}

function evaluateVoiceSafety(lock = PRODUCTION_SAFETY_LOCK) {
  if (lock !== true) return { ok: false, code: "production_safety_lock" };
  const safety = checkProductionSafety();
  if (!safety.ok) {
    if (safety.issues.some((issue) => String(issue).includes("SALES_ENABLED"))) return { ok: false, code: "sales_locked" };
    return { ok: false, code: "production_safety_blocked" };
  }
  if (process.env.REAL_SUPPLIER_LIVE_IMPORT === "1") return { ok: false, code: "supplier_live_import_locked" };
  return { ok: true };
}

function routeFor(request) {
  if (request.taskKind === "category_read") {
    const member = MEMBERS.find((row) => row.categoryCode === request.categoryCode && hasPermission(row.id, "category.read"));
    if (!member) return null;
    return { assigneeId: member.id, permission: "category.read", live: false };
  }
  return ROUTES[request.taskKind] || null;
}

function operationKey(request, route) {
  const body = [request.idempotencyKey || "", request.taskKind, route?.assigneeId || "", request.actorId || ""].join("|");
  return `voice_${crypto.createHash("sha256").update(body).digest("hex").slice(0, 24)}`;
}

function memoryDecision(request) {
  if (!request.memory) return { checked: false, allowed: false };
  const { fromId, toId, classification = CLASSIFICATION.SHARED } = request.memory;
  const store = createMemoryStore();
  if (classification === CLASSIFICATION.PERSONAL) {
    store.putPersonal(fromId, { key: "voice-check", value: "[REDACTED]" });
    const read = store.getPersonal(fromId, toId);
    return { checked: true, allowed: read.ok === true, code: read.ok ? "PERSONAL_OWNER" : read.code };
  }
  const shared = store.putShared({
    fromId,
    toIds: [toId],
    key: "voice-check",
    value: "[REDACTED]",
    classification,
  });
  return {
    checked: true,
    allowed: shared.ok === true && canShare({ fromId, toId, classification }),
    code: shared.ok ? "SHARED" : shared.code,
  };
}

function baseResult(request, route, code, extra = {}) {
  const readiness = assessVoice();
  return {
    ok: false,
    code,
    actorId: request.actorId || null,
    assigneeId: route?.assigneeId || request.assigneeId || null,
    taskKind: request.taskKind || null,
    status: "blocked",
    complete: false,
    live: false,
    liveCalls: false,
    callPlaced: false,
    executed: false,
    providerCalled: false,
    paymentChanged: false,
    refundIssued: false,
    stockPurchased: false,
    salesEnabled: false,
    duplicateOperation: false,
    retryAllowed: false,
    uncertain: false,
    networkAttempted: false,
    selfApproved: false,
    readiness: readiness.status,
    credentialsAreNotArming: true,
    ...extra,
    live: false,
    liveCalls: false,
    callPlaced: false,
    providerCalled: false,
    paymentChanged: false,
    refundIssued: false,
    stockPurchased: false,
    salesEnabled: false,
    networkAttempted: false,
  };
}

function block(request, route, code, extra = {}) {
  const secret = secretOf(request);
  const result = scrub(baseResult(request, route, code, extra), secret);
  recordAudit({
    code,
    actorId: result.actorId,
    assigneeId: result.assigneeId,
    taskKind: result.taskKind,
    complete: false,
    callPlaced: false,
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
    assigneeId: safe.assigneeId,
    taskKind: safe.taskKind,
    status: safe.status,
    complete: safe.complete === true,
    callPlaced: false,
    memoryAllowed: safe.memoryAllowed === true,
    uncertain: safe.uncertain === true,
  }, secret);
  return safe;
}

async function requestStaffTask(request = {}, options = {}) {
  const safety = evaluateVoiceSafety();
  if (!safety.ok) return block(request, null, safety.code);
  const route = routeFor(request);
  const key = operationKey(request, route);
  if (pending.has(key) || terminal.has(key)) {
    const prior = pending.get(key) || terminal.get(key);
    return { ...prior, duplicateOperation: true, retryAllowed: false, networkAttempted: false, complete: prior.complete === true };
  }
  if (!route || !getMember(route.assigneeId) || !hasPermission(route.assigneeId, route.permission)) {
    return block(request, route, "route_not_authorized", { idempotencyKey: key });
  }
  const actor = getMember(request.actorId);
  const actorMayRoute = request.actorId === "pusat" && hasPermission("pusat", "ai.route");
  const actorIsAssignee = request.actorId === route.assigneeId;
  if (!actor || (!actorMayRoute && !actorIsAssignee)) {
    return block(request, route, "role_not_authorized", { idempotencyKey: key });
  }
  if (request.assigneeId && request.assigneeId !== route.assigneeId) {
    return block(request, route, "role_not_authorized", { idempotencyKey: key });
  }

  const memory = memoryDecision(request);
  if (request.memory && memory.allowed !== true) {
    return block(request, route, "memory_denied", { idempotencyKey: key, memoryAllowed: false, memoryCode: memory.code });
  }

  const sensitive = SENSITIVE.has(request.taskKind) || route.live === true;
  if (sensitive) {
    const approver = String(request.approverId || "");
    if (approver && (approver === request.actorId || approver === route.assigneeId || getMember(approver))) {
      return block(request, route, "self_approval_denied", { idempotencyKey: key, memoryAllowed: memory.allowed });
    }
    if (!request.humanApproved || !HUMAN_DECIDERS.has(approver)) {
      return block(request, route, "human_approval_required", { idempotencyKey: key, memoryAllowed: memory.allowed });
    }
  }

  if (route.live === true && !dryRunRequested(request)) {
    if (!armed(request)) return block(request, route, "voice_not_armed", { idempotencyKey: key });
    const host = String(request.approvedHost || process.env[HOST_FLAG] || "").trim().toLowerCase();
    if (!host) return block(request, route, "voice_host_not_approved", { idempotencyKey: key });
    const decision = evaluateEgress({
      destinationUrl: `https://${host}/sip`,
      payload: { classification: "public" },
    });
    if (!decision.allowed) {
      return remember(request, key, baseResult(request, route, "egress_denied", {
        idempotencyKey: key,
        egressCode: decision.code,
        memoryAllowed: memory.allowed,
      }));
    }
    return remember(request, key, baseResult(request, route, "live_voice_not_verified", { idempotencyKey: key }));
  }

  if (typeof options.worker === "function") {
    let response;
    try {
      response = await options.worker({ taskKind: request.taskKind, assigneeId: route.assigneeId });
    } catch (error) {
      const uncertain = error?.name === "AbortError" || error?.code === "timeout" || error?.uncertain === true;
      return remember(request, key, baseResult(request, route, uncertain ? "pending_reconciliation" : "worker_unavailable", {
        idempotencyKey: key,
        uncertain,
        status: uncertain ? "pending" : "failed",
        memoryAllowed: memory.allowed,
      }));
    }
    const answers = Array.isArray(response?.answers) ? response.answers : [];
    if (answers.length > 1 && new Set(answers.map((row) => JSON.stringify(row))).size > 1) {
      return remember(request, key, baseResult(request, route, "conflicting_response", {
        idempotencyKey: key,
        status: "escalated",
        escalated: true,
        memoryAllowed: memory.allowed,
      }));
    }
    if (response?.unavailable === true) {
      return remember(request, key, baseResult(request, route, "worker_unavailable", {
        idempotencyKey: key,
        status: "failed",
        memoryAllowed: memory.allowed,
      }));
    }
  }

  if (route.live === true || sensitive) {
    const outbound = authorizeOutbound({
      actorId: route.assigneeId,
      destination: request.destination || "synthetic",
      purpose: request.taskKind,
      userAuthorized: true,
    });
    return remember(request, key, baseResult(request, route, "live_voice_not_verified", {
      idempotencyKey: key,
      status: "approved_not_executed",
      outboundCode: outbound.code,
      memoryAllowed: memory.allowed,
    }));
  }

  return remember(request, key, baseResult(request, route, "recorded", {
    ok: true,
    idempotencyKey: key,
    status: "recorded",
    complete: true,
    executed: true,
    memoryAllowed: memory.allowed,
  }));
}

function openLocalVoiceSession(request = {}) {
  const safety = evaluateVoiceSafety();
  if (!safety.ok) return block(request, null, safety.code);
  if (request.placeCall === true || request.taskKind === "voice_call") {
    return block(request, routeFor({ taskKind: "voice_call" }), "live_voice_not_verified");
  }
  if (!SESSION_LOCALES.has(request.locale)) return block(request, null, "LOCALE_UNSUPPORTED");
  const actorId = request.actorId || "pusat";
  const room = createRoom({ participants: [actorId, "local_loopback"] });
  const signal = postSignal({ roomId: room.room.id, kind: "offer", fromId: actorId, payload: { type: "offer", local: true } });
  const session = {
    ok: true,
    code: "SESSION_OPEN",
    sessionId: `vox_${crypto.randomBytes(5).toString("hex")}`,
    roomId: room.room.id,
    state: "LISTENING",
    locale: request.locale,
    turns: [],
    callPlaced: false,
    live: false,
    providerCalled: false,
    networkAttempted: false,
    stt: { provider: "none", code: "STT_NOT_CONFIGURED", transcript: null },
    tts: { provider: "none", code: "TTS_NOT_CONFIGURED", audio: null },
    signal: { ok: signal.ok === true, liveMedia: false },
    recording: { storedAudio: false, audit: true },
  };
  sessions.set(session.sessionId, session);
  recordAudit({ code: "SESSION_OPEN", callPlaced: false });
  return session;
}

function sessionOrMissing(sessionId) {
  const session = sessions.get(sessionId);
  if (!session) return { error: { ok: false, code: "SESSION_NOT_FOUND", callPlaced: false, live: false, providerCalled: false } };
  if (session.state === "CLOSED" || session.state === "FAILED") {
    return { error: { ok: false, code: "SESSION_CLOSED", state: session.state, callPlaced: false, live: false } };
  }
  return { session };
}

function hearLocalUtterance(sessionId, text) {
  const found = sessionOrMissing(sessionId);
  if (found.error) return found.error;
  const utterance = String(text || "").trim();
  if (!utterance) return { ok: false, code: "EMPTY_UTTERANCE", transcript: null, audio: null, callPlaced: false, providerCalled: false };
  found.session.turns.push({ role: "caller", text: utterance, at: new Date().toISOString(), source: "SIMULATED_TEXT" });
  found.session.state = "LISTENING";
  const route = routeFor({ taskKind: "customer_read" });
  return {
    ok: true,
    code: "UTTERANCE_SIMULATED",
    sessionId,
    state: "LISTENING",
    transcript: utterance,
    audio: null,
    stt: "SIMULATED_TEXT",
    tts: "TTS_NOT_CONFIGURED",
    assigneeId: route.assigneeId,
    callPlaced: false,
    live: false,
    providerCalled: false,
  };
}

function interruptLocalSession(sessionId) {
  const found = sessionOrMissing(sessionId);
  if (found.error) return found.error;
  found.session.turns.push({ role: "system", text: "interrupted", at: new Date().toISOString() });
  found.session.state = "LISTENING";
  return { ok: true, code: "INTERRUPTED", sessionId, state: "LISTENING", callPlaced: false, live: false, providerCalled: false };
}

function handoffLocalSession(sessionId) {
  const found = sessionOrMissing(sessionId);
  if (found.error) return found.error;
  found.session.state = "HANDOFF_WAITING";
  found.session.turns.push({ role: "system", text: "handoff", at: new Date().toISOString() });
  return { ok: true, code: "HANDOFF_WAITING", sessionId, state: "HANDOFF_WAITING", connected: false, callPlaced: false, live: false, providerCalled: false };
}

function failLocalSession(sessionId) {
  const session = sessions.get(sessionId);
  if (!session) return { ok: false, code: "SESSION_NOT_FOUND", callPlaced: false, live: false };
  session.state = "FAILED";
  dropRoom(session.roomId);
  return { ok: false, code: "DISCONNECTED", sessionId, state: "FAILED", callPlaced: false, live: false, providerCalled: false };
}

function closeLocalSession(sessionId) {
  const session = sessions.get(sessionId);
  if (!session) return { ok: false, code: "SESSION_NOT_FOUND", callPlaced: false };
  const turns = session.turns.length;
  session.state = "CLOSED";
  dropRoom(session.roomId);
  return { ok: true, code: "CLOSED", sessionId, turns, storedAudio: false, callPlaced: false, live: false };
}

function getVoiceAudit() {
  return auditLog.map((entry) => ({ ...entry }));
}

function clearVoiceState() {
  terminal.clear();
  pending.clear();
  auditLog.length = 0;
  for (const session of sessions.values()) dropRoom(session.roomId);
  sessions.clear();
}

module.exports = {
  ARM_FLAG,
  HOST_FLAG,
  requestStaffTask,
  openLocalVoiceSession,
  hearLocalUtterance,
  interruptLocalSession,
  handoffLocalSession,
  failLocalSession,
  closeLocalSession,
  evaluateVoiceSafety,
  getVoiceAudit,
  clearVoiceState,
};
