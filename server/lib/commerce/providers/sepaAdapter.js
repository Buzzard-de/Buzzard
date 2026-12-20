/**
 * SEPA dry-run adapter. IBAN checks and pain.001 documents stay local.
 * No bank HTTP, no collection, no credit transfer submission.
 */

const { envelope, fail, externalAccessRequired, envPresent, missingEnv } = require("./contractEnvelope");
const paymentStatus = require("./paymentStatus");

const PROVIDER = "sepa";
const CREDENTIAL_ENV = Object.freeze(["SEPA_CREDITOR_ID", "BANK_ACCOUNT_IBAN"]);

function iso7064Mod97(value) {
  let remainder = 0;
  for (let i = 0; i < value.length; i += 1) {
    remainder = (remainder * 10 + Number(value[i])) % 97;
  }
  return remainder;
}

function expandIban(iban) {
  const rearranged = iban.slice(4) + iban.slice(0, 4);
  return rearranged
    .split("")
    .map((ch) => {
      const code = ch.charCodeAt(0);
      if (code >= 65 && code <= 90) return String(code - 55);
      return ch;
    })
    .join("");
}

function validateIban(raw) {
  const iban = String(raw || "").replace(/\s+/g, "").toUpperCase();
  if (!/^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$/.test(iban)) {
    return fail("IBAN_FORMAT_INVALID", { valid: false, transferred: false });
  }
  const valid = iso7064Mod97(expandIban(iban)) === 1;
  if (!valid) return fail("IBAN_CHECKSUM_INVALID", { valid: false, iban, transferred: false });
  return envelope({
    ok: true,
    valid: true,
    iban,
    country: iban.slice(0, 2),
    transferred: false,
    code: "IBAN_CHECKSUM_OK",
  });
}

function credentialsPresent() {
  return envPresent(CREDENTIAL_ENV);
}

function operationalStatus() {
  const missing = missingEnv(CREDENTIAL_ENV);
  return envelope({
    ok: true,
    provider: PROVIDER,
    credentialsPresent: credentialsPresent(),
    missingEnv: missing,
    code: missing.length ? "EXTERNAL_ACCESS_REQUIRED" : "LIVE_HTTP_BLOCKED",
    externalAccessRequired: missing.length > 0,
    transferIssued: false,
    collectionIssued: false,
    submitted: false,
  });
}

function prepareCreditTransfer(input = {}) {
  const debtor = validateIban(input.debtorIban || process.env.BANK_ACCOUNT_IBAN);
  const creditor = validateIban(input.creditorIban);
  if (!debtor.ok) return fail(debtor.code, { transferred: false, submitted: false });
  if (!creditor.ok) return fail(creditor.code, { transferred: false, submitted: false });
  const amount = Number(input.amount);
  if (!Number.isFinite(amount) || amount <= 0) return fail("AMOUNT_REQUIRED");
  const currency = String(input.currency || "EUR").toUpperCase();
  if (currency !== "EUR") return fail("CURRENCY_UNSUPPORTED", { currency });

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<Document xmlns="urn:iso:std:iso:20022:tech:xsd:pain.001.001.03">',
    "<CstmrCdtTrfInitn>",
    `<PmtInf><DbtrAcct>${debtor.iban}</DbtrAcct><CdtrAcct>${creditor.iban}</CdtrAcct>`,
    `<Amt Ccy="${currency}">${amount.toFixed(2)}</Amt></PmtInf>`,
    "</CstmrCdtTrfInitn></Document>",
  ].join("");

  const recorded = paymentStatus.recordDryRunPayment({
    orderId: input.orderId || `sepa-${Date.now()}`,
    provider: PROVIDER,
    amount,
    currency,
    idempotencyKey: input.idempotencyKey,
    state: "PAYMENT_PENDING",
  });

  return envelope({
    ok: true,
    provider: PROVIDER,
    schema: "pain.001.001.03",
    xml,
    submitted: false,
    transferIssued: false,
    collectionIssued: false,
    captured: false,
    paid: false,
    payment: recorded.payment || null,
    code: credentialsPresent() ? "SEPA_DOCUMENT_DRY_RUN" : "EXTERNAL_ACCESS_REQUIRED",
    externalAccessRequired: !credentialsPresent(),
    note: "SEPA document prepared locally. Bank submission stays blocked.",
  });
}

function submitCreditTransfer(input = {}) {
  const prepared = prepareCreditTransfer(input);
  if (!prepared.ok) return prepared;
  if (!credentialsPresent()) {
    return externalAccessRequired({
      provider: PROVIDER,
      submitted: false,
      transferIssued: false,
      missingEnv: missingEnv(CREDENTIAL_ENV),
      payment: prepared.payment,
    });
  }
  return fail("LIVE_HTTP_BLOCKED", {
    provider: PROVIDER,
    submitted: false,
    transferIssued: false,
    payment: prepared.payment,
    note: "SEPA submission HTTP is blocked. Credentials do not move money in this wave.",
  });
}

function collect() {
  return fail("SEPA_COLLECTION_BLOCKED", {
    provider: PROVIDER,
    collectionIssued: false,
    submitted: false,
  });
}

function retrieveBankStatus(input = {}) {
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

module.exports = {
  PROVIDER,
  CREDENTIAL_ENV,
  validateIban,
  credentialsPresent,
  operationalStatus,
  prepareCreditTransfer,
  submitCreditTransfer,
  collect,
  retrieveBankStatus,
};
