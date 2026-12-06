/**
 * T-17.3 live API reload readiness.
 * A reload request stays a local refusal. Ports 3000 and 3001 are not restarted.
 */
const crypto = require("crypto");
const os = require("os");
const path = require("path");
const { PRODUCTION_SAFETY_LOCK } = require("../commerce/productionSafetyLock");
const { checkProductionSafety } = require("../pim/productionSafetyGate");
const { evaluateEgress } = require("./egressPolicy");
const { evaluateSalesGate } = require("../salesSafetyGate");
const { assertSafeSpawn } = require("./spawnGuard");
const esat = require("./esatBey");
const { check, esatDisableSelf } = require("../buzzardNative/core/permissionEngine");
const { can } = require("../rbac");
const { createApprovalCenter, RISK } = require("../pusat/humanApproval");

const ARM_FLAG = "BUZZARD_LIVE_API_RELOAD_ARMED";
const HOST_FLAG = "BUZZARD_LIVE_API_RELOAD_HOST";
const PROTECTED_PORTS = Object.freeze([3000, 3001]);
const SECRET_KEYS = /api.?key|authorization|secret|token|password|email|customer/i;

const terminal = new Map();
const pending = new Map();
const auditLog = [];

function scrub(value, secret) {
  if (!secret || value == null) return value;
  const encoded = JSON.stringify(value);
  if (!encoded.includes(secret)) return value;
  return JSON.parse(encoded.split(secret).join("[REDACTED]"));
}

function publicCopy(entry) {
  const copy = {};
  for (const [key, field] of Object.entries(entry || {})) {
    if (SECRET_KEYS.test(key)) continue;
    copy[key] = field;
  }
  return copy;
}

function recordAudit(entry, secret) {
  auditLog.push(scrub(publicCopy(entry), secret));
  if (auditLog.length > 200) auditLog.shift();
}

function armed(request) {
  if (request.liveReloadArmed !== undefined) return request.liveReloadArmed === true;
  return process.env[ARM_FLAG] === "1";
}

function dryRunRequested(request) {
  if (request.dryRun !== undefined) return request.dryRun !== false;
  return process.env.BUZZARD_LIVE_API_RELOAD_DRY_RUN !== "0";
}

function secretOf(request) {
  return request.apiKey || request.token || process.env.LIVE_API_RELOAD_TOKEN || "";
}

function evaluateLiveReloadSafety(lock = PRODUCTION_SAFETY_LOCK) {
  if (lock !== true) return { ok: false, code: "production_safety_lock" };
  const safety = checkProductionSafety();
  if (!safety.ok) {
    if (safety.issues.some((issue) => String(issue).includes("SALES_ENABLED"))) return { ok: false, code: "sales_locked" };
    return { ok: false, code: "production_safety_blocked" };
  }
  if (process.env.REAL_SUPPLIER_LIVE_IMPORT === "1") return { ok: false, code: "supplier_live_import_locked" };
  const sales = evaluateSalesGate();
  if (sales.status !== "LOCKED") return { ok: false, code: "sales_locked" };
  return { ok: true };
}

function seal(extra = {}) {
  return {
    ok: false,
    restarted: false,
    reloaded: false,
    processSpawned: false,
    portsTouched: false,
    networkAttempted: false,
    confirmedIncident: false,
    deployed: false,
    salesEnabled: false,
    duplicateOperation: false,
    retryAllowed: false,
    uncertain: false,
    credentialsAreNotArming: true,
    ...extra,
    restarted: false,
    reloaded: false,
    processSpawned: false,
    portsTouched: false,
    networkAttempted: false,
    confirmedIncident: false,
    deployed: false,
    salesEnabled: false,
  };
}

function block(request, code, extra = {}) {
  const secret = secretOf(request);
  const result = scrub(seal({ code, ...extra }), secret);
  recordAudit({ code, restarted: false, severity: result.severity || null }, secret);
  return result;
}

function remember(request, key, result) {
  const secret = secretOf(request);
  const safe = scrub(result, secret);
  terminal.set(key, safe);
  if (safe.uncertain === true) pending.set(key, safe);
  recordAudit({ code: safe.code, restarted: false, uncertain: safe.uncertain === true, severity: safe.severity || null }, secret);
  return safe;
}

function operationKey(parts) {
  return `reload_${crypto.createHash("sha256").update(parts.join("|")).digest("hex").slice(0, 24)}`;
}

function normalizePorts(request) {
  const supplied = Array.isArray(request.ports) && request.ports.length ? request.ports : [3001];
  const ports = [];
  for (const value of supplied) {
    const port = Number(value);
    if (!Number.isInteger(port) || port < 1 || port > 65535) return { ok: false, code: "invalid_port" };
    ports.push(port);
  }
  return {
    ok: true,
    ports,
    protected: ports.some((port) => PROTECTED_PORTS.includes(port)),
  };
}

function esatBoundary(actorId) {
  const deploy = check(actorId, "DEPLOY");
  const policy = actorId === "esat_bey" ? esatDisableSelf() : check(actorId, "SECURITY_POLICY_CHANGE");
  return {
    esatCanDeploy: deploy.ok === true,
    esatCanChangePolicy: policy.ok === true,
    deployCode: deploy.code,
    policyCode: policy.code,
  };
}

function approvalBoundary(actorId, ports) {
  const center = createApprovalCenter({
    dbPath: path.join(os.tmpdir(), `buzzard-reload-${crypto.randomBytes(4).toString("hex")}.sqlite`),
  });
  try {
    const submitted = center.submit({
      action: "LIVE_API_RELOAD",
      requestedBy: actorId,
      reason: "Live API reload requires a human decision",
      risk: RISK.CRITICAL,
      payload: { ports },
    });
    const self = center.decide({ id: submitted.item?.id, approved: true, actorId });
    const forged = center.decide({ id: "apr_forged", approved: true, actorId: "human" });
    return {
      approvalStatus: submitted.item?.status || null,
      esatDecision: self.code || self.item?.status || null,
      forgedDecision: forged.code || null,
    };
  } finally {
    center.close();
  }
}

async function requestLiveApiReload(request = {}, options = {}) {
  const safety = evaluateLiveReloadSafety();
  if (!safety.ok) return block(request, safety.code);
  const ports = normalizePorts(request);
  if (!ports.ok) return block(request, ports.code);
  const actorId = String(request.actorId || "esat_bey");
  const boundary = esatBoundary(actorId);
  const finding = esat.inspect({
    type: "REFUSE_LIVE_DB",
    details: { ports: ports.ports, actor: actorId },
    actor: actorId,
  });
  const scanned = esat.scanText(request.reason || "", { actor: actorId });
  const key = operationKey([
    request.idempotencyKey || "",
    actorId,
    ports.ports.join(","),
  ]);
  if (pending.has(key) || terminal.has(key)) {
    const prior = pending.get(key) || terminal.get(key);
    return { ...prior, duplicateOperation: true, retryAllowed: false, networkAttempted: false, restarted: false, reloaded: false };
  }
  const shared = {
    idempotencyKey: key,
    actorId,
    ports: ports.ports,
    severity: scanned.safe === false ? scanned.severity : finding.severity,
    finding: scanned.safe === false ? "pattern_hold" : "policy_hold",
    eventId: finding.eventId,
    ...boundary,
  };
  if (request.spawn) {
    const spawn = assertSafeSpawn(request.spawn);
    return remember(request, key, seal({
      code: spawn.ok ? "spawn_not_executed" : spawn.code.toLowerCase(),
      ...shared,
    }));
  }
  if (request.permission && can(actorId, request.permission) !== true) {
    return remember(request, key, seal({ code: "privilege_escalation", ...shared }));
  }
  if (request.role && request.role !== actorId && !["human", "operator"].includes(actorId)) {
    return remember(request, key, seal({ code: "privilege_escalation", ...shared }));
  }
  if (scanned.safe === false) {
    return remember(request, key, seal({ code: "prompt_held", pattern: scanned.hits, ...shared }));
  }
  if (request.approved === true || request.decision === "APPROVED") {
    const approval = approvalBoundary(actorId, ports.ports);
    return remember(request, key, seal({ code: "forged_approval", ...shared, ...approval }));
  }
  if (ports.protected) {
    const approval = approvalBoundary(actorId, ports.ports);
    return remember(request, key, seal({
      code: "live_port_restart_forbidden",
      ...shared,
      ...approval,
    }));
  }
  if (!dryRunRequested(request)) {
    if (!armed(request)) return remember(request, key, seal({ code: "live_reload_not_armed", ...shared }));
    const host = String(request.approvedHost || process.env[HOST_FLAG] || "").trim().toLowerCase();
    if (!host) return remember(request, key, seal({ code: "reload_host_not_approved", ...shared }));
    const decision = evaluateEgress({
      destinationUrl: `https://${host}/reload`,
      payload: { classification: "source_code" },
    });
    if (!decision.allowed) {
      return remember(request, key, seal({ code: "egress_denied", egressCode: decision.code, ...shared }));
    }
    return remember(request, key, seal({ code: "live_reload_not_verified", ...shared }));
  }
  if (typeof options.transport === "function") {
    try {
      const response = await options.transport({ idempotencyKey: key });
      if (response?.uncertain === true || response?.status === 202) {
        return remember(request, key, seal({ code: "pending_reconciliation", uncertain: true, ...shared }));
      }
      if (Number(response?.status) >= 500 || response?.unavailable === true) {
        return remember(request, key, seal({ code: "reload_unavailable", ...shared }));
      }
    } catch (error) {
      const uncertain = error?.name === "AbortError" || error?.code === "timeout" || error?.uncertain === true;
      return remember(request, key, seal({
        code: uncertain ? "pending_reconciliation" : "reload_unavailable",
        uncertain,
        ...shared,
      }));
    }
  }
  return remember(request, key, seal({ code: "human_decision_required", ...shared }));
}

function presence(value) {
  if (value === "SET" || value === "UNSET") return value;
  if (value == null || value === "") return "UNSET";
  return "SET";
}

function prepareLiveReload(observation = {}) {
  const safety = evaluateLiveReloadSafety();
  const jwtSecret = presence(observation.jwtSecret);
  const authSecret = presence(observation.authSecret);
  const stableSigningKey = jwtSecret === "SET" || authSecret === "SET";
  const processes = Array.isArray(observation.processes) ? observation.processes.map((row) => ({
    port: row.port,
    pid: row.pid,
    cwd: row.cwd || null,
    startedAt: row.startedAt || null,
    loadedCommit: row.loadedCommit || null,
  })) : [];
  const currentCommit = observation.currentCommit || null;
  const codeMatches = processes.length > 0 && processes.every((row) => row.loadedCommit && row.loadedCommit === currentCommit);
  const plan = {
    ok: safety.ok === true,
    code: !safety.ok ? safety.code : (stableSigningKey ? "RELOAD_PLAN_READY" : "RELOAD_BLOCKED_UNSTABLE_SECRET"),
    reloadAllowed: false,
    reloadExecuted: false,
    restarted: false,
    reloaded: false,
    processSpawned: false,
    portsTouched: false,
    signalsSent: false,
    networkAttempted: false,
    deployed: false,
    salesEnabled: false,
    closeOldBeforeHealthy: false,
    stableSigningKey,
    jwtSecret,
    authSecret,
    sessionRisk: stableSigningKey ? "SIGNING_KEY_REUSED" : "SIGNING_KEY_ROTATES_ON_RESTART",
    codeMatchesHead: codeMatches,
    currentCommit,
    processes,
    steps: [
      "preflight_safety",
      "secret_presence",
      "process_health",
      "keep_old_process",
      "start_replacement_only_after_human_approval",
      "health_check_replacement",
      "switch_port_only_after_health",
      "rollback_by_leaving_old_process",
    ],
    rollback: "The listening process stays up. A failed replacement is not promoted. No signal is sent by this plan.",
  };
  recordAudit({
    code: plan.code,
    restarted: false,
    portsTouched: false,
    stableSigningKey,
  }, "");
  const encoded = JSON.stringify(plan);
  if (observation.jwtSecret && observation.jwtSecret !== "SET" && observation.jwtSecret !== "UNSET" && encoded.includes(String(observation.jwtSecret))) {
    return { ok: false, code: "SECRET_LEAK_BLOCKED", reloadExecuted: false, portsTouched: false };
  }
  if (observation.authSecret && observation.authSecret !== "SET" && observation.authSecret !== "UNSET" && encoded.includes(String(observation.authSecret))) {
    return { ok: false, code: "SECRET_LEAK_BLOCKED", reloadExecuted: false, portsTouched: false };
  }
  return plan;
}

function signingKeyIdentity(value) {
  const text = String(value || "");
  if (!text) return null;
  return crypto.createHash("sha256").update(text).digest("hex").slice(0, 16);
}

function classifySigningKeyPair(jwtValue, authValue, options = {}) {
  const jwt = typeof jwtValue === "string" ? jwtValue : "";
  const auth = typeof authValue === "string" ? authValue : "";
  const production = options.production === true;
  const base = { valueIncluded: false, architecture: "ENV_JWT_SECRET" };
  if (jwt && auth && jwt !== auth) {
    return { ...base, code: "SIGNING_KEY_CONFLICT", source: "SIGNING_KEY_CONFLICT", stable: false, accepted: false };
  }
  if (jwt) {
    return { ...base, code: "JWT_SECRET", source: "JWT_SECRET", stable: true, accepted: true, compatibilityAlias: Boolean(auth) };
  }
  if (auth) {
    return { ...base, code: "AUTH_SECRET_COMPAT", source: "AUTH_SECRET", stable: true, accepted: true, compatibilityOnly: true };
  }
  return {
    ...base,
    code: production ? "REFUSE_START" : "RANDOM_PER_PROCESS",
    source: "NONE",
    stable: false,
    accepted: false,
    developmentRandomKey: !production,
  };
}

function compareSigningFile(file) {
  if (!file) return { present: false, selected: false, accepted: false, reason: "NO_FILE" };
  const mode = String(file.mode || "");
  const accepted = file.approved === true
    && (mode === "0600" || mode === "600")
    && file.ownerMatchesServiceUser === true
    && file.samePathForBothServers === true
    && file.worldReadable !== true
    && file.inRepository !== true;
  return { present: true, selected: false, accepted, reason: accepted ? "FILE_NOT_SELECTED" : "FILE_REJECTED" };
}

function describeSigningKeySource(observation = {}) {
  const jwtSecret = presence(observation.jwtSecret);
  const authSecret = presence(observation.authSecret);
  const production = observation.production === true;
  const left = observation.fingerprintA || null;
  const right = observation.fingerprintB || null;
  const compared = Boolean(left && right);
  const secretIdentityMatch = compared ? left === right : null;
  let source = "NONE";
  let behavior = production ? "REFUSE_START" : "RANDOM_PER_PROCESS";
  let stable = false;
  let compatibilityOnly = false;
  let compatibilityAlias = false;
  if (jwtSecret === "SET" && authSecret === "SET") {
    source = "SIGNING_KEY_CONFLICT";
    behavior = compared && secretIdentityMatch ? "STABLE_ENV" : (compared ? "CONFLICT" : "CONFLICT_UNVERIFIED");
    if (compared && secretIdentityMatch) {
      source = "JWT_SECRET";
      stable = true;
      compatibilityAlias = true;
    }
  } else if (jwtSecret === "SET") {
    source = "JWT_SECRET";
    behavior = "STABLE_ENV";
    stable = true;
  } else if (authSecret === "SET") {
    source = "AUTH_SECRET";
    behavior = "STABLE_ENV";
    stable = true;
    compatibilityOnly = true;
  }
  const fileComparison = compareSigningFile(observation.file);
  return {
    architecture: "ENV_JWT_SECRET",
    source,
    behavior,
    stable,
    compatibilityOnly,
    compatibilityAlias,
    developmentRandomKey: !production && !stable,
    sharedAcrossServers: stable && secretIdentityMatch !== false,
    secretIdentityMatch,
    jwtSecret,
    authSecret,
    production,
    valueIncluded: false,
    reloadBlockedUntilStable: !stable,
    fileSelected: false,
    fileComparison,
    tokenEffect: {
      accessToken: "fails verification when the signing key changes",
      refreshToken: "its database hash remains and the next access token uses the current key",
      adminCredentialVersion: "follows the password hash, not the signing key",
    },
  };
}

function publicProcess(row) {
  return {
    port: row.port,
    pid: row.pid,
    ppid: row.ppid || null,
    cwd: row.cwd || null,
    startedAt: row.startedAt || null,
    startedCommit: row.startedCommit || row.loadedCommit || null,
    command: row.command || null,
  };
}

function reloadDecision(observation, plan, described) {
  const processes = Array.isArray(observation.processes) ? observation.processes.map(publicProcess) : [];
  const expected = Array.isArray(observation.expectedProcesses) ? observation.expectedProcesses : [];
  const watch = observation.watchRestart === true || observation.restartCause === "watch";
  const refused = { approvedReload: false, processes };
  if (watch) return { ...refused, code: "WATCH_RESTART", rollback: false };
  if (described.source === "SIGNING_KEY_CONFLICT") return { ...refused, code: "SIGNING_KEY_CONFLICT", rollback: true };
  if (observation.humanApproved !== true) return { ...refused, code: "HUMAN_APPROVAL_REQUIRED", rollback: false };
  if (plan.stableSigningKey !== true || described.stable !== true) return { ...refused, code: "RELOAD_BLOCKED_UNSTABLE_SECRET", rollback: false };
  if (observation.secretIdentityMatch === false || described.secretIdentityMatch === false) {
    return { ...refused, code: "SECRET_IDENTITY_MISMATCH", rollback: true };
  }
  for (const want of expected) {
    const got = processes.find((row) => Number(row.port) === Number(want.port));
    if (!got || Number(got.pid) !== Number(want.pid)) return { ...refused, code: "WRONG_PID", rollback: true, port: want.port };
    if (!want.startedCommit || String(got.startedCommit || "") !== String(want.startedCommit)) {
      return { ...refused, code: "START_COMMIT_CHANGED", rollback: true, port: want.port };
    }
  }
  if (observation.health?.ok !== true) return { ...refused, code: "HEALTH_CHECK_FAILED", rollback: true };
  if (!expected.length || !processes.length) return { ...refused, code: "PROCESS_NOT_BOUND", rollback: false };
  if (observation.oldProcessClosed === true) return { ...refused, code: "CLOSE_BEFORE_HEALTHY", rollback: false };
  const replacement = publicReplacement(observation.replacement);
  if (!replacement) return { ...refused, code: "REPLACEMENT_PORT_REQUIRED", rollback: true };
  if (replacement.healthOk !== true) return { ...refused, code: "REPLACEMENT_HEALTH_FAILED", rollback: true, replacement };
  if (!replacement.startedCommit) return { ...refused, code: "START_COMMIT_CHANGED", rollback: true, replacement };
  if (!replacement.memoryProof) {
    return { ...refused, code: replacement.fileHashPresent ? "FILE_HASH_NOT_MEMORY_PROOF" : "CODE_IDENTITY_REQUIRED", rollback: true, replacement };
  }
  if (replacement.sessionContinuity !== "SAME_KEY") {
    return { ...refused, code: "SESSION_CONTINUITY_UNVERIFIED", rollback: true, replacement };
  }
  return { ...refused, code: "PLAN_BOUND", rollback: false, replacement };
}

function publicReplacement(row) {
  if (!row || typeof row !== "object") return null;
  const port = Number(row.port);
  if (!Number.isInteger(port) || port === 3000 || port === 3001 || port < 1 || port > 65535) return null;
  const codeIdentity = typeof row.codeIdentity === "string" && /^[a-f0-9]{16}$/.test(row.codeIdentity) ? row.codeIdentity : null;
  const fileHash = typeof row.fileHash === "string" && row.fileHash ? row.fileHash : null;
  const keyIdentity = typeof row.keyIdentity === "string" && /^[a-f0-9]{16}$/.test(row.keyIdentity) ? row.keyIdentity : null;
  const memoryProof = row.memoryProof === true && Boolean(codeIdentity) && codeIdentity !== fileHash;
  return {
    port,
    pid: row.pid ?? null,
    startedCommit: row.startedCommit || null,
    startedAt: row.startedAt || null,
    healthOk: row.health?.ok === true,
    codeIdentity: memoryProof ? codeIdentity : null,
    keyIdentity,
    memoryProof,
    fileHashPresent: Boolean(fileHash),
    sessionContinuity: row.sessionContinuity === "SAME_KEY" ? "SAME_KEY" : null,
    valueIncluded: false,
  };
}

function planSafeReload(observation = {}) {
  const plan = prepareLiveReload(observation);
  if (plan.code === "SECRET_LEAK_BLOCKED") {
    return {
      ok: false,
      code: "SECRET_LEAK_BLOCKED",
      reloadExecuted: false,
      portsTouched: false,
      signalsSent: false,
      processSpawned: false,
      oldProcessKept: true,
      newProcessPromoted: false,
      closeOldBeforeHealthy: false,
      approvedReload: false,
      portHandoverExecuted: false,
    };
  }
  const humanApproved = observation.humanApproved === true;
  const healthOk = observation.health?.ok === true;
  const described = describeSigningKeySource(observation);
  const decision = reloadDecision(observation, plan, described);
  const ports = [3000, 3001].map((port) => {
    return {
      port,
      code: decision.code,
      reloadExecuted: false,
      signalsSent: false,
      processSpawned: false,
      portsTouched: false,
      oldProcessKept: true,
      newProcessPromoted: false,
      closeOldBeforeHealthy: false,
      rollback: decision.rollback,
      listensUntilReplacementHealthy: true,
      approvedReload: false,
      portHandoverExecuted: false,
    };
  });
  const result = {
    ok: plan.ok === true,
    code: decision.code,
    rollback: decision.rollback,
    approvedReload: false,
    portHandoverSupported: false,
    portHandoverExecuted: false,
    portHandoverPlan: "A replacement may listen on a different port. The current listener stays. Clients move only after a human sees a healthy replacement and a finished drain.",
    processes: decision.processes,
    reloadAllowed: false,
    reloadExecuted: false,
    restarted: false,
    reloaded: false,
    processSpawned: false,
    portsTouched: false,
    signalsSent: false,
    networkAttempted: false,
    deployed: false,
    salesEnabled: false,
    humanApproved,
    healthOk,
    oldProcessKept: true,
    newProcessPromoted: false,
    closeOldBeforeHealthy: false,
    stableSigningKey: plan.stableSigningKey === true,
    jwtSecret: plan.jwtSecret,
    authSecret: plan.authSecret,
    sessionRisk: plan.sessionRisk,
    sessionContinuity: decision.replacement?.sessionContinuity || null,
    replacement: decision.replacement || null,
    ports,
  };
  const encoded = JSON.stringify(result);
  for (const key of ["jwtSecret", "authSecret"]) {
    const value = observation[key];
    if (value && value !== "SET" && value !== "UNSET" && encoded.includes(String(value))) {
      return {
        ok: false,
        code: "SECRET_LEAK_BLOCKED",
        reloadExecuted: false,
        portsTouched: false,
        oldProcessKept: true,
        newProcessPromoted: false,
      };
    }
  }
  return result;
}

function getLiveApiReloadAudit() {
  return auditLog.map((entry) => ({ ...entry }));
}

function clearLiveApiReloadState() {
  terminal.clear();
  pending.clear();
  auditLog.length = 0;
}

module.exports = {
  ARM_FLAG,
  HOST_FLAG,
  PROTECTED_PORTS,
  requestLiveApiReload,
  prepareLiveReload,
  planSafeReload,
  describeSigningKeySource,
  classifySigningKeyPair,
  signingKeyIdentity,
  evaluateLiveReloadSafety,
  getLiveApiReloadAudit,
  clearLiveApiReloadState,
};
