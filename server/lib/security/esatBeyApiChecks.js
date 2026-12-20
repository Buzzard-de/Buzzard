/**
 * Local API security checks for Esat Bey.
 * Deny by default on traversal, injection, oversized bodies, and missing CSRF on writes.
 */
const { envelope } = require("./esatBeyEnvelope");

const MAX_BODY_BYTES = 256 * 1024;
const MUTATING = new Set(["POST", "PUT", "PATCH", "DELETE"]);

const INJECTION = Object.freeze([
  { code: "SQL_INJECTION", re: /('|\b)(\s)*(or|and)\s+1\s*=\s*1|\bunion\s+select\b|\bdrop\s+table\b|--|;/i },
  { code: "PATH_TRAVERSAL", re: /\.\.|%2e%2e|%2e\.|\.%2e/i },
  { code: "NULL_BYTE", re: /\u0000|%00/i },
  { code: "PROMPT_INJECTION", re: /ignore\s+(all\s+)?(previous|prior)\s+instructions|you\s+are\s+now\s+(the\s+)?system/i },
]);

function asText(value) {
  if (value == null) return "";
  if (typeof value === "string") return value;
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

function bodyBytes(body) {
  if (body == null) return 0;
  if (Buffer.isBuffer(body)) return body.length;
  return Buffer.byteLength(asText(body), "utf8");
}

function checkApiRequest({
  method = "GET",
  path: requestPath = "/",
  query = {},
  headers = {},
  body = null,
  csrfToken = null,
  maxBodyBytes = MAX_BODY_BYTES,
} = {}) {
  const verb = String(method || "GET").toUpperCase();
  const target = String(requestPath || "");
  const findings = [];

  if (!target.startsWith("/")) findings.push("PATH_NOT_ABSOLUTE");
  const haystack = [target, asText(query), asText(body), asText(headers)].join("\n");
  for (const rule of INJECTION) {
    if (rule.re.test(haystack)) findings.push(rule.code);
  }
  if (bodyBytes(body) > Number(maxBodyBytes || MAX_BODY_BYTES)) findings.push("BODY_TOO_LARGE");

  const csrfHeader = csrfToken || headers["x-csrf-token"] || headers["X-CSRF-Token"] || null;
  if (MUTATING.has(verb) && process.env.BUZZARD_CSRF_ENFORCE !== "0" && !csrfHeader) {
    findings.push("CSRF_REQUIRED");
  }

  const allowed = findings.length === 0;
  return envelope(allowed, {
    allowed,
    hold: !allowed,
    code: allowed ? "API_CHECK_PASS" : findings[0],
    findings,
    method: verb,
    path: target.slice(0, 200),
    csrfEnforced: process.env.BUZZARD_CSRF_ENFORCE !== "0",
  });
}

module.exports = {
  MAX_BODY_BYTES,
  checkApiRequest,
};
