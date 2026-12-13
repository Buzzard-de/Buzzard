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

const EXACT_SECRET_KEYS = new Set(["apiKey", "password"]);
const REDACTED = "[REDACTED]";

function maskExactSecretKeys(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return value;
  const masked = {};
  for (const [key, item] of Object.entries(value)) {
    masked[key] = EXACT_SECRET_KEYS.has(key) ? REDACTED : item;
  }
  return masked;
}

function maskAuditFields({ field, oldValue, newValue, metadata }) {
  const secretField = typeof field === "string" && EXACT_SECRET_KEYS.has(field);
  return {
    field: field || null,
    oldValue: secretField ? REDACTED : (oldValue ?? null),
    newValue: secretField ? REDACTED : (newValue ?? null),
    metadata:
      metadata && typeof metadata === "object" && !Array.isArray(metadata)
        ? maskExactSecretKeys(metadata)
        : metadata || null,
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
  const masked = maskAuditFields({ field, oldValue, newValue, metadata });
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

module.exports = { logAudit, logAuditFromRequest, listAudit, maskAuditFields };
