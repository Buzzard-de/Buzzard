/**
 * Structured marketplace HTTP adapter errors.
 * Public results stay live:false, dryRun:true, published:false.
 */

const ERROR_HTTP_STATUS = Object.freeze({
  MARKETPLACE_NOT_FOUND: 404,
  VALIDATION_FAILED: 400,
  INVALID_MODE: 400,
  MAPPING_NOT_FOUND: 404,
  LISTING_NOT_FOUND: 404,
  CAPABILITY_NOT_SUPPORTED: 409,
  EXTERNAL_ACCESS_REQUIRED: 403,
  REAL_ACCOUNT_BLOCKED: 403,
  SANDBOX_ONLY: 403,
  LISTING_PUBLISH_BLOCKED: 403,
  CREDENTIALS_PURCHASE_BLOCKED: 403,
  NETWORK_FORBIDDEN: 403,
  RATE_LIMITED: 429,
  CONNECTOR_ERROR: 502,
  HTTP_ADAPTER_ERROR: 502,
  PRODUCT_SYNC_FAILED: 502,
  PRICE_SYNC_FAILED: 502,
  STOCK_SYNC_FAILED: 502,
  ORDER_SYNC_FAILED: 502,
  SYNC_FAILED: 502,
  STORE_ERROR: 500,
  UNAUTHORIZED: 401,
});

function httpStatusForCode(code) {
  return ERROR_HTTP_STATUS[code] || 400;
}

function envelope(ok, extra = {}) {
  return {
    ok: Boolean(ok),
    live: false,
    dryRun: true,
    published: false,
    salesEnabled: false,
    stockBuy: "BLOCKED",
    networkCalls: false,
    ...extra,
    live: false,
    dryRun: true,
    published: false,
  };
}

function ok(data, code) {
  return envelope(true, {
    code: code || "SANDBOX_OK",
    data,
  });
}

function fail(code, error, extra = {}) {
  return envelope(false, {
    code,
    error: error || code,
    accessStatus: extra.accessStatus,
    httpStatus: extra.httpStatus || httpStatusForCode(code),
    data: extra.data,
    details: extra.details,
  });
}

function externalAccessRequired(channel, action) {
  return fail(
    "EXTERNAL_ACCESS_REQUIRED",
    "EXTERNAL ACCESS REQUIRED",
    {
      accessStatus: "EXTERNAL ACCESS REQUIRED",
      data: {
        channel: channel || null,
        action: action || "real-account",
        mode: "real-account",
        live: false,
        published: false,
        networkCalls: false,
        credentialsPresent: false,
      },
    }
  );
}

module.exports = {
  ERROR_HTTP_STATUS,
  httpStatusForCode,
  envelope,
  ok,
  fail,
  externalAccessRequired,
};
