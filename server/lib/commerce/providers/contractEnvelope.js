/**
 * Shared dry-run envelope for G10 payment and logistics.
 * live is always false. Missing credentials are EXTERNAL_ACCESS_REQUIRED.
 */

const EXTERNAL_ACCESS_REQUIRED = "EXTERNAL_ACCESS_REQUIRED";

function moneyFlags() {
  return {
    live: false,
    dryRun: true,
    realMoneyMovement: false,
    labelPurchased: false,
    networkCalled: false,
  };
}

function envelope(extra = {}) {
  return {
    ok: extra.ok === true,
    ...moneyFlags(),
    ...extra,
    live: false,
    dryRun: true,
    realMoneyMovement: false,
    networkCalled: false,
  };
}

function fail(code, extra = {}) {
  return envelope({
    ok: false,
    code,
    error: extra.error || code,
    ...extra,
  });
}

function externalAccessRequired(extra = {}) {
  return fail(EXTERNAL_ACCESS_REQUIRED, {
    externalAccessRequired: true,
    executed: false,
    captured: false,
    paid: false,
    ...extra,
  });
}

function envPresent(names) {
  return names.every((name) => Boolean(String(process.env[name] || "").trim()));
}

function missingEnv(names) {
  return names.filter((name) => !String(process.env[name] || "").trim());
}

module.exports = {
  EXTERNAL_ACCESS_REQUIRED,
  moneyFlags,
  envelope,
  fail,
  externalAccessRequired,
  envPresent,
  missingEnv,
};
