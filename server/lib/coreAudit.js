const fs = require("fs");
const path = require("path");

const dataDir = path.join(__dirname, "..", "data");
const auditFile = path.join(dataDir, "audit-log.json");

function ensureDataDir() {
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
}

function readLog() {
  ensureDataDir();
  if (!fs.existsSync(auditFile)) return [];
  try {
    return JSON.parse(fs.readFileSync(auditFile, "utf8") || "[]");
  } catch {
    return [];
  }
}

function writeLog(entries) {
  ensureDataDir();
  fs.writeFileSync(auditFile, JSON.stringify(entries.slice(-5000), null, 2), "utf8");
}

const SECRET_KEYS = new Set([
  "password",
  "apikey",
  "api_key",
  "accesstoken",
  "access_token",
  "refreshtoken",
  "refresh_token",
  "authorization",
  "secret",
  "clientsecret",
  "client_secret",
  "privatekey",
  "private_key",
  "credentials",
  "cookie",
  "sessiontoken",
  "session_token",
]);
const REDACTED = "[REDACTED]";
const DEPTH_LIMIT = "[DEPTH_LIMIT]";
const CIRCULAR = "[CIRCULAR]";
const UNSUPPORTED = "[UNSUPPORTED]";
const MAX_MASK_DEPTH = 8;

function normalizeKey(key) {
  return String(key).trim().toLowerCase();
}

function isSecretKey(key) {
  return SECRET_KEYS.has(normalizeKey(key));
}

function maskExactSecretKeys(value, depth = 0, seen = new WeakSet()) {
  if (value === null || value === undefined) return value ?? null;
  const type = typeof value;
  if (type === "string" || type === "number" || type === "boolean") return value;
  if (type !== "object") return UNSUPPORTED;
  if (seen.has(value)) return CIRCULAR;
  if (depth >= MAX_MASK_DEPTH) return DEPTH_LIMIT;
  if (value instanceof Date) {
    const time = value.getTime();
    return Number.isNaN(time) ? UNSUPPORTED : value.toISOString();
  }

  seen.add(value);
  try {
    if (Array.isArray(value)) {
      return value.map((item) => maskExactSecretKeys(item, depth + 1, seen));
    }
    const output = {};
    for (const key of Object.keys(value)) {
      if (isSecretKey(key)) {
        output[key] = REDACTED;
        continue;
      }
      try {
        output[key] = maskExactSecretKeys(value[key], depth + 1, seen);
      } catch {
        output[key] = UNSUPPORTED;
      }
    }
    return output;
  } finally {
    seen.delete(value);
  }
}

function maskAuditFields({ field, oldValue, newValue, metadata } = {}) {
  const secretField = typeof field === "string" && isSecretKey(field);
  const safe = (candidate) => {
    try {
      return maskExactSecretKeys(candidate);
    } catch {
      return REDACTED;
    }
  };
  return {
    field: field || null,
    oldValue: secretField ? REDACTED : safe(oldValue),
    newValue: secretField ? REDACTED : safe(newValue),
    metadata: metadata == null ? null : safe(metadata),
  };
}

function logAudit({
  userId,
  userEmail,
  action,
  entityType,
  entityId,
  field,
  oldValue,
  newValue,
  result = "success",
  ip,
  userAgent,
  metadata,
}) {
  let masked;
  try {
    masked = maskAuditFields({ field, oldValue, newValue, metadata });
    JSON.stringify(masked.oldValue);
    JSON.stringify(masked.newValue);
    JSON.stringify(masked.metadata);
  } catch {
    masked = {
      field: null,
      oldValue: null,
      newValue: null,
      metadata: { masking: "rejected" },
    };
  }
  const entries = readLog();
  entries.push({
    id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    userId: userId || null,
    userEmail: userEmail || null,
    action,
    entityType,
    entityId: entityId || null,
    field: masked.field,
    oldValue: masked.oldValue,
    newValue: masked.newValue,
    result,
    ip: ip || null,
    userAgent: userAgent || null,
    metadata: masked.metadata,
    timestamp: new Date().toISOString(),
  });
  writeLog(entries);
}

function logAuditFromRequest(req, payload) {
  const ip = req.headers["x-forwarded-for"] || req.socket?.remoteAddress || null;
  const userAgent = req.headers["user-agent"] || null;
  const user = req.adminUser || {};
  logAudit({
    userId: user.userId || user.id,
    userEmail: user.email,
    ip,
    userAgent,
    ...payload,
  });
}

function listAudit(limit = 100, filters = {}) {
  let rows = readLog().slice().reverse();
  if (filters.action) rows = rows.filter((r) => r.action === filters.action);
  if (filters.entityType) rows = rows.filter((r) => r.entityType === filters.entityType);
  return rows.slice(0, limit);
}

module.exports = {
  logAudit,
  logAuditFromRequest,
  listAudit,
  maskAuditFields,
  MAX_MASK_DEPTH,
};
