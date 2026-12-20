/**
 * Shared final-wave result envelope. live stays false.
 */

function envelope(ok, extra = {}) {
  return {
    ok: Boolean(ok),
    live: false,
    dryRun: true,
    salesEnabled: false,
    stockBuy: "BLOCKED",
    realMoneyMovement: false,
    labelPurchased: false,
    ...extra,
    live: false,
    dryRun: true,
  };
}

function fail(code, extra = {}) {
  return envelope(false, { code, error: extra.error || code, ...extra });
}

module.exports = { envelope, fail };
