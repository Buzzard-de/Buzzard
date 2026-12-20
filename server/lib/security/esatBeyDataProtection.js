/**
 * Local data-protection helpers for the Esat Bey security controller.
 * Redacts secrets. Refuses buzzard.db and protected paths. Does not release live PII.
 */
const path = require("path");
const { envelope, redactValue, forbiddenName } = require("./esatBeyEnvelope");
const { checkAccess } = require("./esatBeyAccess");

const SENSITIVE_KEY = /password|secret|token|authorization|credential|api[_-]?key|private[_-]?key|iban|cvv|card|ssn|email|phone/i;

function classifyData(value, depth = 0) {
  const findings = [];
  function walk(node, prefix, level) {
    if (level > 6 || node == null) return;
    if (Array.isArray(node)) {
      node.forEach((item, index) => walk(item, `${prefix}[${index}]`, level + 1));
      return;
    }
    if (typeof node !== "object") return;
    for (const [key, nested] of Object.entries(node)) {
      const pathKey = prefix ? `${prefix}.${key}` : key;
      if (SENSITIVE_KEY.test(key)) findings.push(pathKey);
      walk(nested, pathKey, level + 1);
    }
  }
  walk(value && typeof value === "object" ? value : {}, "", depth);
  return {
    sensitive: findings.length > 0,
    fields: findings,
    classification: findings.length ? "RESTRICTED" : "INTERNAL",
  };
}

function destinationBlocked(destination) {
  const raw = String(destination || "").trim();
  if (!raw) return false;
  if (forbiddenName(raw) || path.basename(raw) === "buzzard.db") return true;
  try {
    const resolved = path.resolve(raw);
    if (forbiddenName(resolved)) return true;
    if (resolved === "/var/data" || resolved.startsWith("/var/data/")) return true;
    if (resolved === "/workspace" || resolved.startsWith("/workspace/")) return true;
  } catch {
    return true;
  }
  return false;
}

function protectData({ data = {}, actor, role, permission = "security.read", action = "READ", destination = null } = {}) {
  if (destinationBlocked(destination)) {
    return envelope(false, {
      allowed: false,
      hold: true,
      code: "BLOCKED",
      reason: "FORBIDDEN_PATH",
      dataReleased: false,
      destination: String(destination),
    });
  }

  const classified = classifyData(data);
  const redacted = redactValue(data && typeof data === "object" ? data : { value: data });
  const requested = String(action || "READ").trim().toUpperCase();

  if (requested === "EXPORT" || requested === "RELEASE" || requested === "SHARE") {
    const access = checkAccess({ actor, role, permission: permission || "security.manage" });
    if (!access.ok || classified.sensitive) {
      return envelope(false, {
        allowed: false,
        hold: true,
        code: classified.sensitive ? "DATA_RELEASE_DENIED" : access.code || "PERMISSION_DENIED",
        dataReleased: false,
        classification: classified.classification,
        fields: classified.fields,
        redacted,
        actor: access.actor || actor || null,
      });
    }
  }

  return envelope(true, {
    allowed: true,
    dataReleased: false,
    classification: classified.classification,
    sensitive: classified.sensitive,
    fields: classified.fields,
    redacted,
    action: requested,
    note: "Local redaction only. Sensitive values stay unreleased.",
  });
}

module.exports = {
  classifyData,
  protectData,
  destinationBlocked,
};
