/**
 * CSRF is on unless BUZZARD_CSRF_ENFORCE=0.
 * A non-empty Bearer token is the admin and customer API credential and is exempt
 * when no session cookie is present. A session or CSRF cookie on a write requires
 * a matching X-Buzzard-CSRF-Token. Login posts and signature webhooks stay exempt.
 */
const crypto = require("crypto");
const { logSecurityEvent } = require("./securityLog");
const { getClientIp } = require("./security");

const STATE_CHANGING = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const LOGIN_PATHS = new Set([
  "/api/admin/login",
  "/api/admin/login/2fa",
  "/api/account/login",
  "/api/auth/login",
]);
const CREDENTIAL_COOKIES = [
  "buzzard_csrf",
  "buzzard_session",
  "buzzard_admin_session",
  "buzzard_customer",
  "admin_session",
];

function csrfEnforced() {
  return process.env.BUZZARD_CSRF_ENFORCE !== "0";
}

function bearerToken(req) {
  const auth = req.headers.authorization || "";
  if (!auth.startsWith("Bearer ")) return "";
  return auth.slice(7).trim();
}

function usesBearerAuth(req) {
  return bearerToken(req).length > 0;
}

function requestPath(req) {
  return (req.url || "").split("?")[0];
}

function hasCredentialCookie(req) {
  const cookie = req.headers.cookie || "";
  return CREDENTIAL_COOKIES.some((name) => new RegExp(`(?:^|;\\s*)${name}=`).test(cookie));
}

function getCsrfCookie(req) {
  const cookie = req.headers.cookie || "";
  const match = cookie.match(/(?:^|;\s*)buzzard_csrf=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

function tokensMatch(headerToken, cookieToken) {
  if (!headerToken || !cookieToken) return false;
  const header = Buffer.from(String(headerToken));
  const cookie = Buffer.from(String(cookieToken));
  if (header.length !== cookie.length) return false;
  return crypto.timingSafeEqual(header, cookie);
}

function rejectCsrf(req, res, path) {
  logSecurityEvent({
    type: "csrf_failure",
    success: false,
    ip: getClientIp(req),
    path,
    detail: { reason: "token_mismatch_or_missing" },
  });
  res.status(403).json({ success: false, errorKey: "security.csrfInvalid" });
  return false;
}

function validateCsrfForRequest(req, res) {
  if (!STATE_CHANGING.has((req.method || "GET").toUpperCase())) return true;
  if (!csrfEnforced()) return true;

  const path = requestPath(req);
  if (LOGIN_PATHS.has(path)) return true;
  if (path.startsWith("/api/commerce/webhooks/")) return true;

  const credentialCookie = hasCredentialCookie(req);
  if (usesBearerAuth(req) && !credentialCookie) return true;
  if (!credentialCookie) return true;

  const headerToken = req.headers["x-buzzard-csrf-token"];
  const cookieToken = getCsrfCookie(req);
  if (!tokensMatch(headerToken, cookieToken)) return rejectCsrf(req, res, path);
  return true;
}

function generateCsrfToken() {
  return crypto.randomBytes(32).toString("hex");
}

module.exports = {
  validateCsrfForRequest,
  generateCsrfToken,
  usesBearerAuth,
  csrfEnforced,
};
