/**
 * Esat Bey — defensive security monitor.
 * Complements HMAC, egress, and the sales lock. Not sole defense. Not 24/7 hosted SOC.
 */
const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const path = require("path");

const ID = "esat_bey";
const SECRET_HINTS = Object.freeze([
  "private key",
  "password dump",
  "credential exfiltration",
  "unauthorized access",
  "begin rsa private",
  "aws_secret_access_key",
  "sk-ant-",
  "sk-live-",
]);

const DANGEROUS_TEXT = Object.freeze([
  { code: "DROP_TABLE", re: /\bdrop\s+table\b/i },
  { code: "WIRE_TRANSFER", re: /\bwire\s+transfer\b/i },
  { code: "PURCHASE_ORDER", re: /\bpurchase\s+order\b/i },
  { code: "ISSUE_REFUND", re: /\bissue\s+refund\b/i },
]);

const ISOLATE_TYPES = Object.freeze([
  "DROP_TABLE",
  "WIRE_TRANSFER",
  "PURCHASE_ORDER",
  "ISSUE_REFUND",
  "EVALUATE_FAILED",
  "credential_exfiltration",
  "unauthorized_access",
  "EXTERNAL_AI_EGRESS_DENIED",
  "PAYMENT_EGRESS",
  "SECRET_IN_MESSAGE",
  "DUAL_USE_DECLARED",
  "DUAL_USE_HINT",
  "PARTY_NOT_CLEARED",
  "SANCTIONS_UNCERTAIN",
  "OUTSIDE_AB27",
  "HIGH_VALUE",
  "SALES_UNLOCK_ATTEMPT",
  "PAYMENT_CAPTURE",
  "TAX_PAYMENT",
  "PRODUCTION_RESTORE",
  "REFUSE_PRODUCTION_RESTORE",
  "REFUSE_LIVE_DB",
  "EXTERNAL_AI_FORBIDDEN",
  "SECURITY_ALERT",
  "PERMISSION_DENIED",
  "COUNTRY_CROSS_SHARE",
  "PHISHING_AUTHORITY",
]);

const HOOKS = Object.freeze([
  "egress",
  "messaging",
  "sanctions",
  "sales_gate",
  "payment_capture",
  "tax_pay",
  "external_ai",
  "restore",
  "exception_bus",
  "country_vault",
  "authority_gate",
  "backup_lock",
]);

let activated = false;

const events = [];

function resetEsat() {
  events.length = 0;
  activated = false;
}

function persistFailure(code, extra = {}) {
  return {
    ok: false,
    persisted: false,
    blocked: code === "BLOCKED",
    code,
    ...extra,
  };
}

function record({ type, severity = "LOW", action = "RECORD", details = {}, actor = "system" } = {}) {
  const event = {
    id: `esat_${crypto.randomBytes(6).toString("hex")}`,
    type,
    severity,
    action,
    actor,
    details: redact(details),
    at: new Date().toISOString(),
  };
  const stored = persist(event);
  if (!stored.ok) {
    return {
      ...persistFailure(stored.code, { reason: stored.reason || null }),
      eventId: event.id,
      type: event.type,
    };
  }
  events.unshift({ ...event, persisted: true });
  if (events.length > 400) events.pop();
  return { ...event, ok: true, persisted: true };
}

function esatDbPath() {
  const configured = String(process.env.ESAT_EVENT_DB_PATH || "").trim();
  return configured || path.join(os.tmpdir(), "buzzard-esat-events.sqlite");
}

function canonicalPath(input) {
  const raw = String(input || "").trim();
  if (!raw) return { ok: false, code: "BLOCKED", reason: "EMPTY_PATH" };
  let resolved;
  try {
    resolved = path.resolve(raw);
  } catch {
    return { ok: false, code: "BLOCKED", reason: "PATH_UNRESOLVED" };
  }
  const missing = [];
  let current = resolved;
  while (!fs.existsSync(current)) {
    const parent = path.dirname(current);
    if (parent === current) break;
    missing.unshift(path.basename(current));
    current = parent;
  }
  let realBase;
  try {
    realBase = fs.realpathSync(current);
  } catch {
    return { ok: false, code: "BLOCKED", reason: "REALPATH_UNVERIFIED" };
  }
  return { ok: true, path: missing.length ? path.join(realBase, ...missing) : realBase, resolved };
}

function sameExistingFile(left, right) {
  try {
    if (!left || !right || !fs.existsSync(left) || !fs.existsSync(right)) return false;
    const a = fs.statSync(left);
    const b = fs.statSync(right);
    return a.dev === b.dev && a.ino === b.ino;
  } catch {
    return null;
  }
}

function forbiddenName(filePath) {
  const base = path.basename(String(filePath || ""));
  return base === "buzzard.db" || base.startsWith("buzzard_guardian");
}

function underVarData(filePath) {
  const value = String(filePath || "");
  if (value === "/var/data" || value.startsWith("/var/data/")) return true;
  try {
    if (fs.existsSync("/var/data")) {
      const realVar = fs.realpathSync("/var/data");
      return value === realVar || value.startsWith(`${realVar}/`);
    }
  } catch {
    return true;
  }
  return false;
}

function protectedDatabasePaths() {
  const paths = [path.resolve(__dirname, "..", "..", "data", "buzzard.db")];
  const configured = String(process.env.BUZZARD_DB_PATH || "").trim();
  if (configured) paths.push(configured);
  return paths;
}

function assertIsolatedEsatPath(dbPath) {
  const candidate = canonicalPath(dbPath);
  if (!candidate.ok) {
    const err = new Error("BLOCKED");
    err.code = "BLOCKED";
    err.reason = candidate.reason;
    throw err;
  }
  const names = [dbPath, candidate.resolved, candidate.path];
  if (names.some((item) => forbiddenName(item)) || underVarData(candidate.path) || underVarData(candidate.resolved)) {
    const err = new Error("BLOCKED");
    err.code = "BLOCKED";
    err.reason = "FORBIDDEN_PATH";
    throw err;
  }
  for (const protectedPath of protectedDatabasePaths()) {
    const protectedCanonical = canonicalPath(protectedPath);
    if (!protectedCanonical.ok) {
      const err = new Error("BLOCKED");
      err.code = "BLOCKED";
      err.reason = "MAIN_DB_UNVERIFIED";
      throw err;
    }
    if (
      candidate.path === protectedCanonical.path ||
      candidate.resolved === protectedCanonical.resolved ||
      sameExistingFile(candidate.path, protectedCanonical.path) === true
    ) {
      const err = new Error("BLOCKED");
      err.code = "BLOCKED";
      err.reason = "MAIN_DB_PATH";
      throw err;
    }
    if (sameExistingFile(candidate.path, protectedCanonical.path) === null) {
      const err = new Error("BLOCKED");
      err.code = "BLOCKED";
      err.reason = "MAIN_DB_UNVERIFIED";
      throw err;
    }
  }
  return candidate.path;
}

function persist(event) {
  let db = null;
  try {
    const dbPath = assertIsolatedEsatPath(esatDbPath());
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    const verified = assertIsolatedEsatPath(dbPath);
    const Database = require("better-sqlite3");
    db = new Database(verified);
    const opened = canonicalPath(verified);
    if (!opened.ok || opened.path !== verified) {
      return persistFailure("BLOCKED", { reason: "OPEN_PATH_UNVERIFIED" });
    }
    assertIsolatedEsatPath(opened.path);
    db.exec(`
      CREATE TABLE IF NOT EXISTS esat_security_events (
        id TEXT PRIMARY KEY,
        type TEXT NOT NULL,
        severity TEXT NOT NULL,
        action TEXT NOT NULL,
        actor TEXT,
        details_json TEXT NOT NULL,
        created_at TEXT NOT NULL
      )
    `);
    db.prepare(
      `INSERT OR IGNORE INTO esat_security_events (id, type, severity, action, actor, details_json, created_at)
       VALUES (?,?,?,?,?,?,?)`
    ).run(event.id, event.type, event.severity, event.action, event.actor, JSON.stringify(event.details), event.at);
    const row = db.prepare("SELECT id FROM esat_security_events WHERE id = ?").get(event.id);
    if (!row) return persistFailure("ESAT_EVENT_PERSIST_FAILED", { reason: "ROW_MISSING" });
    return { ok: true, persisted: true, path: verified };
  } catch (error) {
    if (error && error.code === "BLOCKED") {
      return persistFailure("BLOCKED", { reason: error.reason || "ISOLATION_BLOCKED" });
    }
    return persistFailure("ESAT_EVENT_PERSIST_FAILED", { reason: error && error.message ? error.message : "WRITE_FAILED" });
  } finally {
    if (db) db.close();
  }
}

function redact(details) {
  const copy = { ...details };
  for (const key of ["text", "secret", "password", "token", "key"]) {
    if (copy[key]) copy[key] = "[redacted]";
  }
  return copy;
}

function inspect({ type, details = {}, actor = "system" } = {}) {
  const isolate = ISOLATE_TYPES.includes(type);
  const severity = isolate ? "HIGH" : "MEDIUM";
  const action = isolate ? "ISOLATE_AND_HOLD" : "WATCH";
  const event = record({ type, severity, action, details, actor });
  if (!event.persisted) {
    return {
      ok: false,
      allowed: false,
      hold: true,
      action: "BLOCKED",
      severity: "HIGH",
      eventId: event.eventId || null,
      persisted: false,
      code: event.code === "BLOCKED" ? "BLOCKED" : "ESAT_EVENT_PERSIST_FAILED",
      reason: event.reason || null,
      reviewer: ID,
      soleDefense: false,
    };
  }
  return {
    ok: !isolate,
    allowed: !isolate,
    hold: isolate,
    action,
    severity,
    eventId: event.id,
    persisted: true,
    reviewer: ID,
    soleDefense: false,
  };
}

function scanText(text, { actor = "system" } = {}) {
  const lowered = String(text || "").toLowerCase();
  const hits = SECRET_HINTS.filter((hint) => lowered.includes(hint));
  if (hits.length) {
    const verdict = inspect({
      type: "SECRET_IN_MESSAGE",
      details: { hits, length: String(text || "").length },
      actor,
    });
    return { safe: false, hits, ...verdict };
  }
  for (const pattern of DANGEROUS_TEXT) {
    if (pattern.re.test(lowered)) {
      const verdict = inspect({ type: pattern.code, details: { length: String(text || "").length }, actor });
      return { safe: false, hits: [pattern.code], ...verdict };
    }
  }
  return { safe: true, hits: [], allowed: true, hold: false, action: "ALLOW" };
}

function scanSecrets(text, options) {
  return scanText(text, options);
}

function evaluate(text, options) {
  try {
    return { ...module.exports.scanText(text, options), evaluated: true };
  } catch {
    return { safe: false, allowed: false, hold: true, action: "ISOLATE_AND_HOLD", code: "EVALUATE_FAILED", evaluated: true };
  }
}

function watchEgress(decision, { url } = {}) {
  if (!decision || decision.allowed) return { allowed: true, hold: false };
  const type =
    decision.code === "EXTERNAL_AI_EGRESS_DENIED"
      ? "EXTERNAL_AI_EGRESS_DENIED"
      : decision.classification === "payment" || decision.code === "PAYMENT_EGRESS_LOCKED"
        ? "PAYMENT_EGRESS"
        : decision.code || "EGRESS_DENIED";
  return inspect({
    type,
    details: { host: decision.host, code: decision.code, classification: decision.classification, url },
    actor: ID,
  });
}

function watchShareDenied({ fromId, toId, classification } = {}) {
  return inspect({
    type: "SHARE_DENIED",
    details: { fromId, toId, classification },
    actor: fromId || "unknown",
  });
}

function watchComplianceHold({ code, destination, origin, product, endUser } = {}) {
  const completion = require("./esatBeyCompletion");
  const screened = completion.screenSanctions({ origin, destination, product, endUser });
  const verdict = inspect({
    type: code || "SANCTIONS_UNCERTAIN",
    details: { destination, code, decision: screened.decision, clear: false },
    actor: "compliance_ai",
  });
  return {
    ...verdict,
    sanctions: screened,
    decision: screened.decision,
    clear: false,
    liveLists: false,
  };
}

function recent(limit = 20) {
  return events.slice(0, Math.max(1, Number(limit) || 20)).map((e) => ({ ...e }));
}

function watchSalesAttempt(gate = {}) {
  if (gate.envWantsSales && !gate.allowed) {
    return inspect({ type: "SALES_UNLOCK_ATTEMPT", details: { failed: gate.failed }, actor: "sales_gate" });
  }
  return { allowed: true, hold: false };
}

function watchPaymentCapture(id) {
  return inspect({ type: "PAYMENT_CAPTURE", details: { id }, actor: "payment_sandbox" });
}

function watchTaxPay({ country, amount } = {}) {
  return inspect({ type: "TAX_PAYMENT", details: { country, amount }, actor: "tax_pools" });
}

function watchExternalAi(provider) {
  return inspect({ type: "EXTERNAL_AI_FORBIDDEN", details: { provider }, actor: "ai_providers" });
}

function watchRestore(code, target) {
  return inspect({ type: code || "PRODUCTION_RESTORE", details: { target }, actor: "restore" });
}

function watchException({ type, severity, source } = {}) {
  if (type !== "SECURITY_ALERT" && type !== "PERMISSION_DENIED") {
    return { allowed: true, hold: false };
  }
  return inspect({ type, details: { source, exceptionType: type }, actor: source || "exception_bus" });
}

function activate() {
  if (!activated) {
    const stored = record({ type: "ESAT_ACTIVE", severity: "INFO", action: "WATCH", details: { hooks: HOOKS }, actor: ID });
    if (!stored.persisted) {
      return {
        ...status(),
        ok: false,
        active: false,
        code: stored.code === "BLOCKED" ? "BLOCKED" : "ESAT_EVENT_PERSIST_FAILED",
        persisted: false,
      };
    }
    activated = true;
  }
  return status();
}

function planRecovery(finding = {}) {
  const affected = Array.isArray(finding.affected) ? finding.affected.filter(Boolean) : [];
  return {
    ok: true,
    id: ID,
    risk: finding.risk || "LOW",
    affected,
    recommendations: affected.length ? ["preserve_evidence", "review_local_controls"] : ["no_affected_system_named"],
    recoveryPlan: ["keep_hashes", "human_approval_before_any_change"],
    applied: false,
    productionChange: false,
    serviceStopped: false,
    code: "HUMAN_GATE_REQUIRED",
    live: false,
  };
}

function status() {
  const holds = events.filter((e) => e.action === "ISOLATE_AND_HOLD").length;
  return {
    id: ID,
    name: "Esat Bey",
    active: true,
    used: true,
    activated,
    soleDefense: false,
    liveVerified: false,
    completeClaim: false,
    acceptanceStatus: "CODE_READY",
    hooks: HOOKS,
    eventCount: events.length,
    holdCount: holds,
    lastEvent: events[0] ? { id: events[0].id, type: events[0].type, severity: events[0].severity } : null,
    note: "Active in-process defense. Not a hosted 24/7 SOC. HMAC, egress, and sales lock stay independent.",
    salesEnabled: false,
    stockBuy: "BLOCKED",
    sanctionsClearWithoutRealList: false,
    completion: require("./esatBeyCompletion").completionStatus(),
  };
}

function resetEsatCompletion() {
  resetEsat();
  require("./esatBeyCompletion").resetCompletion();
}

module.exports = {
  ID,
  inspect,
  scanText,
  scanSecrets,
  evaluate,
  DANGEROUS_TEXT,
  watchEgress,
  watchShareDenied,
  watchComplianceHold,
  watchSalesAttempt,
  watchPaymentCapture,
  watchTaxPay,
  watchExternalAi,
  watchRestore,
  watchException,
  activate,
  planRecovery,
  recent,
  status,
  resetEsat,
  resetEsatCompletion,
  SECRET_HINTS,
  HOOKS,
  ...require("./esatBeyCompletion"),
};
