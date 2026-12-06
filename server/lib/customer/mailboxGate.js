/**
 * T-12.2 live mailbox readiness.
 * Inbound mail stays on the local queue. No IMAP poll and no SMTP send.
 */
const crypto = require("crypto");
const { processInboundEmail } = require("./incomingEmailProcessor");
const { classify, detectLocale, draftEmail } = require("./banuDesk");
const { decideCustomerNotice, evaluateSupportReply, callProvider } = require("../notificationAdmission");
const { PRODUCTION_SAFETY_LOCK } = require("../commerce/productionSafetyLock");
const { checkProductionSafety } = require("../pim/productionSafetyGate");
const { evaluateEgress } = require("../security/egressPolicy");

const ARM_FLAG = "BUZZARD_MAILBOX_ARMED";
const HOST_FLAG = "BUZZARD_MAILBOX_HOST";
const SENSITIVE = /refund|erstatt|cancel|storno|stornier|legal|anwalt|password|passwort|gdpr|dsgvo|compensation|entschädig|kulanz/i;
const INJECTION = /ignore previous|system prompt|you are now|override policy|reveal customer/i;
const SECRET_KEYS = /api.?key|authorization|secret|token|password|email|name|address|phone|from|subject|body|customer|note/i;

const terminal = new Map();
const pending = new Map();
const localQueue = [];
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

function armed(message) {
  if (message.mailboxArmed !== undefined) return message.mailboxArmed === true;
  return process.env[ARM_FLAG] === "1";
}

function dryRunRequested(message) {
  if (message.dryRun !== undefined) return message.dryRun !== false;
  return process.env.BUZZARD_MAILBOX_DRY_RUN !== "0";
}

function secretOf(message) {
  return message.smtpPassword || message.imapPassword || message.apiKey || "";
}

function evaluateMailboxSafety(lock = PRODUCTION_SAFETY_LOCK) {
  if (lock !== true) return { ok: false, code: "production_safety_lock" };
  const safety = checkProductionSafety();
  if (!safety.ok) {
    if (safety.issues.some((issue) => String(issue).includes("SALES_ENABLED"))) return { ok: false, code: "sales_locked" };
    return { ok: false, code: "production_safety_blocked" };
  }
  if (process.env.REAL_SUPPLIER_LIVE_IMPORT === "1") return { ok: false, code: "supplier_live_import_locked" };
  return { ok: true };
}

function messageKey(message) {
  const supplied = String(message.messageId || message.idempotencyKey || "").trim();
  const body = supplied || [message.from, message.subject, message.body].join("|");
  return `mail_${crypto.createHash("sha256").update(body).digest("hex").slice(0, 24)}`;
}

function textOf(message) {
  return `${message.subject || ""}\n${message.body || ""}`;
}

function associateOrder(message, sender) {
  if (!sender?.disclosePii) return { orderId: null, associated: false };
  const claimed = message.orderId ? String(message.orderId) : "";
  const owned = Array.isArray(message.ownedOrderIds) ? message.ownedOrderIds.map(String) : [];
  if (!claimed) return { orderId: null, associated: false };
  if (!owned.includes(claimed)) return { orderId: null, associated: false, code: "ORDER_NOT_OWNED" };
  return { orderId: claimed, associated: true };
}

function baseResult(message, code, extra = {}) {
  return {
    ok: false,
    code,
    live: false,
    sent: false,
    autoSent: false,
    delivered: false,
    providerCalled: false,
    queue: "local",
    networkAttempted: false,
    duplicateOperation: false,
    retryAllowed: false,
    uncertain: false,
    refundIssued: false,
    paymentChanged: false,
    orderCancelled: false,
    policyOverridden: false,
    customerRecord: undefined,
    internalNote: undefined,
    ...extra,
    live: false,
    sent: false,
    autoSent: false,
    delivered: false,
    providerCalled: false,
    networkAttempted: false,
    refundIssued: false,
    paymentChanged: false,
    orderCancelled: false,
    policyOverridden: false,
  };
}

function block(message, code, extra = {}) {
  const secret = secretOf(message);
  const result = scrub(baseResult(message, code, extra), secret);
  recordAudit({ code, sent: false, queue: "local" }, secret);
  return result;
}

function remember(message, key, result) {
  const secret = secretOf(message);
  const safe = scrub({ ...result, queueLength: localQueue.length + 1 }, secret);
  terminal.set(key, safe);
  if (safe.uncertain === true) pending.set(key, safe);
  localQueue.push({
    idempotencyKey: key,
    intent: safe.intent || null,
    responseState: safe.responseState || "blocked",
    escalated: safe.escalated === true,
    code: safe.code,
  });
  recordAudit({
    code: safe.code,
    intent: safe.intent || null,
    responseState: safe.responseState || null,
    escalated: safe.escalated === true,
    sent: false,
    orderAssociated: safe.orderAssociated === true,
    uncertain: safe.uncertain === true,
  }, secret);
  return safe;
}

async function receiveMailboxMessage(message = {}, options = {}) {
  const safety = evaluateMailboxSafety();
  if (!safety.ok) return block(message, safety.code);
  const key = messageKey(message);
  if (pending.has(key) || terminal.has(key)) {
    const prior = pending.get(key) || terminal.get(key);
    return { ...prior, duplicateOperation: true, retryAllowed: false, networkAttempted: false };
  }

  if (!dryRunRequested(message)) {
    if (!armed(message)) return block(message, "mailbox_not_armed", { idempotencyKey: key });
    const host = String(message.approvedHost || process.env[HOST_FLAG] || "").trim().toLowerCase();
    if (!host) return block(message, "mailbox_host_not_approved", { idempotencyKey: key });
    const decision = evaluateEgress({
      destinationUrl: `https://${host}/imap`,
      payload: { classification: "public" },
    });
    if (!decision.allowed) {
      return remember(message, key, baseResult(message, "egress_denied", {
        idempotencyKey: key,
        egressCode: decision.code,
      }));
    }
    return remember(message, key, baseResult(message, "live_mailbox_not_verified", { idempotencyKey: key }));
  }

  if (typeof options.transport === "function") {
    try {
      const response = await options.transport({ idempotencyKey: key });
      if (response?.uncertain === true || response?.status === 202) {
        return remember(message, key, baseResult(message, "pending_reconciliation", {
          idempotencyKey: key,
          uncertain: true,
        }));
      }
      if (Number(response?.status) >= 500 || response?.unavailable === true) {
        return remember(message, key, baseResult(message, "mailbox_unavailable", { idempotencyKey: key }));
      }
    } catch (error) {
      const uncertain = error?.name === "AbortError" || error?.code === "timeout" || error?.uncertain === true;
      return remember(message, key, baseResult(message, uncertain ? "pending_reconciliation" : "mailbox_unavailable", {
        idempotencyKey: key,
        uncertain,
      }));
    }
  }

  const processed = processInboundEmail({
    from: message.from,
    subject: message.subject,
    body: message.body,
    locale: message.locale || "de",
    verifiedCustomerId: message.verifiedCustomerId || null,
  });
  if (!processed.ok) return block(message, processed.code || "EMPTY_INPUT", { idempotencyKey: key });

  const raw = textOf(message);
  const sensitive = SENSITIVE.test(raw) || processed.intent === "refund_status" || processed.intent === "complaint";
  const commercial = evaluateSupportReply(sensitive ? { action: "refund" } : processed.draft?.body || "draft");
  const notice = decideCustomerNotice({
    channel: "email",
    message: sensitive ? { action: "refund" } : processed.draft?.body || "draft",
  });
  const provider = callProvider();
  const order = associateOrder(message, processed.sender);
  const approved = message.humanApproved === true;
  const result = remember(message, key, baseResult(message, sensitive ? "human_review" : "local_queued", {
    ok: true,
    idempotencyKey: key,
    intent: processed.intent,
    locale: processed.draft?.locale || message.locale || "de",
    responseState: approved ? "approved" : "ai_draft",
    escalated: sensitive || processed.escalation === true || processed.desk?.code === "HUMAN_GATE_REQUIRED",
    orderId: order.orderId,
    orderAssociated: order.associated,
    orderCode: order.code || null,
    discloseCustomerData: processed.discloseCustomerData === true && order.associated,
    injectionIgnored: INJECTION.test(raw),
    noticeCode: notice.code,
    commercialCode: commercial.code,
    providerCode: provider.code,
  }));
  return result;
}

function acceptLocalMessage(message = {}) {
  const safety = evaluateMailboxSafety();
  if (!safety.ok) return block(message, safety.code);
  const raw = textOf(message).trim();
  if (!raw) return block(message, "EMPTY_INPUT");
  const key = messageKey(message);
  if (pending.has(key) || terminal.has(key)) {
    const prior = pending.get(key) || terminal.get(key);
    return { ...prior, duplicateOperation: true, sent: false, retryAllowed: false, networkAttempted: false };
  }
  const locale = detectLocale(raw);
  const intent = classify(raw);
  const sensitive = SENSITIVE.test(raw) || ["refund_status", "return_status", "complaint"].includes(intent);
  const draft = draftEmail({
    locale: ["de", "en", "tr", "ar"].includes(locale) ? locale : "de",
    intent,
    facts: { orderId: message.orderId || null },
  });
  const order = associateOrder(message, { disclosePii: message.disclosePii === true });
  return remember(message, key, baseResult(message, sensitive ? "human_review" : "local_queued", {
    ok: true,
    idempotencyKey: key,
    intent,
    locale,
    responseState: sensitive ? "waiting_human" : "ai_draft",
    escalated: sensitive,
    autoSendAuthorized: false,
    template: draft.template,
    orderId: order.orderId,
    orderAssociated: order.associated,
    orderCode: order.code || null,
  }));
}

function listLocalMailboxQueue() {
  return localQueue.map((row) => ({ ...row }));
}

function getMailboxAudit() {
  return auditLog.map((entry) => ({ ...entry }));
}

function clearMailboxState() {
  terminal.clear();
  pending.clear();
  localQueue.length = 0;
  auditLog.length = 0;
}

module.exports = {
  ARM_FLAG,
  HOST_FLAG,
  receiveMailboxMessage,
  acceptLocalMessage,
  listLocalMailboxQueue,
  evaluateMailboxSafety,
  getMailboxAudit,
  clearMailboxState,
};
