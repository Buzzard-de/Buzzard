/**
 * Dry-run payment status with isolated SQLite persistence.
 * Client or browser status is never payment proof. No money movement.
 */

const crypto = require("crypto");
const { envelope, fail, externalAccessRequired } = require("./contractEnvelope");
const isolated = require("./paylogIsolatedStore");
const paymentAudit = require("./paymentAudit");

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

function rowFromSql(sqlRow) {
  if (!sqlRow) return null;
  return {
    paymentId: sqlRow.payment_id,
    orderId: sqlRow.order_id,
    provider: sqlRow.provider,
    state: sqlRow.state,
    amount: sqlRow.amount,
    currency: sqlRow.currency,
    providerPaymentId: sqlRow.provider_payment_id,
    idempotencyKey: sqlRow.idempotency_key,
    lastReason: sqlRow.last_reason,
    createdAt: sqlRow.created_at,
  };
}

function persist(row) {
  isolated
    .getDb()
    .prepare(
      `INSERT INTO payments (
         payment_id, order_id, provider, state, amount, currency,
         provider_payment_id, idempotency_key, last_reason, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(payment_id) DO UPDATE SET
         state = excluded.state,
         last_reason = excluded.last_reason,
         provider_payment_id = excluded.provider_payment_id`
    )
    .run(
      row.paymentId,
      row.orderId,
      row.provider,
      row.state,
      row.amount,
      row.currency,
      row.providerPaymentId,
      row.idempotencyKey,
      row.lastReason || null,
      row.createdAt
    );
}

function hydrate() {
  store.clear();
  const rows = isolated.getDb().prepare(`SELECT * FROM payments`).all();
  for (const sqlRow of rows) {
    const row = rowFromSql(sqlRow);
    store.set(row.paymentId, row);
  }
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
  isolated.getDb().prepare(`DELETE FROM payments`).run();
}

function recordDryRunPayment(input = {}) {
  hydrate();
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
          persisted: true,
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
  persist(row);
  paymentAudit.record("payment.recorded", {
    paymentId,
    orderId,
    provider,
    amount,
    currency,
    state: row.state,
  });
  return envelope({
    ok: true,
    duplicate: false,
    payment: publicPayment(row),
    captured: false,
    paid: false,
    persisted: true,
    storePath: isolated.currentPath(),
  });
}

function getPaymentStatus(input = {}) {
  hydrate();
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
    persisted: true,
    storePath: isolated.currentPath(),
    note: "Local dry-run status only. Provider HTTP is not used.",
  });
}

function applyLocalState(paymentId, state, reason) {
  hydrate();
  const row = store.get(String(paymentId || ""));
  if (!row) return fail("PAYMENT_NOT_FOUND");
  if (!PAYMENT_STATES.includes(state)) return fail("STATE_INVALID", { state });
  row.state = state;
  row.lastReason = reason || null;
  store.set(row.paymentId, row);
  persist(row);
  paymentAudit.record("payment.state", {
    paymentId: row.paymentId,
    orderId: row.orderId,
    state,
    reason: reason || null,
  });
  return envelope({
    ok: true,
    payment: publicPayment(row),
    captured: false,
    paid: false,
    reason: reason || null,
    persisted: true,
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
  hydrate();
  return envelope({
    ok: true,
    count: store.size,
    payments: [...store.values()].map(publicPayment),
    persisted: true,
    storePath: isolated.currentPath(),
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
