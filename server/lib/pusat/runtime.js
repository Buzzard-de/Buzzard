/**
 * Local Pusat runtime for the isolated worktree.
 * Read-only and dry-run only. Does not open the main Buzzard catalog database.
 * Does not enable sales, exclusive SoT, or PUSAT_RUNTIME_HEALTHY.
 */
const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { MODE, label } = require("../integrationMode");
const { getStatus: getProductSotStatus } = require("../productSot");
const { createIdempotencyService } = require("./idempotencyService");
const { roster } = require("./council");
const { openDurableFile } = require("./durable");
const { TOPICS } = require("./doguResearch");

const ACTIONS = Object.freeze({
  PING: "PING",
  GET_SOT_STATUS: "GET_SOT_STATUS",
  GET_SALES_GATE: "GET_SALES_GATE",
  GET_EXCEPTIONS: "GET_EXCEPTIONS",
  GET_COUNCIL: "GET_COUNCIL",
  OPEN_MEETING: "OPEN_MEETING",
  REPORT_MEETING: "REPORT_MEETING",
  CLOSE_MEETING: "CLOSE_MEETING",
  MEMORY_PUT: "MEMORY_PUT",
  MEMORY_GET: "MEMORY_GET",
  RESEARCH_REQUEST: "RESEARCH_REQUEST",
  RESEARCH_COMPLETE: "RESEARCH_COMPLETE",
  LIST_TRADE_HOLDS: "LIST_TRADE_HOLDS",
  SCREEN_TRADE: "SCREEN_TRADE",
  ESAT_STATUS: "ESAT_STATUS",
  ESAT_RECENT: "ESAT_RECENT",
  ESAT_INSPECT: "ESAT_INSPECT",
  ORCHESTRATE_STATUS: "ORCHESTRATE_STATUS",
  ORCHESTRATE_TICK: "ORCHESTRATE_TICK",
  ORCHESTRATE_APPROVE: "ORCHESTRATE_APPROVE",
  SEVENTEEN_AGENT_COUNCIL: "SEVENTEEN_AGENT_COUNCIL",
  TEN_AGENT_COUNCIL: "TEN_AGENT_COUNCIL",
  MULTI_AGENT_FOUNDATION: "MULTI_AGENT_FOUNDATION",
});

const CONTROL_ACTIONS = Object.freeze([
  ACTIONS.GET_COUNCIL,
  ACTIONS.OPEN_MEETING,
  ACTIONS.REPORT_MEETING,
  ACTIONS.CLOSE_MEETING,
  ACTIONS.MEMORY_PUT,
  ACTIONS.MEMORY_GET,
  ACTIONS.RESEARCH_REQUEST,
  ACTIONS.RESEARCH_COMPLETE,
  ACTIONS.LIST_TRADE_HOLDS,
  ACTIONS.SCREEN_TRADE,
  ACTIONS.ESAT_STATUS,
  ACTIONS.ESAT_RECENT,
  ACTIONS.ESAT_INSPECT,
  ACTIONS.ORCHESTRATE_STATUS,
  ACTIONS.ORCHESTRATE_TICK,
  ACTIONS.ORCHESTRATE_APPROVE,
]);

const WRITE_ACTIONS = Object.freeze([
  "SET_PRICE",
  "SET_STOCK",
  "CREATE_SUPPLIER_ORDER",
  "ISSUE_REFUND",
  "UPDATE_PRODUCT",
  "CREATE_ORDER",
  "CAPTURE_PAYMENT",
  "CREATE_SHIPMENT",
  "STOCK_BUY",
]);

const SPECIALISTS = Object.freeze([
  "price",
  "stock",
  "seo",
  "customer",
  "sales",
  "category",
  "supplier",
  "marketplace",
  "product",
  "returns",
  "customs",
  "security",
  "architecture",
]);

const AB27 = Object.freeze([
  "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "EL", "HU", "IE", "IT",
  "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE",
]);

let durableHandle = null;
let idempotencyHandle = null;

function forbiddenDb(filePath) {
  const base = path.basename(String(filePath || ""));
  return !filePath || base === "buzzard.db" || base.startsWith("buzzard_guardian");
}

function isolatedPath(envName, fallbackName) {
  const configured = process.env[envName];
  const resolved = configured || path.join(os.tmpdir(), fallbackName);
  if (forbiddenDb(resolved)) {
    const err = new Error("PRODUCTION_DB_LOCKED");
    err.code = "PRODUCTION_DB_LOCKED";
    throw err;
  }
  return resolved;
}

function getDurable() {
  if (durableHandle) return durableHandle.store;
  const dbPath = isolatedPath("PUSAT_DURABLE_DB", `buzzard-pusat-runtime-${process.pid}.sqlite`);
  const opened = openDurableFile(dbPath);
  if (!opened.ok) {
    const err = new Error(opened.code || "DURABLE_OPEN_FAILED");
    err.code = opened.code || "DURABLE_OPEN_FAILED";
    throw err;
  }
  durableHandle = opened;
  return opened.store;
}

function getIdempotencyService() {
  if (idempotencyHandle) return idempotencyHandle.service;
  const dbPath = isolatedPath("PUSAT_RUNTIME_IDEMPOTENCY_DB", `buzzard-pusat-runtime-idem-${process.pid}.sqlite`);
  let Database = null;
  try {
    Database = require("better-sqlite3");
  } catch {
    Database = require(path.join(__dirname, "..", "..", "node_modules", "better-sqlite3"));
  }
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new Database(dbPath);
  idempotencyHandle = { db, service: createIdempotencyService(db) };
  return idempotencyHandle.service;
}

function isEnabled() {
  return process.env.PUSAT_RUNTIME_ENABLED === "1";
}

function isHealthy() {
  return isEnabled();
}

function health() {
  return {
    name: "pusat",
    enabled: isEnabled(),
    healthy: isHealthy(),
    envHealthyFlag: process.env.PUSAT_RUNTIME_HEALTHY === "1",
    ...label(isEnabled() ? MODE.DRY_RUN : MODE.DISABLED),
    specialists: SPECIALISTS,
    councilMembers: roster().length,
    controlActions: CONTROL_ACTIONS,
    writeActions: [],
    deniedWrites: WRITE_ACTIONS,
    productSot: getProductSotStatus(),
  };
}

function executeEsat(action, payload, { actorId, correlationId }) {
  const esat = require("../security/esatBey");
  if (action === ACTIONS.ESAT_STATUS) {
    return { ok: true, action, data: esat.status(), actorId, correlationId };
  }
  if (action === ACTIONS.ESAT_RECENT) {
    return { ok: true, action, data: esat.recent(payload.limit), actorId, correlationId };
  }
  if (action === ACTIONS.ESAT_INSPECT) {
    return { ok: true, action, data: esat.inspect({ ...payload, actor: actorId || "pusat" }), actorId, correlationId };
  }
  return null;
}

function screenTrade(payload, store) {
  const dest = String(payload.destination || "").toUpperCase();
  const origin = payload.origin || "DE";
  const goodsCode = payload.goodsCode;
  const value = payload.value || 0;
  const inUnion = AB27.includes(dest) || dest === "GR";
  const hold = (reason) => {
    store.holdTrade({
      destination: dest,
      reason,
      payload: { origin, destination: dest, goodsCode, value },
    });
  };
  if (!inUnion) {
    hold(`Destination ${dest} is outside the AB27 table — human trade review required`);
    return {
      ok: false,
      autoApproved: false,
      status: "HUMAN_REVIEW",
      code: "OUTSIDE_AB27",
    };
  }
  if (Number(value) >= 10000) {
    hold("High-value shipment requires human compliance review");
    return {
      ok: false,
      autoApproved: false,
      status: "HUMAN_REVIEW",
      code: "HIGH_VALUE",
    };
  }
  return {
    ok: true,
    autoApproved: false,
    status: "INTRA_EU_ESTIMATE",
    destination: dest,
    sanctionsCleared: false,
    sanctionsNote: "No live sanctions feed is connected. Do not treat this estimate as clearance.",
  };
}

function executeControl(action, payload, { actorId, correlationId }) {
  const store = getDurable();
  if (action === ACTIONS.GET_COUNCIL) {
    return { ok: true, action, data: roster(), actorId, correlationId, ...label(MODE.DRY_RUN) };
  }
  if (action === ACTIONS.OPEN_MEETING) {
    return { ok: true, action, data: store.openMeeting(payload), actorId, correlationId, ...label(MODE.DRY_RUN) };
  }
  if (action === ACTIONS.REPORT_MEETING) {
    return {
      ok: true,
      action,
      data: store.addMeetingEvent({
        meetingId: payload.meetingId,
        kind: "report",
        speakerId: payload.speakerId || actorId,
        payload,
      }),
      correlationId,
      ...label(MODE.DRY_RUN),
    };
  }
  if (action === ACTIONS.CLOSE_MEETING) {
    return { ok: true, action, data: store.closeMeeting(payload.meetingId), correlationId, ...label(MODE.DRY_RUN) };
  }
  if (action === ACTIONS.MEMORY_PUT) {
    return {
      ok: true,
      action,
      data: store.putMemory({
        ownerId: payload.ownerId || actorId,
        key: payload.key,
        value: payload.value,
      }),
      correlationId,
      ...label(MODE.DRY_RUN),
    };
  }
  if (action === ACTIONS.MEMORY_GET) {
    return {
      ok: true,
      action,
      data: store.getMemory({
        ownerId: payload.ownerId,
        requesterId: payload.requesterId || actorId,
      }),
      correlationId,
      ...label(MODE.DRY_RUN),
    };
  }
  if (action === ACTIONS.RESEARCH_REQUEST) {
    if (!TOPICS.includes(payload.topic)) {
      return { ok: false, code: "UNKNOWN_TOPIC", action, correlationId, ...label(MODE.DRY_RUN) };
    }
    return {
      ok: true,
      action,
      data: store.requestResearch({
        fromId: payload.fromId || actorId,
        topic: payload.topic,
        question: payload.question,
      }),
      correlationId,
      ...label(MODE.DRY_RUN),
    };
  }
  if (action === ACTIONS.RESEARCH_COMPLETE) {
    return {
      ok: true,
      action,
      data: store.completeResearch({
        requestId: payload.requestId,
        findings: payload.findings,
        sources: payload.sources,
      }),
      correlationId,
      ...label(MODE.DRY_RUN),
    };
  }
  if (action === ACTIONS.LIST_TRADE_HOLDS) {
    return { ok: true, action, data: store.listHolds(), correlationId, ...label(MODE.DRY_RUN) };
  }
  if (action === ACTIONS.SCREEN_TRADE) {
    const result = screenTrade(payload, store);
    return { ok: result.ok, action, data: result, correlationId, ...label(MODE.DRY_RUN) };
  }
  const esatControl = executeEsat(action, payload, { actorId, correlationId });
  if (esatControl) return { ...esatControl, ...label(MODE.DRY_RUN) };

  if (action === ACTIONS.ORCHESTRATE_STATUS || action === ACTIONS.ORCHESTRATE_TICK || action === ACTIONS.ORCHESTRATE_APPROVE) {
    const { getOrchestrator } = require("./orchRuntime");
    const orch = getOrchestrator({ dbPath: payload.dbPath });
    if (action === ACTIONS.ORCHESTRATE_STATUS) {
      const queueHealth = orch.queue.health();
      return {
        ok: true,
        action,
        data: {
          ...queueHealth,
          inMemory: false,
          hostedFactory: false,
          live: false,
        },
        correlationId,
        ...label(MODE.DRY_RUN),
      };
    }
    if (action === ACTIONS.ORCHESTRATE_APPROVE) {
      return {
        ok: false,
        code: "PERMISSION_DENIED",
        action,
        correlationId,
        ...label(MODE.DISABLED),
      };
    }
    if (payload.schedule) orch.schedule(payload.schedule);
    const tick = orch.tick({ limit: Number(payload.limit) || 1, workerId: payload.workerId || "pusat-worker" });
    return {
      ok: true,
      action,
      data: { ...tick, live: false },
      correlationId,
      ...label(MODE.DRY_RUN),
    };
  }

  return { ok: false, code: "NOT_IMPLEMENTED", action, correlationId, ...label(MODE.DISABLED) };
}

function executeReadOnly(action, payload = {}, { actorId = null, correlationId = null } = {}) {
  const esatResult = executeEsat(action, payload, { actorId, correlationId });
  if (esatResult && !isEnabled()) {
    return esatResult;
  }

  if (!isEnabled()) {
    return {
      ok: false,
      code: "PUSAT_DISABLED",
      action,
      ...label(MODE.DISABLED),
    };
  }

  const corr = correlationId || `pusat_${crypto.randomBytes(6).toString("hex")}`;

  if (WRITE_ACTIONS.includes(action)) {
    return {
      ok: false,
      code: "PERMISSION_DENIED",
      action,
      actorId,
      correlationId: corr,
      retryable: false,
      ...label(MODE.DISABLED),
    };
  }

  if (action === ACTIONS.PING) {
    return { ok: true, action, correlationId: corr, ...label(MODE.DRY_RUN) };
  }

  if (action === ACTIONS.GET_SOT_STATUS) {
    return { ok: true, action, data: getProductSotStatus(), correlationId: corr, ...label(MODE.DRY_RUN) };
  }

  if (action === ACTIONS.GET_SALES_GATE) {
    const { evaluateSalesGate } = require("../salesSafetyGate");
    return { ok: true, action, data: evaluateSalesGate(), correlationId: corr, ...label(MODE.DRY_RUN) };
  }

  if (action === ACTIONS.GET_EXCEPTIONS) {
    return {
      ok: true,
      action,
      data: [],
      correlationId: corr,
      ...label(MODE.DRY_RUN),
    };
  }

  if (action === ACTIONS.TEN_AGENT_COUNCIL || action === ACTIONS.MULTI_AGENT_FOUNDATION) {
    const { createSinanBeyAgent } = require("./sinanBeyAgent");
    const agent = createSinanBeyAgent();
    const data = action === ACTIONS.TEN_AGENT_COUNCIL
      ? agent.tenAgentCouncil({ actorId })
      : agent.multiAgentFoundation({ actorId });
    return {
      ok: data?.ok !== false,
      action,
      data: { ...data, liveVerified: false, productionReady: false },
      actorId,
      correlationId: corr,
      ...label(MODE.DRY_RUN),
    };
  }

  if (action === ACTIONS.SEVENTEEN_AGENT_COUNCIL) {
    const { runCouncil17 } = require("../buzzardNative/core/council17");
    const { resolveAgentInput } = require("../buzzardNative/core/identityRegistry");
    const inputIdentity = resolveAgentInput(actorId || "pusat");
    const council = runCouncil17({ actorId: actorId || "pusat" });
    return {
      ok: council.ok === true,
      action,
      data: {
        ...council,
        inputIdentity,
        liveVerified: false,
        productionReady: false,
      },
      actorId,
      requestedId: inputIdentity.requestedId,
      nativeId: inputIdentity.ok ? inputIdentity.nativeId : null,
      identitiesMerged: false,
      correlationId: corr,
      ...label(MODE.DRY_RUN),
    };
  }

  if (CONTROL_ACTIONS.includes(action)) {
    return executeControl(action, payload, { actorId, correlationId: corr });
  }

  if (esatResult) return { ...esatResult, ...label(MODE.DRY_RUN) };

  return { ok: false, code: "NOT_IMPLEMENTED", action, correlationId: corr, ...label(MODE.DISABLED) };
}

async function dispatch({
  action,
  payload = {},
  actorId = null,
  correlationId = null,
  idempotencyKey = null,
} = {}) {
  const run = () => executeReadOnly(action, payload, { actorId, correlationId });
  if (!idempotencyKey) {
    const result = run();
    return { replayed: false, result };
  }
  const outcome = await getIdempotencyService().execute({
    operation: "PUSAT_DISPATCH",
    idempotencyKey,
    payload: { action, payload },
    correlationId,
    actorId,
    execute: async () => run(),
  });
  return {
    replayed: Boolean(outcome.replayed),
    result: outcome.result,
    idempotency: {
      status: outcome.status,
      operation: outcome.operation,
      idempotencyKey: outcome.idempotencyKey,
    },
  };
}

module.exports = {
  ACTIONS,
  WRITE_ACTIONS,
  CONTROL_ACTIONS,
  SPECIALISTS,
  getDurable,
  isEnabled,
  isHealthy,
  health,
  executeReadOnly,
  dispatch,
  getIdempotencyService,
};
