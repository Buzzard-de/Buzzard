/**
 * Dry-run refund integration. Local refund records only.
 * Real refunds stay blocked. realMoneyMovement stays false.
 */

const crypto = require("crypto");
const { envelope, fail, externalAccessRequired, missingEnv } = require("./contractEnvelope");
const paymentStatus = require("./paymentStatus");
const paymentAudit = require("./paymentAudit");
const store = require("./paylogIsolatedStore");
const paypalAdapter = require("./paypalAdapter");
const deutscheBankAdapter = require("./deutscheBankAdapter");

const PROVIDER_ENV = Object.freeze({
  paypal: ["PAYPAL_CLIENT_ID", "PAYPAL_CLIENT_SECRET"],
  deutsche_bank: ["DEUTSCHE_BANK_CLIENT_ID", "DEUTSCHE_BANK_CLIENT_SECRET"],
  sepa: ["SEPA_CREDITOR_ID", "BANK_ACCOUNT_IBAN"],
});

function publicRefund(row) {
  if (!row) return null;
  return {
    refundId: row.refund_id || row.refundId,
    paymentId: row.payment_id || row.paymentId || null,
    orderId: row.order_id || row.orderId || null,
    provider: row.provider || null,
    amount: row.amount,
    currency: row.currency,
    state: row.state,
    realRefund: false,
    realMoneyMovement: false,
    live: false,
    dryRun: true,
  };
}

function recordRefund(input = {}) {
  const local = paymentStatus.getPaymentStatus({
    paymentId: input.paymentId,
    orderId: input.orderId,
  });
  if (!local.ok) return fail(local.code || "PAYMENT_NOT_FOUND", { realRefund: false });

  const amount = input.amount == null ? local.payment.amount : Number(input.amount);
  if (!Number.isFinite(amount) || amount <= 0) return fail("AMOUNT_REQUIRED", { realRefund: false });
  if (amount > Number(local.payment.amount)) {
    return fail("REFUND_EXCEEDS_PAYMENT", { realRefund: false, payment: local.payment });
  }

  const refundId = `ref_${crypto.randomBytes(6).toString("hex")}`;
  const createdAt = new Date().toISOString();
  store
    .getDb()
    .prepare(
      `INSERT INTO refunds (refund_id, payment_id, order_id, provider, amount, currency, state, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      refundId,
      local.payment.paymentId,
      local.payment.orderId,
      local.payment.provider,
      amount,
      local.payment.currency,
      "REFUND_RECORDED_DRY_RUN",
      createdAt
    );

  paymentStatus.applyLocalState(local.payment.paymentId, "PAYMENT_REFUNDED", "refund_record_only");
  paymentAudit.record("payment.refund.recorded", {
    paymentId: local.payment.paymentId,
    orderId: local.payment.orderId,
    refundId,
    amount,
    realRefund: false,
  });

  return envelope({
    ok: true,
    executed: false,
    realRefund: false,
    refund: publicRefund({
      refundId,
      paymentId: local.payment.paymentId,
      orderId: local.payment.orderId,
      provider: local.payment.provider,
      amount,
      currency: local.payment.currency,
      state: "REFUND_RECORDED_DRY_RUN",
    }),
    payment: paymentStatus.getPaymentStatus({ paymentId: local.payment.paymentId }).payment,
    paid: false,
    captured: false,
    note: "Refund recorded locally. No provider refund HTTP and no money movement.",
  });
}

function issueRefund(input = {}) {
  const recorded = recordRefund(input);
  if (!recorded.ok) return recorded;
  const provider = String(recorded.refund.provider || input.provider || "").toLowerCase();
  const names = PROVIDER_ENV[provider] || [];
  const missing = missingEnv(names);

  if (provider === "paypal") paypalAdapter.refund({ paymentId: recorded.refund.paymentId });
  if (provider === "deutsche_bank") deutscheBankAdapter.refund();

  if (missing.length) {
    paymentAudit.record("payment.refund.external_access_required", {
      paymentId: recorded.refund.paymentId,
      orderId: recorded.refund.orderId,
      refundId: recorded.refund.refundId,
      provider,
      missingEnv: missing,
    });
    return externalAccessRequired({
      provider,
      refund: recorded.refund,
      realRefund: false,
      executed: false,
      missingEnv: missing,
      note: "Live refund needs credentials. Local dry-run record is not a real refund.",
    });
  }

  paymentAudit.record("payment.refund.blocked", {
    paymentId: recorded.refund.paymentId,
    orderId: recorded.refund.orderId,
    refundId: recorded.refund.refundId,
    provider,
  });
  return fail("REFUND_BLOCKED", {
    provider,
    refund: recorded.refund,
    realRefund: false,
    executed: false,
    note: "Real refunds stay blocked even when credentials exist.",
  });
}

function getRefund(refundId) {
  const row = store.getDb().prepare(`SELECT * FROM refunds WHERE refund_id = ?`).get(String(refundId || ""));
  if (!row) return fail("REFUND_NOT_FOUND", { realRefund: false });
  return envelope({ ok: true, refund: publicRefund(row), realRefund: false });
}

function listRefunds(input = {}) {
  const orderId = String(input.orderId || "").trim();
  const rows = orderId
    ? store.getDb().prepare(`SELECT * FROM refunds WHERE order_id = ? ORDER BY created_at DESC`).all(orderId)
    : store.getDb().prepare(`SELECT * FROM refunds ORDER BY created_at DESC`).all();
  return envelope({
    ok: true,
    count: rows.length,
    refunds: rows.map(publicRefund),
    realRefund: false,
  });
}

function resetStore() {
  store.getDb().prepare(`DELETE FROM refunds`).run();
}

module.exports = {
  recordRefund,
  issueRefund,
  getRefund,
  listRefunds,
  resetStore,
};
