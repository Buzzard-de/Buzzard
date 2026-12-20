/**
 * Local API authentication checks for the Esat Bey security controller.
 * Dry-run only. Does not open identity stores or buzzard.db.
 * Missing credentials fail closed. No live session verification.
 */
const crypto = require("crypto");
const { envelope } = require("./esatBeyEnvelope");
const { observeAnomaly } = require("./esatBeyAnomaly");

const PUBLIC_GET_PATHS = Object.freeze([
  "/api/final-wave/security",
  "/api/final-wave/security/status",
  "/api/health",
  "/api/status",
]);

function extractPresentedSecret({ token, apiKey, headers = {} } = {}) {
  if (token) return String(token);
  if (apiKey) return String(apiKey);
  const auth = headers.authorization || headers.Authorization || "";
  const bearer = String(auth).match(/^Bearer\s+(.+)$/i);
  if (bearer) return bearer[1].trim();
  const headerKey = headers["x-api-key"] || headers["X-Api-Key"] || headers["x-api-token"];
  return headerKey ? String(headerKey) : "";
}

function timingSafeEqualText(left, right) {
  const a = Buffer.from(String(left || ""), "utf8");
  const b = Buffer.from(String(right || ""), "utf8");
  if (a.length !== b.length) {
    crypto.timingSafeEqual(a, a);
    return false;
  }
  return crypto.timingSafeEqual(a, b);
}

function isPublicRead(method, requestPath) {
  const verb = String(method || "GET").toUpperCase();
  const target = String(requestPath || "");
  return verb === "GET" && PUBLIC_GET_PATHS.includes(target);
}

function authenticateApi(input = {}) {
  const method = String(input.method || "GET").toUpperCase();
  const requestPath = String(input.path || "/");
  if (isPublicRead(method, requestPath) && input.requireAuth !== true) {
    return envelope(true, {
      authenticated: false,
      public: true,
      code: "PUBLIC_STATUS_READ",
      method,
      path: requestPath,
      liveAuth: false,
    });
  }

  const presented = extractPresentedSecret(input);
  if (!presented) {
    observeAnomaly("failedAuthPerMinute");
    return envelope(false, {
      authenticated: false,
      allowed: false,
      hold: true,
      code: "AUTH_REQUIRED",
      method,
      path: requestPath,
      liveAuth: false,
    });
  }

  const expected = String(process.env.ESAT_LOCAL_API_TOKEN || "").trim();
  if (!expected) {
    observeAnomaly("failedAuthPerMinute");
    return envelope(false, {
      authenticated: false,
      allowed: false,
      hold: true,
      code: "EXTERNAL ACCESS REQUIRED",
      reason: "local_api_token_not_configured",
      method,
      path: requestPath,
      liveAuth: false,
      note: "No production identity store is opened. Configure ESAT_LOCAL_API_TOKEN for local dry-run checks.",
    });
  }

  if (!timingSafeEqualText(presented, expected)) {
    observeAnomaly("failedAuthPerMinute");
    return envelope(false, {
      authenticated: false,
      allowed: false,
      hold: true,
      code: "AUTH_INVALID",
      method,
      path: requestPath,
      liveAuth: false,
    });
  }

  return envelope(true, {
    authenticated: true,
    allowed: true,
    public: false,
    code: "AUTH_LOCAL_DRY_RUN",
    method,
    path: requestPath,
    liveAuth: false,
    note: "Local token match only. Not a live identity provider.",
  });
}

module.exports = {
  PUBLIC_GET_PATHS,
  authenticateApi,
  extractPresentedSecret,
};
