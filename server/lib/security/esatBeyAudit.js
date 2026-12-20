/**
 * Append-only local audit log for Esat Bey.
 * Temp/isolated files only. Never writes buzzard.db.
 */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { envelope, isolatedTempPath, redactValue } = require("./esatBeyEnvelope");

const memory = [];

function auditLogPath() {
  return isolatedTempPath(process.env.ESAT_AUDIT_LOG_PATH, "buzzard-esat-audit.jsonl");
}

function appendAudit({ type, actor = "esat_bey", severity = "INFO", details = {} } = {}) {
  const isolated = auditLogPath();
  if (!isolated.ok) {
    return envelope(false, {
      persisted: false,
      code: isolated.code,
      reason: isolated.reason,
      hold: true,
    });
  }
  const entry = {
    id: `aud_${crypto.randomBytes(6).toString("hex")}`,
    type: String(type || "AUDIT"),
    actor: String(actor || "esat_bey"),
    severity: String(severity || "INFO"),
    details: redactValue(details && typeof details === "object" ? details : { value: details }),
    at: new Date().toISOString(),
    live: false,
  };
  try {
    fs.mkdirSync(path.dirname(isolated.path), { recursive: true });
    fs.appendFileSync(isolated.path, `${JSON.stringify(entry)}\n`, "utf8");
  } catch (error) {
    return envelope(false, {
      persisted: false,
      code: "AUDIT_WRITE_FAILED",
      reason: error && error.message ? error.message : "WRITE_FAILED",
      hold: true,
    });
  }
  memory.unshift(entry);
  if (memory.length > 400) memory.pop();
  return envelope(true, { persisted: true, entry, path: isolated.path });
}

function readAudit(limit = 20) {
  const isolated = auditLogPath();
  if (!isolated.ok) {
    return envelope(false, { code: isolated.code, reason: isolated.reason, entries: [] });
  }
  if (!fs.existsSync(isolated.path)) {
    return envelope(true, { entries: memory.slice(0, Math.max(1, Number(limit) || 20)) });
  }
  try {
    const lines = fs
      .readFileSync(isolated.path, "utf8")
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => JSON.parse(line));
    return envelope(true, { entries: lines.slice(-Math.max(1, Number(limit) || 20)).reverse() });
  } catch (error) {
    return envelope(false, {
      code: "AUDIT_READ_FAILED",
      reason: error && error.message ? error.message : "READ_FAILED",
      entries: [],
    });
  }
}

function resetAuditMemory() {
  memory.length = 0;
}

module.exports = {
  appendAudit,
  readAudit,
  resetAuditMemory,
  auditLogPath,
};
