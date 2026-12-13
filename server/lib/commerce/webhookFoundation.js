/**
 * Part 8 — Payment webhook foundation (signature + idempotency)
 */
const crypto = require("crypto");
const { db } = require("../db");
const { getEffectiveFlags } = require("./commerceFeatureFlags");
const { logSecurityEvent } = require("../securityLog");

function safeEqual(left, right) {
  const a = Buffer.from(String(left));
  const b = Buffer.from(String(right));
  if (a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

function verifySignature(payload, signature, secret) {
  if (!secret || !signature) return false;
  const sig = String(signature).trim();
  if (sig.includes("v1=")) {
    const parts = Object.fromEntries(
      sig.split(",").map((piece) => {
        const index = piece.indexOf("=");
        return [piece.slice(0, index).trim(), piece.slice(index + 1).trim()];
      })
    );
    const stamp = Number(parts.t);
    const ageSeconds = Math.abs(Date.now() / 1000 - stamp);
    if (!Number.isFinite(stamp) || ageSeconds > 300) return false;
    const expected = crypto.createHmac("sha256", secret).update(`${parts.t}.${payload}`).digest("hex");
    return safeEqual(parts.v1 || "", expected);
  }
  const expected = crypto.createHmac("sha256", secret).update(String(payload)).digest("hex");
  return safeEqual(sig, expected);
}

function isDuplicateWebhook(eventId) {
  const row = db.prepare("SELECT id FROM commerce_webhook_events WHERE event_id = ?").get(eventId);
  return Boolean(row);
}

function recordWebhookEvent({ provider, eventId, eventType, payload, verified }) {
  const id = `wh_${crypto.randomBytes(6).toString("hex")}`;
  db.prepare(`
    INSERT INTO commerce_webhook_events(id, provider, event_id, event_type, payload_json, verified)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(id, provider, eventId, eventType, JSON.stringify(payload || {}), verified ? 1 : 0);
  return id;
}

function handleWebhook({ provider, eventId, eventType, rawBody, signature, secret, req }) {
  const blocked = {
    orderCreated: false,
    paymentCreated: false,
    live: false,
    mode: "MOCK",
  };
  const verified = verifySignature(rawBody, signature, secret);
  if (!verified) {
    logSecurityEvent({ type: "payment_attempt_blocked", success: false, detail: { provider, reason: "bad_signature" } });
    return { ...blocked, accepted: false, code: "invalid_signature", status: 401 };
  }

  if (!eventId) {
    return { ...blocked, accepted: false, code: "event_id_required", status: 400, verified: true };
  }
  if (isDuplicateWebhook(eventId)) {
    return { ...blocked, accepted: true, duplicate: true, status: 200, verified: true };
  }

  const flags = getEffectiveFlags();
  let payload = {};
  try {
    payload = JSON.parse(rawBody || "{}");
  } catch {
    payload = {};
  }
  recordWebhookEvent({ provider, eventId, eventType, payload, verified: true });

  if (!flags.salesEnabled || !flags.paymentEnabled) {
    logSecurityEvent({
      type: "payment_attempt_blocked",
      success: false,
      path: req?.url,
      detail: { provider, eventType, reason: "sales_or_payment_disabled" },
    });
    return {
      ...blocked,
      accepted: false,
      verified: true,
      code: "webhook_blocked",
      message: "Webhooks cannot create real orders/payments while sales disabled",
      status: 403,
    };
  }

  return {
    ...blocked,
    accepted: true,
    verified: true,
    status: 200,
    processed: false,
    note: "Signature checked. No live charge without a payment account.",
  };
}

module.exports = {
  verifySignature,
  isDuplicateWebhook,
  recordWebhookEvent,
  handleWebhook,
};
