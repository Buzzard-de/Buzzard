/**
 * Dry-run payment verification for PayPal, Deutsche Bank, and SEPA.
 * Client paid is never proof. Provider HTTP stays blocked.
 */

const { envelope, fail, externalAccessRequired, missingEnv } = require("./contractEnvelope");
const paymentStatus = require("./paymentStatus");
const paymentAudit = require("./paymentAudit");
const paypalAdapter = require("./paypalAdapter");
const deutscheBankAdapter = require("./deutscheBankAdapter");
const sepaAdapter = require("./sepaAdapter");

const PROVIDER_ENV = Object.freeze({
  paypal: ["PAYPAL_CLIENT_ID", "PAYPAL_CLIENT_SECRET"],
  deutsche_bank: ["DEUTSCHE_BANK_CLIENT_ID", "DEUTSCHE_BANK_CLIENT_SECRET"],
  sepa: ["SEPA_CREDITOR_ID", "BANK_ACCOUNT_IBAN"],
});

function credentialsPresent(provider) {
  const names = PROVIDER_ENV[provider];
  if (!names) return false;
  return missingEnv(names).length === 0;
}

function verifyLocal(input = {}) {
  const client = paymentStatus.clientCannotMarkPaid(input.clientStatus);
  const local = paymentStatus.getPaymentStatus({
    paymentId: input.paymentId,
    orderId: input.orderId,
  });
  if (!local.ok) {
    paymentAudit.record("payment.verify.missing", {
      paymentId: input.paymentId || null,
      orderId: input.orderId || null,
      reason: local.code,
    });
    return fail(local.code || "PAYMENT_NOT_FOUND", {
      verified: false,
      paid: false,
      captured: false,
      authoritative: false,
      clientAccepted: false,
    });
  }

  const expectedAmount = input.expectedAmount ?? input.amount;
  if (expectedAmount != null && Number(expectedAmount) !== Number(local.payment.amount)) {
    paymentAudit.record("payment.verify.amount_mismatch", {
      paymentId: local.payment.paymentId,
      orderId: local.payment.orderId,
      expectedAmount,
      localAmount: local.payment.amount,
    });
    return fail("AMOUNT_MISMATCH", {
      verified: false,
      paid: false,
      captured: false,
      payment: local.payment,
      clientAccepted: false,
    });
  }

  paymentAudit.record("payment.verify.local", {
    paymentId: local.payment.paymentId,
    orderId: local.payment.orderId,
    provider: local.payment.provider,
  });

  return envelope({
    ok: true,
    verified: false,
    localRecordFound: true,
    paid: false,
    captured: false,
    authoritative: false,
    clientAccepted: client.accepted === true,
    clientReason: client.reason,
    payment: local.payment,
    state: local.state,
    note: "Local dry-run record found. Provider verification is not authoritative in this wave.",
  });
}

function verifyProvider(input = {}) {
  const provider = String(input.provider || "").trim().toLowerCase().replace(/-/g, "_");
  if (!PROVIDER_ENV[provider]) {
    return fail("PROVIDER_UNKNOWN", { provider: provider || null, verified: false, paid: false });
  }

  const local = verifyLocal(input);
  if (!credentialsPresent(provider)) {
    paymentAudit.record("payment.verify.external_access_required", {
      paymentId: input.paymentId || local.payment?.paymentId || null,
      orderId: input.orderId || local.payment?.orderId || null,
      provider,
      missingEnv: missingEnv(PROVIDER_ENV[provider]),
    });
    return externalAccessRequired({
      provider,
      verified: false,
      paid: false,
      captured: false,
      authoritative: false,
      missingEnv: missingEnv(PROVIDER_ENV[provider]),
      local,
      note: "Provider payment verification needs credentials. Missing credentials are not treated as paid.",
    });
  }

  paymentAudit.record("payment.verify.live_http_blocked", {
    paymentId: input.paymentId || local.payment?.paymentId || null,
    orderId: input.orderId || local.payment?.orderId || null,
    provider,
  });

  const blocked =
    provider === "paypal"
      ? paypalAdapter.retrieveLiveStatus({ paymentId: input.paymentId })
      : provider === "deutsche_bank"
        ? deutscheBankAdapter.retrieveAccountStatus({ paymentId: input.paymentId })
        : sepaAdapter.retrieveBankStatus({ paymentId: input.paymentId });

  return fail("LIVE_HTTP_BLOCKED", {
    provider,
    verified: false,
    paid: false,
    captured: false,
    authoritative: false,
    local,
    providerResult: blocked,
    note: "Live provider verification HTTP stays blocked even when credentials exist.",
  });
}

function verifyWebhookDryRun(input = {}) {
  const provider = String(input.provider || "paypal").toLowerCase();
  if (provider !== "paypal") {
    return fail("PROVIDER_UNKNOWN", { provider, verified: false });
  }
  return paypalAdapter.verifyWebhook({
    rawBody: input.rawBody,
    headers: input.headers || {},
    webhookId: input.webhookId,
    verifyFn: input.verifyFn,
  });
}

module.exports = {
  PROVIDER_ENV,
  credentialsPresent,
  verifyLocal,
  verifyProvider,
  verifyWebhookDryRun,
};
