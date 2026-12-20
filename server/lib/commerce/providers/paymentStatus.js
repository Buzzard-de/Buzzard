/**
 * In-memory dry-run payment status. No catalog database. No money movement.
 * Client or browser status is never payment proof.
 */

const crypto = require("crypto");
const { envelope, fail, externalAccessRequired } = require("./contractEnvelope");

const PAYMENT_STATES = Object.freeze([
  "PAYMENT_PENDING",
  "PAYMENT_REQUIRES_CUSTOMER_ACTION",
  "PAYMENT_AUTHORIZED",
  "PAYMENT_CAPTURE_PENDING",
  "PAYMENT_CAPTURED",
  "PAYMENT_FAILED",
  "PAYMENT_CANCELLED",
  "PAYMENT_REFUNDED",
  "PAYMENT_RECONCILIATION_REQUIRED",
]);

const store = new Map();

function newId(prefix) {
  return `${prefix}_${crypto.randomBytes(6).toString("hex")}`;
}

function publicPayment(row) {
  if (!row) return null;
  return {
    paymentId: row.paymentId,
    orderId: row.orderId,
    provider: row.provider,
    state: row.state,
    amount: row.amount,
    currency: row.currency,
    captured: false,
    paid: false,
    providerPaymentId: row.providerPaymentId,
    idempotencyKey: row.idempotencyKey,
    realMoneyMovement: false,
    live: false,
    dryRun: true,
  };
}

function resetStore() {
  store.clear();
}

function recordDryRunPayment(input = {}) {
  const orderId = String(input.orderId || "").trim();
  const provider = String(input.provider || "").trim().toLowerCase();
  const amount = Number(input.amount);
  const currency = String(input.currency || "EUR").toUpperCase();
  if (!orderId) return fail("ORDER_REQUIRED");
  if (!provider) return fail("PROVIDER_REQUIRED");
  if (!Number.isFinite(amount) || amount <= 0) return fail("AMOUNT_REQUIRED");
  if (currency !== "EUR") return fail("CURRENCY_UNSUPPORTED", { currency });

  if (input.idempotencyKey) {
    for (const row of store.values()) {
      if (row.idempotencyKey === input.idempotencyKey) {
        return envelope({
          ok: true,
          duplicate: true,
          payment: publicPayment(row),
          captured: false,
          paid: false,
        });
      }
    }
  }

  const paymentId = input.paymentId || newId("pay");
  const row = {
    paymentId,
    orderId,
    provider,
    state: input.state || "PAYMENT_PENDING",
    amount,
    currency,
    providerPaymentId: input.providerPaymentId || null,
    idempotencyKey: input.idempotencyKey || null,
    createdAt: new Date().toISOString(),
  };
  store.set(paymentId, row);
  return envelope({
    ok: true,
    duplicate: false,
    payment: publicPayment(row),
    captured: false,
    paid: false,
  });
}

function getPaymentStatus(input = {}) {
  const paymentId = String(input.paymentId || "").trim();
  const orderId = String(input.orderId || "").trim();
  let row = paymentId ? store.get(paymentId) : null;
  if (!row && orderId) {
    row = [...store.values()].reverse().find((item) => item.orderId === orderId) || null;
  }
  if (!row) {
    return fail("PAYMENT_NOT_FOUND", { paymentId: paymentId || null, orderId: orderId || null });
  }
  return envelope({
    ok: true,
    payment: publicPayment(row),
    state: row.state,
    captured: false,
    paid: false,
    authoritative: false,
    note: "Local dry-run status only. Provider HTTP is not used.",
  });
}

function applyLocalState(paymentId, state, reason) {
  const row = store.get(String(paymentId || ""));
  if (!row) return fail("PAYMENT_NOT_FOUND");
  if (!PAYMENT_STATES.includes(state)) return fail("STATE_INVALID", { state });
  row.state = state;
  row.lastReason = reason || null;
  store.set(row.paymentId, row);
  return envelope({
    ok: true,
    payment: publicPayment(row),
    captured: false,
    paid: false,
    reason: reason || null,
  });
}

function clientCannotMarkPaid(clientStatus) {
  return envelope({
    ok: true,
    accepted: false,
    paid: false,
    captured: false,
    clientStatus: clientStatus == null ? null : String(clientStatus),
    reason: "CLIENT_STATUS_NOT_AUTHORITATIVE",
  });
}

function retrieveProviderStatus(input = {}) {
  const provider = String(input.provider || "").toLowerCase();
  const credentials = input.credentialsPresent === true;
  if (!credentials) {
    return externalAccessRequired({
      provider,
      paymentId: input.paymentId || null,
      providerPaymentId: input.providerPaymentId || null,
      authoritative: false,
      note: "Provider status lookup needs credentials and is not faked as paid.",
    });
  }
  return fail("LIVE_HTTP_BLOCKED", {
    provider,
    executed: false,
    authoritative: false,
    captured: false,
    paid: false,
    note: "Live provider status HTTP stays blocked in this wave.",
  });
}

function snapshot() {
  return envelope({
    ok: true,
    count: store.size,
    payments: [...store.values()].map(publicPayment),
  });
}

module.exports = {
  PAYMENT_STATES,
  resetStore,
  recordDryRunPayment,
  getPaymentStatus,
  applyLocalState,
  clientCannotMarkPaid,
  retrieveProviderStatus,
  snapshot,
};
