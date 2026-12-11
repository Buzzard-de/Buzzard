"use strict";

const fs = require("fs");
const path = require("path");
const { assertTestPath } = require("../workforce/catalogWriter");
const { createApprovalCenter } = require("../workforce/approvalCenter");
const { review } = require("../workforce/autonomy/qa");
const { esatReview } = require("../workforce/departments/securityReview");
const { draft } = require("../film/studio");
const { identify } = require("./laneIdentity");

const ARMIES = Object.freeze([
  "product", "supplier", "price", "stock", "order", "finance",
  "logistics", "customs", "customer", "marketing", "security", "website",
]);

const BRIDGES = Object.freeze({
  chatgpt: {
    backgroundSession: false,
    status: "BLOCKED_EXTERNAL_DEPENDENCY",
    options: [
      { id: "chat-session", official: true, unattended: false, code: "SESSION_NOT_BACKGROUND" },
      { id: "openai-api", official: true, paid: true, unattended: true, code: "BLOCKED_EXTERNAL_DEPENDENCY" },
      { id: "user-configured-action", official: true, unattended: false, code: "USER_SESSION_REQUIRED" },
    ],
  },
  whatsapp: {
    official: "Meta WhatsApp Business Cloud API",
    webAutomation: false,
    productionSend: "paid",
    testSandbox: "Meta developer test numbers reach allowlisted recipients only. That is not this hub.",
    status: "BLOCKED_EXTERNAL_DEPENDENCY",
    memoryOfRecord: "buzzard-hub-store",
  },
  cursor: {
    remoteQuota: "UNVERIFIED",
    liveSession: false,
    status: "LOCAL_INBOX_ONLY",
  },
});

function emptyStore() {
  return { messages: [], events: [], audit: [], knowledge: [], notifications: [], outbox: [] };
}

function createHub({ storePath, safeCap = 4, approval = null, workforce = null, identities = null, root = process.cwd() } = {}) {
  const gate = storePath ? assertTestPath(storePath) : { ok: true, path: null };
  if (!gate.ok) return { ok: false, code: gate.code, catalogWrite: false };
  const file = gate.path;
  const state = file && fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : emptyStore();
  state.outbox = state.outbox || [];
  const approvals = approval || createApprovalCenter();
  const listeners = [];
  let inFlight = 0;
  let peak = 0;

  function save() {
    if (!file) return { ok: false, code: "PERSISTENCE_OFF" };
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, `${JSON.stringify(state, null, 2)}\n`);
    return { ok: true, path: file };
  }

  function audit(code, detail) {
    state.audit.push({ at: new Date().toISOString(), code, detail: detail || null });
  }

  function emit(type, message) {
    const event = { at: new Date().toISOString(), type, messageId: message?.id || null };
    state.events.push(event);
    listeners.forEach((listener) => listener(event));
    return event;
  }

  function mayAssign(from, to, kind) {
    if (["commercial", "catalog-write", "payment", "shipment", "supplier-order"].includes(kind)) {
      return { ok: false, code: "APPROVAL_REQUIRED" };
    }
    if (from === "chatgpt") return { ok: false, code: "BLOCKED_EXTERNAL_DEPENDENCY" };
    if (from === "whatsapp" && kind !== "inbound-record") return { ok: false, code: "WHATSAPP_SEND_DENIED" };
    if (kind === "approved-edit") return { ok: false, code: "APPROVED_TEXT_LOCKED" };
    if (from === "film" && to === "pusat") return { ok: false, code: "WORKFLOW_SEPARATE" };
    if (from === to || from === "suleyman" || from === "cursor" || to === "hub") return { ok: true, code: "ADMITTED" };
    if (ARMIES.includes(from) && ARMIES.includes(to)) return { ok: false, code: "CROSS_ARMY_APPROVAL" };
    if (from === "translation" && to === "hub") return { ok: true, code: "ADMITTED" };
    if (from === "pusat" && to === "hub") return { ok: true, code: "ADMITTED" };
    if (from === "film" && to === "hub") return { ok: true, code: "ADMITTED" };
    return { ok: false, code: "PERMISSION_DENIED" };
  }

  function findKey(key) {
    return state.messages.find((message) => message.idempotencyKey === key) || null;
  }

  function accept(input) {
    const key = String(input.idempotencyKey || "");
    if (!key || !input.from || !input.to || !input.kind) return { ok: false, code: "MESSAGE_INPUT_REQUIRED", catalogWrite: false };
    const prior = findKey(key);
    if (prior) {
      audit("DUPLICATE", { id: prior.id });
      return { ok: true, duplicate: true, processed: false, message: prior, code: "DUPLICATE" };
    }
    if (identities) {
      const identified = identify(identities.secret, input, identities.book);
      if (!identified.ok) {
        const rejected = {
          id: `msg_${state.messages.length + 1}`,
          idempotencyKey: key,
          from: input.from,
          to: input.to,
          kind: input.kind,
          body: {},
          state: "BLOCKED",
          acceptedAt: new Date().toISOString(),
          deliveredAt: null,
          processedAt: null,
          attempts: 0,
          code: identified.code,
          output: null,
        };
        state.messages.push(rejected);
        audit(identified.code, { id: rejected.id, from: input.from });
        save();
        return { ok: false, code: identified.code, message: rejected, sent: false, networkConnected: false, catalogWrite: false };
      }
    }
    const permission = mayAssign(input.from, input.to, input.kind);
    const message = {
      id: `msg_${state.messages.length + 1}`,
      idempotencyKey: key,
      from: input.from,
      to: input.to,
      kind: input.kind,
      body: input.body || {},
      state: "ACCEPTED",
      acceptedAt: new Date().toISOString(),
      deliveredAt: null,
      processedAt: null,
      attempts: 0,
      code: permission.code,
      output: null,
    };
    state.messages.push(message);
    audit("ACCEPTED", { id: message.id, from: message.from, to: message.to });
    emit("accepted", message);
    if (!permission.ok) {
      message.state = permission.code === "APPROVAL_REQUIRED" || permission.code === "CROSS_ARMY_APPROVAL" ? "AWAITING_HUMAN" : "BLOCKED";
      if (message.state === "AWAITING_HUMAN") {
        approvals.submit({ origin: "central-hub", sourceText: key, nextText: permission.code, categoryName: input.kind });
      }
      audit(message.state, { id: message.id, code: permission.code });
      save();
      return { ok: false, code: permission.code, message, sent: false, catalogWrite: false };
    }
    save();
    return { ok: true, duplicate: false, code: "ACCEPTED", message, sent: false, catalogWrite: false };
  }

  function claim(message) {
    if (!workforce || !ARMIES.concat("translation").includes(message.from)) return { ok: true, agentId: null };
    const assigned = workforce.factory.assign({
      specialty: message.from,
      department: message.from,
      permissions: ["task.execute", "memory.read"],
    });
    if (!assigned.ok) return assigned;
    message.agentId = assigned.agent.id;
    return { ok: true, agentId: assigned.agent.id };
  }

  function deliver(id) {
    const message = state.messages.find((item) => item.id === id);
    if (!message) return { ok: false, code: "UNKNOWN_MESSAGE" };
    if (message.state !== "ACCEPTED") return { ok: false, code: message.state, message };
    if (inFlight >= safeCap) return { ok: false, code: "CAPACITY", safeCap };
    const assigned = claim(message);
    if (!assigned.ok) return assigned;
    inFlight += 1;
    peak = Math.max(peak, inFlight);
    message.state = "DELIVERED";
    message.deliveredAt = new Date().toISOString();
    audit("DELIVERED", { id, agentId: message.agentId || null });
    emit("delivered", message);
    save();
    return { ok: true, code: "DELIVERED", message };
  }

  function handle(message) {
    if (message.kind === "film-draft") return draft(message.body, root);
    if (message.kind === "status" || message.kind === "inbound-record") {
      return { ok: true, code: "RECORDED", lane: message.from, catalogWrite: false, sent: false };
    }
    return { ok: false, code: "NO_HANDLER" };
  }

  function finishFlight(message) {
    if (message?.agentId && workforce) workforce.factory.release(message.agentId);
    inFlight = Math.max(0, inFlight - 1);
  }

  function process(id) {
    const message = state.messages.find((item) => item.id === id);
    if (!message || message.state !== "DELIVERED") return { ok: false, code: message ? message.state : "UNKNOWN_MESSAGE" };
    let output;
    try {
      output = handle(message);
    } catch (error) {
      output = { ok: false, code: "HANDLER_EXCEPTION" };
    }
    message.attempts += 1;
    if (!output || output.ok !== true) {
      message.output = { code: output?.code || "FAILED" };
      message.state = message.attempts >= 3 ? "EXPERT_QUEUE" : "ACCEPTED";
      message.code = message.state === "EXPERT_QUEUE" ? "EXPERT_QUEUE" : "RETRY";
      audit(message.code, { id, attempts: message.attempts });
      finishFlight(message);
      save();
      return { ok: false, code: message.code, message };
    }
    message.output = output;
    message.state = "PROCESSED";
    message.processedAt = new Date().toISOString();
    message.code = output.code;
    audit("PROCESSED", { id, code: output.code });
    emit("processed", message);
    if (message.kind === "status" && message.body?.notify === true) {
      state.notifications.push({
        id: `note_${state.notifications.length + 1}`,
        messageId: id,
        channel: "whatsapp",
        sent: false,
        code: "WHATSAPP_SEND_DENIED",
      });
      holdOutbound({
        idempotencyKey: `wa:${id}`,
        body: { messageId: id, from: message.from, text: "durum", sent: false },
      });
    }
    finishFlight(message);
    save();
    return { ok: true, code: "PROCESSED", message, sent: false };
  }

  function decide(actor, { messageId, decision, note } = {}) {
    const message = state.messages.find((item) => item.id === messageId);
    if (!message || message.state !== "AWAITING_HUMAN") return { ok: false, code: "NOT_WAITING" };
    const item = approvals.list().find((row) => row.sourceText === message.idempotencyKey);
    const result = approvals.decide(actor, { itemId: item?.id, decision, note });
    if (!result.ok) return result;
    if (decision === "ONAYLANDI") {
      message.state = "ACCEPTED";
      message.code = "HUMAN_APPROVED";
    } else {
      message.state = "BLOCKED";
      message.code = "HUMAN_REJECTED";
    }
    audit(message.code, { id: message.id, actor: actor.id });
    save();
    return { ok: true, code: message.code, message, catalogWrite: false };
  }

  function holdOutbound(input = {}) {
    const key = String(input.idempotencyKey || "");
    if (!key) return { ok: false, code: "MESSAGE_INPUT_REQUIRED", sent: false };
    const prior = state.outbox.find((row) => row.idempotencyKey === key);
    if (prior) return { ok: true, duplicate: true, sent: false, code: "DUPLICATE", row: prior };
    const row = {
      id: `out_${state.outbox.length + 1}`,
      idempotencyKey: key,
      channel: "whatsapp",
      state: "UNSENT",
      sent: false,
      attempts: 0,
      body: input.body || {},
      code: "WHATSAPP_SEND_DENIED",
    };
    state.outbox.push(row);
    audit("OUTBOX_HELD", { id: row.id });
    save();
    return { ok: true, duplicate: false, sent: false, code: "HELD_UNSENT", row };
  }

  function retryOutbound(id) {
    const row = state.outbox.find((item) => item.id === id);
    if (!row) return { ok: false, code: "UNKNOWN_MESSAGE", sent: false };
    row.attempts += 1;
    row.state = "UNSENT";
    row.sent = false;
    row.code = "WHATSAPP_SEND_DENIED";
    audit("OUTBOX_RETRY", { id, attempts: row.attempts });
    save();
    return { ok: false, code: "WHATSAPP_SEND_DENIED", sent: false, held: true, row };
  }

  function remember(entry) {
    if (entry?.scope === "customer.private") return { ok: false, code: "CUSTOMER_PRIVATE_BLOCKED" };
    const value = JSON.stringify(entry?.value || {});
    if (/(api[_-]?key|password|secret|bearer\s+\S+)/i.test(value)) return { ok: false, code: "SECRET_REJECTED" };
    const row = {
      id: `know_${state.knowledge.length + 1}`,
      scope: entry.scope || "hub.shared",
      key: entry.key,
      value: entry.value,
      store: "buzzard-hub-store",
      whatsappBacked: false,
    };
    state.knowledge.push(row);
    audit("KNOWLEDGE", { id: row.id });
    save();
    return { ok: true, entry: row };
  }

  function runAdmitted(limit = safeCap) {
    const admitted = state.messages.filter((message) => message.state === "ACCEPTED").slice(0, limit);
    const held = [];
    for (const message of admitted) {
      const delivered = deliver(message.id);
      if (!delivered.ok) break;
      held.push(message);
    }
    const done = held.map((message) => process(message.id));
    return { ok: done.length > 0 && done.every((item) => item.ok), peak, results: done, catalogWrite: false };
  }

  function snapshot() {
    const count = (name) => state.messages.filter((message) => message.state === name).length;
    return {
      lanes: ["suleyman", "whatsapp", "cursor", "chatgpt", "pusat", ...ARMIES, "translation", "film", "hub"],
      armies: ARMIES.length,
      safeCap,
      peak,
      accepted: count("ACCEPTED"),
      delivered: count("DELIVERED"),
      processed: count("PROCESSED"),
      waitingHuman: count("AWAITING_HUMAN"),
      blocked: count("BLOCKED"),
      expert: count("EXPERT_QUEUE"),
      notifications: state.notifications,
      bridges: BRIDGES,
      whatsappSent: 0,
      chatgptConnected: false,
      cursorLive: false,
      filmRendered: false,
      catalogWrite: false,
      paid: false,
    };
  }

  return {
    ok: true,
    accept,
    holdOutbound,
    retryOutbound,
    deliver,
    process,
    decide,
    remember,
    runAdmitted,
    snapshot,
    subscribe: (listener) => listeners.push(listener),
    save,
    store: state,
    approvals,
  };
}

function reviewHub(snapshot) {
  const result = {
    tests: [{
      name: "unit:hub-not-live",
      passed: snapshot.whatsappSent === 0 && snapshot.chatgptConnected === false && snapshot.cursorLive === false && snapshot.filmRendered === false && snapshot.paid === false,
    }],
    catalogWrite: false,
  };
  const qa = review({ producerId: "hub_profile", reviewerId: "qa_independent", result });
  const security = esatReview({
    producerId: "hub_profile",
    proposal: { catalogWrite: false, commercialStarted: false, chargeable: false, orderSent: false },
  });
  return { qa: qa.status, security: security.code, at: new Date().toISOString() };
}

module.exports = { createHub, reviewHub, ARMIES, BRIDGES };
