/**
 * Deutsche Bank dry-run adapter. Local IBAN and transfer documents only.
 * No bank HTTP, no EBICS session, no real money movement.
 */

const { envelope, fail, externalAccessRequired, envPresent, missingEnv } = require("./contractEnvelope");
const sepaAdapter = require("./sepaAdapter");
const paymentStatus = require("./paymentStatus");

const PROVIDER = "deutsche_bank";
const CREDENTIAL_ENV = Object.freeze(["DEUTSCHE_BANK_CLIENT_ID", "DEUTSCHE_BANK_CLIENT_SECRET"]);

function credentialsPresent() {
  return envPresent(CREDENTIAL_ENV);
}

function operationalStatus() {
  const missing = missingEnv(CREDENTIAL_ENV);
  return envelope({
    ok: true,
    provider: PROVIDER,
    bank: "Deutsche Bank AG",
    credentialsPresent: credentialsPresent(),
    missingEnv: missing,
    code: missing.length ? "EXTERNAL_ACCESS_REQUIRED" : "LIVE_HTTP_BLOCKED",
    externalAccessRequired: missing.length > 0,
    transferIssued: false,
    submitted: false,
    liveVerified: false,
  });
}

function initiateTransfer(input = {}) {
  const ibanCheck = sepaAdapter.validateIban(input.creditorIban || input.iban);
  if (!ibanCheck.ok) return fail(ibanCheck.code, { provider: PROVIDER, transferIssued: false });
  const amount = Number(input.amount);
  if (!Number.isFinite(amount) || amount <= 0) return fail("AMOUNT_REQUIRED", { provider: PROVIDER });
  const currency = String(input.currency || "EUR").toUpperCase();
  if (currency !== "EUR") return fail("CURRENCY_UNSUPPORTED", { provider: PROVIDER, currency });

  const recorded = paymentStatus.recordDryRunPayment({
    orderId: input.orderId || `db-${Date.now()}`,
    provider: PROVIDER,
    amount,
    currency,
    idempotencyKey: input.idempotencyKey,
    state: "PAYMENT_PENDING",
  });

  return envelope({
    ok: true,
    provider: PROVIDER,
    executed: false,
    submitted: false,
    transferIssued: false,
    captured: false,
    paid: false,
    payment: recorded.payment || null,
    creditorIban: ibanCheck.iban,
    amount,
    currency,
    code: credentialsPresent() ? "TRANSFER_DRY_RUN" : "EXTERNAL_ACCESS_REQUIRED",
    externalAccessRequired: !credentialsPresent(),
    note: "Deutsche Bank transfer is recorded locally and never submitted.",
  });
}

function submitTransfer(input = {}) {
  const local = initiateTransfer(input);
  if (!local.ok) return local;
  if (!credentialsPresent()) {
    return externalAccessRequired({
      provider: PROVIDER,
      submitted: false,
      transferIssued: false,
      missingEnv: missingEnv(CREDENTIAL_ENV),
      payment: local.payment,
    });
  }
  return fail("LIVE_HTTP_BLOCKED", {
    provider: PROVIDER,
    submitted: false,
    transferIssued: false,
    payment: local.payment,
    note: "Deutsche Bank HTTP stays blocked even when credentials exist.",
  });
}

function retrieveAccountStatus(input = {}) {
  if (!credentialsPresent()) {
    return externalAccessRequired({
      provider: PROVIDER,
      paymentId: input.paymentId || null,
      missingEnv: missingEnv(CREDENTIAL_ENV),
      authoritative: false,
    });
  }
  return fail("LIVE_HTTP_BLOCKED", {
    provider: PROVIDER,
    authoritative: false,
    captured: false,
    paid: false,
  });
}

function refund() {
  return fail("REFUND_BLOCKED", {
    provider: PROVIDER,
    executed: false,
    realRefund: false,
  });
}

module.exports = {
  PROVIDER,
  CREDENTIAL_ENV,
  credentialsPresent,
  operationalStatus,
  initiateTransfer,
  submitTransfer,
  retrieveAccountStatus,
  refund,
};
