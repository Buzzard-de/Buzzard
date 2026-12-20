/**
 * Final-wave Product Engine envelope. Live commercial effects stay blocked.
 */

const SALES_ENABLED = false;
const STOCK_BUY = "BLOCKED";

function envelope(ok, extra = {}) {
  return {
    ok: Boolean(ok),
    live: false,
    dryRun: true,
    salesEnabled: SALES_ENABLED,
    stockBuy: STOCK_BUY,
    realMoneyMovement: false,
    labelPurchased: false,
    purchased: false,
    published: false,
    ...extra,
    live: false,
    dryRun: true,
    salesEnabled: SALES_ENABLED,
    stockBuy: STOCK_BUY,
    published: extra.published === true ? false : extra.published === undefined ? false : extra.published,
  };
}

function ok(data, code = "OK", extra = {}) {
  return envelope(true, { code, data, ...extra });
}

function fail(code, error, extra = {}) {
  return envelope(false, { code, error: error || code, ...extra });
}

function safetyStatus() {
  return ok({
    salesEnabled: false,
    stockBuy: "BLOCKED",
    realMoneyMovement: false,
    liveCatalogWrite: false,
    livePimWrite: false,
    marketplacePublish: false,
    buzzardDbOpened: false,
    isolatedStore: true,
  }, "PRODUCT_ENGINE_SAFE");
}

module.exports = { envelope, ok, fail, safetyStatus, SALES_ENABLED, STOCK_BUY };
