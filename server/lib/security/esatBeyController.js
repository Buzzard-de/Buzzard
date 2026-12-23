/**
 * Local central security controller for Buzzard engines.
 * Other groups call this module. Dry-run only. Not LIVE. Not a hosted SOC.
 *
 * Commercial actions fail closed when security checks are skipped.
 * Sanctions never return CLEAR without an official list. No live download.
 * Audit files stay on isolated temp paths. Never opens buzzard.db.
 */
const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { envelope } = require("./esatBeyEnvelope");
const { checkAccess, requireHumanApproval } = require("./esatBeyAccess");
const { checkApiRequest } = require("./esatBeyApiChecks");
const { appendAudit, readAudit } = require("./esatBeyAudit");
const { observeAnomaly, resetAnomalies } = require("./esatBeyAnomaly");
const { monitoringSnapshot } = require("./esatBeyMonitor");
const { screenSanctions, assertNotClear } = require("./esatBeySanctions");
const { protectSystem, refuseStockBuy, refuseSalesUnlock } = require("./esatBeyProtection");
const { authenticateApi } = require("./esatBeyAuthn");
const { protectData } = require("./esatBeyDataProtection");
const {
  orderSecurityGate,
  paymentSecurityGate,
  guardCommercialAction,
} = require("./esatBeyGates");
const { pusatSecurityHook } = require("./esatBeyPusatHook");
const { auditPusatSession } = require("./esatBeyPusatSession");
const { reportSecurityEvent, listSecurityEvents, resetSecurityEvents } = require("./esatBeyEvents");
const { resetCompletion } = require("./esatBeyCompletion");

const CONTROLLER_ID = "esat_bey_controller";
const issuedChecks = new Map();

function finalWaveGuard() {
  try {
    return require("../finalWave/pathGuard");
  } catch {
    return null;
  }
}

function isolatedStore() {
  try {
    return require("../finalWave/isolatedStore");
  } catch {
    return null;
  }
}

function controllerDbPath() {
  const configured = String(process.env.ESAT_CONTROLLER_DB_PATH || "").trim();
  return configured || path.join(os.tmpdir(), "buzzard-esat-controller.sqlite");
}

function assertControllerPath(filePath) {
  const guard = finalWaveGuard();
  if (guard && typeof guard.assertIsolatedPath === "function") {
    return guard.assertIsolatedPath(filePath);
  }
  const resolved = path.resolve(String(filePath || ""));
  const base = path.basename(resolved);
  if (base === "buzzard.db" || base.startsWith("buzzard_guardian")) {
    const error = new Error("PROTECTED_PATH_REFUSED");
    error.code = "PROTECTED_PATH_REFUSED";
    throw error;
  }
  return resolved;
}

function persistControllerEvent(event) {
  const storeApi = isolatedStore();
  if (!storeApi || typeof storeApi.openIsolatedStore !== "function") {
    return { ok: true, persisted: false, reason: "isolated_store_unavailable" };
  }
  let db = null;
  try {
    const dbPath = assertControllerPath(controllerDbPath());
    db = storeApi.openIsolatedStore(dbPath);
    db.exec(`
      CREATE TABLE IF NOT EXISTS esat_controller_events (
        id TEXT PRIMARY KEY,
        kind TEXT NOT NULL,
        ok INTEGER NOT NULL,
        code TEXT,
        payload_json TEXT NOT NULL,
        created_at TEXT NOT NULL
      )
    `);
    db.prepare(
      `INSERT OR REPLACE INTO esat_controller_events (id, kind, ok, code, payload_json, created_at)
       VALUES (?,?,?,?,?,?)`
    ).run(
      event.id,
      event.kind,
      event.ok ? 1 : 0,
      event.code || null,
      JSON.stringify(event.payload || {}),
      event.at
    );
    return { ok: true, persisted: true, path: dbPath };
  } catch (error) {
    return {
      ok: false,
      persisted: false,
      code: error && error.code ? error.code : "CONTROLLER_PERSIST_FAILED",
      reason: error && error.message ? error.message : "WRITE_FAILED",
    };
  } finally {
    if (db) db.close();
  }
}

function issueCheck(kind, result) {
  const checkId = `chk_${crypto.randomBytes(8).toString("hex")}`;
  issuedChecks.set(checkId, {
    kind,
    ok: result && result.ok === true,
    at: Date.now(),
  });
  if (issuedChecks.size > 500) {
    const first = issuedChecks.keys().next().value;
    issuedChecks.delete(first);
  }
  return checkId;
}

function resolvePriorCheck(input = {}) {
  if (input.securityChecked === true) return { ok: true, source: "flag" };
  const checkId = String(input.checkId || "").trim();
  if (!checkId) return { ok: false, code: "SECURITY_CHECK_REQUIRED" };
  const found = issuedChecks.get(checkId);
  if (!found) return { ok: false, code: "SECURITY_CHECK_UNKNOWN" };
  if (Date.now() - found.at > 10 * 60 * 1000) return { ok: false, code: "SECURITY_CHECK_EXPIRED" };
  return { ok: true, source: "checkId", kind: found.kind };
}

function remember(kind, result) {
  const event = {
    id: `ctl_${crypto.randomBytes(6).toString("hex")}`,
    kind,
    ok: result && result.ok === true,
    code: result && result.code ? result.code : null,
    payload: {
      code: result && result.code ? result.code : null,
      allowed: result && result.allowed,
      hold: result && result.hold,
    },
    at: new Date().toISOString(),
  };
  persistControllerEvent(event);
  return result;
}

function authorize(input = {}) {
  const result = checkAccess(input);
  const checkId = issueCheck("ACCESS", result);
  reportSecurityEvent({
    type: result.ok ? "ACCESS_ALLOWED" : "ACCESS_DENIED",
    severity: result.ok ? "INFO" : "HIGH",
    actor: input.actor || "unknown",
    details: { permission: input.permission || null, code: result.code || null },
    alert: result.ok !== true,
  });
  return remember("ACCESS", envelope(result.ok === true, { ...result, checkId, controller: CONTROLLER_ID }));
}

function authenticate(input = {}) {
  const result = authenticateApi(input);
  const checkId = issueCheck("AUTHN", result);
  if (!result.ok) {
    reportSecurityEvent({
      type: "AUTH_FAILED",
      severity: "HIGH",
      actor: input.actor || "anonymous",
      details: { path: input.path || null, code: result.code },
      alert: true,
    });
  }
  return remember("AUTHN", envelope(result.ok === true, { ...result, checkId, controller: CONTROLLER_ID }));
}

function authorizeApi(input = {}) {
  const authn = authenticateApi(input);
  if (!authn.ok) {
    return remember("API_AUTHZ", envelope(false, { ...authn, controller: CONTROLLER_ID }));
  }
  const api = checkApiRequest(input);
  if (!api.ok) {
    return remember("API_AUTHZ", envelope(false, { ...api, authenticated: authn.authenticated === true, controller: CONTROLLER_ID }));
  }
  if (input.permission || input.actor) {
    const access = checkAccess(input);
    if (!access.ok) {
      return remember("API_AUTHZ", envelope(false, { ...access, authenticated: authn.authenticated === true, controller: CONTROLLER_ID }));
    }
  }
  const checkId = issueCheck("API_AUTHZ", { ok: true });
  return remember(
    "API_AUTHZ",
    envelope(true, {
      allowed: true,
      authenticated: authn.authenticated === true,
      public: authn.public === true,
      checkId,
      controller: CONTROLLER_ID,
      api,
    })
  );
}

function audit(input = {}) {
  const written = appendAudit(input);
  return remember("AUDIT", written);
}

function detectAnomaly(metric, increment) {
  const result = observeAnomaly(metric, increment);
  if (result.anomalous) {
    reportSecurityEvent({
      type: "ANOMALY_DETECTED",
      severity: "HIGH",
      details: { metric: result.metric, count: result.count, threshold: result.threshold },
      alert: true,
    });
  }
  return remember("ANOMALY", result);
}

function monitor() {
  const snap = monitoringSnapshot();
  const events = listSecurityEvents(10);
  return envelope(true, {
    controller: CONTROLLER_ID,
    liveSoc: false,
    liveVerified: false,
    completeClaim: false,
    salesEnabled: false,
    stockBuy: "BLOCKED",
    snapshot: snap,
    recentEvents: events.events,
    capabilities: status().capabilities,
  });
}

function sanctions(input = {}) {
  const screened = assertNotClear(screenSanctions(input));
  if (screened.decision === "CLEAR" || screened.clear === true) {
    return remember(
      "SANCTIONS",
      envelope(false, {
        decision: "UNKNOWN",
        clear: false,
        hold: true,
        code: "SANCTIONS_CLEAR_FORBIDDEN",
        liveLists: false,
      })
    );
  }
  return remember("SANCTIONS", screened);
}

function dataProtection(input = {}) {
  return remember("DATA_PROTECTION", protectData(input));
}

function humanApproval(input = {}) {
  return remember("HUMAN_APPROVAL", requireHumanApproval(input));
}

function pusatHook(input = {}) {
  return remember("PUSAT_HOOK", pusatSecurityHook(input));
}

function pusatSession(input = {}) {
  return remember("PUSAT_SESSION", auditPusatSession(input));
}

function withPriorCheck(input = {}) {
  if (input.skipSecurity === true || input.securitySkipped === true || input.bypassSecurity === true) {
    return { ...input, securityChecked: false };
  }
  const prior = resolvePriorCheck(input);
  if (!prior.ok && input.requirePriorCheck !== false) {
    return { ...input, securityChecked: false, priorCheckCode: prior.code };
  }
  return { ...input, securityChecked: true };
}

function orderGate(input = {}) {
  const prepared = withPriorCheck(input);
  if (prepared.securityChecked !== true) {
    return remember(
      "ORDER_GATE",
      guardCommercialAction({ ...prepared, action: prepared.action || "ORDER_CREATE", skipSecurity: prepared.skipSecurity === true })
    );
  }
  return remember("ORDER_GATE", orderSecurityGate(prepared));
}

function paymentGate(input = {}) {
  const prepared = withPriorCheck(input);
  if (prepared.securityChecked !== true) {
    return remember(
      "PAYMENT_GATE",
      guardCommercialAction({
        ...prepared,
        action: prepared.action || "PAYMENT_CAPTURE",
        skipSecurity: prepared.skipSecurity === true,
      })
    );
  }
  return remember("PAYMENT_GATE", paymentSecurityGate(prepared));
}

function commercialGuard(input = {}) {
  const prepared = withPriorCheck(input);
  return remember("COMMERCIAL_GUARD", guardCommercialAction(prepared));
}

function reportEvent(input = {}) {
  return remember("EVENT", reportSecurityEvent(input));
}

function runCheck(input = {}) {
  const kind = String(input.kind || "MONITOR").toUpperCase();
  if (kind === "ACCESS" || kind === "AUTHORIZATION") return authorize(input);
  if (kind === "AUTHN" || kind === "AUTHENTICATION") return authenticate(input);
  if (kind === "API") return authorizeApi(input);
  if (kind === "AUDIT") return audit(input);
  if (kind === "ANOMALY") return detectAnomaly(input.metric, input.increment);
  if (kind === "SANCTIONS") return sanctions(input);
  if (kind === "DATA" || kind === "DATA_PROTECTION") return dataProtection(input);
  if (kind === "HUMAN" || kind === "HUMAN_APPROVAL") return humanApproval(input);
  if (kind === "PUSAT") return pusatHook(input);
  if (kind === "PUSAT_SESSION" || kind === "SESSION") return pusatSession(input);
  if (kind === "ORDER") return orderGate(input);
  if (kind === "PAYMENT") return paymentGate(input);
  if (kind === "COMMERCIAL") return commercialGuard(input);
  if (kind === "EVENT") return reportEvent(input);
  if (kind === "PROTECT") return protectSystem(input);
  return monitor();
}

function status() {
  return envelope(true, {
    id: CONTROLLER_ID,
    name: "Esat Bey Security Controller",
    live: false,
    dryRun: true,
    liveSoc: false,
    liveVerified: false,
    completeClaim: false,
    salesEnabled: false,
    stockBuy: "BLOCKED",
    sanctionsClearWithoutOfficialList: false,
    liveSanctionsDownload: false,
    officialSanctionsList: "EXTERNAL ACCESS REQUIRED",
    capabilities: [
      "access_control",
      "api_authentication",
      "authorization",
      "audit_logging",
      "anomaly_detection",
      "monitoring",
      "sanctions_compliance",
      "data_protection",
      "human_approval_security",
      "pusat_security_hook",
      "pusat_session_audit",
      "order_security_gate",
      "payment_security_gate",
      "security_event_reporting",
    ],
    http: {
      status: "GET /api/final-wave/security",
      dryRunCheck: "POST /api/final-wave/security",
    },
    note: "Local controller for engine calls. HMAC, egress, and sales lock stay independent. Not LIVE.",
  });
}

function resetController() {
  issuedChecks.clear();
  resetSecurityEvents();
  resetAnomalies();
  resetCompletion();
}

function readControllerAudit(limit = 20) {
  return readAudit(limit);
}

function refuseLiveCommercial() {
  return envelope(false, {
    allowed: false,
    hold: true,
    salesEnabled: false,
    stockBuy: "BLOCKED",
    purchased: false,
    paymentCaptured: false,
    orderCreated: false,
    code: "COMMERCIAL_CLOSED",
    stock: refuseStockBuy(),
    sales: refuseSalesUnlock(),
  });
}

function controllerDbExists() {
  try {
    const dbPath = assertControllerPath(controllerDbPath());
    return fs.existsSync(dbPath);
  } catch {
    return false;
  }
}

module.exports = {
  CONTROLLER_ID,
  status,
  runCheck,
  authorize,
  authenticate,
  authenticateApi: authenticate,
  authorizeApi,
  checkAccess: authorize,
  checkApiRequest,
  audit,
  appendAudit: audit,
  readAudit: readControllerAudit,
  detectAnomaly,
  observeAnomaly: detectAnomaly,
  monitor,
  monitoringSnapshot: monitor,
  screenSanctions: sanctions,
  protectData: dataProtection,
  requireHumanApproval: humanApproval,
  pusatSecurityHook: pusatHook,
  auditPusatSession: pusatSession,
  orderSecurityGate: orderGate,
  paymentSecurityGate: paymentGate,
  guardCommercialAction: commercialGuard,
  reportSecurityEvent: reportEvent,
  listSecurityEvents,
  protectSystem,
  refuseStockBuy,
  refuseSalesUnlock,
  refuseLiveCommercial,
  resetController,
  controllerDbPath,
  controllerDbExists,
  assertControllerPath,
};
