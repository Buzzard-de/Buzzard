/**
 * Durable Pusat task queue on an isolated SQLite file.
 * Never uses Guardian SQLite. Recovery is proven by reopen, not by claiming hosted workers.
 */
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { createRequire } = require("module");
const { resolveIdentity } = require("../buzzardNative/core/councilAliasMap");
const { check } = require("../buzzardNative/core/permissionEngine");

function loadSqlite() {
  const root = path.join(__dirname, "..", "..", "..");
  try {
    return createRequire(path.join(root, "server", "package.json"))("better-sqlite3");
  } catch {
    return require("better-sqlite3");
  }
}

function assertNotGuardian(dbPath) {
  const base = path.basename(String(dbPath || ""));
  if (base.startsWith("buzzard_guardian")) {
    throw new Error("GUARDIAN_SQLITE_FORBIDDEN");
  }
  if (base === "buzzard.db") {
    throw new Error("PRODUCTION_DB_LOCKED");
  }
}

function stableValue(value) {
  if (Array.isArray(value)) return value.map(stableValue);
  if (value && typeof value === "object") {
    return Object.keys(value)
      .sort()
      .reduce((acc, key) => {
        acc[key] = stableValue(value[key]);
        return acc;
      }, {});
  }
  return value;
}

function fingerprintOf(spec) {
  if (spec && spec.idempotencyFingerprint) return String(spec.idempotencyFingerprint);
  return crypto
    .createHash("sha256")
    .update(
      JSON.stringify(
        stableValue({
          title: spec?.title || null,
          ownerId: spec?.ownerId || "pusat",
          assigneeId: spec?.assigneeId || null,
          kind: spec?.kind || "THINK",
          input: spec?.input || {},
          priority: spec?.priority || "P2",
          dependsOn: spec?.dependsOn || [],
          needsApproval: Boolean(spec?.needsApproval),
        })
      )
    )
    .digest("hex");
}

function openDb(dbPath) {
  assertNotGuardian(dbPath);
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const Database = loadSqlite();
  const db = new Database(dbPath);
  db.exec(`
    CREATE TABLE IF NOT EXISTS orch_tasks (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      owner_id TEXT NOT NULL,
      assignee_id TEXT NOT NULL,
      requested_assignee TEXT,
      priority TEXT NOT NULL,
      depends_json TEXT NOT NULL,
      state TEXT NOT NULL,
      attempts INTEGER NOT NULL,
      max_attempts INTEGER NOT NULL,
      timeout_ms INTEGER NOT NULL,
      idempotency_key TEXT UNIQUE,
      needs_approval INTEGER NOT NULL,
      tests_passed INTEGER NOT NULL,
      acceptance_passed INTEGER NOT NULL,
      lease_owner TEXT,
      updated_at TEXT NOT NULL,
      payload_json TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS orch_audit (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      task_id TEXT NOT NULL,
      event TEXT NOT NULL,
      at TEXT NOT NULL,
      detail TEXT
    );
    CREATE TABLE IF NOT EXISTS orch_dead (
      task_id TEXT PRIMARY KEY,
      reason TEXT NOT NULL,
      at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS orch_approvals (
      id TEXT PRIMARY KEY,
      task_id TEXT NOT NULL,
      action TEXT NOT NULL,
      requested_by TEXT NOT NULL,
      decided_by TEXT,
      status TEXT NOT NULL,
      risk TEXT NOT NULL,
      reason TEXT,
      expires_at TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      decided_at TEXT
    );
    CREATE TABLE IF NOT EXISTS orch_workers (
      worker_id TEXT PRIMARY KEY,
      identity TEXT NOT NULL,
      registered_at TEXT NOT NULL,
      last_heartbeat TEXT NOT NULL,
      status TEXT NOT NULL,
      heartbeat_count INTEGER NOT NULL,
      owned_task TEXT
    );
    CREATE TABLE IF NOT EXISTS orch_recovery_lock (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      holder TEXT NOT NULL,
      locked_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS orch_recovery_log (
      task_id TEXT NOT NULL,
      attempts INTEGER NOT NULL,
      action TEXT NOT NULL,
      at TEXT NOT NULL,
      PRIMARY KEY (task_id, attempts)
    );
  `);
  db.pragma("busy_timeout = 8000");
  return db;
}

function createDurableTaskQueue({ dbPath }) {
  if (!dbPath) throw new Error("DB_PATH_REQUIRED");
  const db = openDb(dbPath);

  function audit(taskId, event, detail) {
    db.prepare(`INSERT INTO orch_audit (task_id, event, at, detail) VALUES (?,?,?,?)`).run(
      taskId,
      event,
      new Date().toISOString(),
      detail ? JSON.stringify(detail) : null
    );
  }

  function rowToTask(row) {
    if (!row) return null;
    return {
      id: row.id,
      title: row.title,
      ownerId: row.owner_id,
      assigneeId: row.assignee_id,
      requestedAssignee: row.requested_assignee,
      priority: row.priority,
      dependsOn: JSON.parse(row.depends_json),
      state: row.state,
      attempts: row.attempts,
      maxAttempts: row.max_attempts,
      timeoutMs: row.timeout_ms,
      idempotencyKey: row.idempotency_key,
      needsApproval: Boolean(row.needs_approval),
      testsPassed: Boolean(row.tests_passed),
      acceptancePassed: Boolean(row.acceptance_passed),
      leaseOwner: row.lease_owner,
      identitiesMerged: false,
      live: false,
      payload: JSON.parse(row.payload_json || "{}"),
    };
  }

  function enqueue({
    title,
    ownerId = "pusat",
    assigneeId = "sinan_bey",
    priority = "P2",
    dependsOn = [],
    idempotencyKey = null,
    timeoutMs = 30_000,
    maxAttempts = 3,
    needsApproval = false,
    kind = "THINK",
    input = {},
    idempotencyFingerprint = null,
  } = {}) {
    if (!check(ownerId, "ASSIGN_TASK").ok && ownerId !== "pusat") {
      return { ok: false, code: "PERMISSION_DENIED" };
    }
    const fingerprint = idempotencyKey ? fingerprintOf({ title, ownerId, assigneeId, priority, dependsOn, needsApproval, kind, input, idempotencyFingerprint }) : null;
    if (idempotencyKey) {
      const existing = db.prepare(`SELECT * FROM orch_tasks WHERE idempotency_key = ?`).get(idempotencyKey);
      if (existing) {
        const task = rowToTask(existing);
        const previous = task.payload?.idempotencyFingerprint || null;
        if (previous && fingerprint && previous !== fingerprint) {
          return { ok: false, code: "IDEMPOTENCY_CONFLICT", duplicate: true, task };
        }
        if (task.state === "QUEUED" || task.state === "RUNNING") {
          return { ok: false, code: "IN_PROGRESS", duplicate: true, task };
        }
        return { ok: true, duplicate: true, task };
      }
    }
    const resolved = resolveIdentity(assigneeId);
    const nativeId = resolved.ok ? resolved.nativeId : assigneeId;
    const id = `dorch_${crypto.randomBytes(4).toString("hex")}`;
    const state = needsApproval ? "BLOCKED_APPROVAL" : "QUEUED";
    db.prepare(
      `INSERT INTO orch_tasks (id,title,owner_id,assignee_id,requested_assignee,priority,depends_json,state,attempts,max_attempts,timeout_ms,idempotency_key,needs_approval,tests_passed,acceptance_passed,lease_owner,updated_at,payload_json)
       VALUES (?,?,?,?,?,?,?,?,0,?,?,?,?,0,0,NULL,?,?)`
    ).run(
      id,
      String(title || "untitled"),
      ownerId,
      nativeId,
      assigneeId,
      priority,
      JSON.stringify(dependsOn),
      state,
      maxAttempts,
      timeoutMs,
      idempotencyKey,
      needsApproval ? 1 : 0,
      new Date().toISOString(),
      JSON.stringify({ kind, input, idempotencyFingerprint: fingerprint })
    );
    audit(id, "ENQUEUE", { ownerId });
    return { ok: true, task: get(id) };
  }

  function get(id) {
    return rowToTask(db.prepare(`SELECT * FROM orch_tasks WHERE id = ?`).get(id));
  }

  function depsReady(dependsOn) {
    return (dependsOn || []).every((depId) => {
      const t = get(depId);
      return Boolean(t && t.state === "COMPLETED");
    });
  }

  function lease({ workerId = "worker-1" } = {}) {
    const leasedId = db.transaction(() => {
      const rows = db
        .prepare(
          `SELECT id, depends_json FROM orch_tasks WHERE state = 'QUEUED'
           ORDER BY CASE priority WHEN 'P0' THEN 0 WHEN 'P1' THEN 1 WHEN 'P2' THEN 2 ELSE 3 END, updated_at ASC`
        )
        .all();
      for (const row of rows) {
        const deps = JSON.parse(row.depends_json || "[]");
        if (!depsReady(deps)) continue;
        const info = db
          .prepare(
            `UPDATE orch_tasks SET state = 'RUNNING', attempts = attempts + 1, lease_owner = ?, updated_at = ?
             WHERE id = ? AND state = 'QUEUED'`
          )
          .run(workerId, new Date().toISOString(), row.id);
        if (info.changes === 1) return row.id;
      }
      return null;
    })();
    if (!leasedId) return { ok: false, code: "EMPTY" };
    db.prepare(`UPDATE orch_workers SET owned_task = ? WHERE worker_id = ?`).run(leasedId, workerId);
    audit(leasedId, "LEASE", { workerId });
    return { ok: true, task: get(leasedId) };
  }

  const HEARTBEAT_TTL_MS = 15_000;

  function registerWorker({ workerId = "worker-1", identity = workerId } = {}) {
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO orch_workers (worker_id, identity, registered_at, last_heartbeat, status, heartbeat_count, owned_task)
       VALUES (?,?,?,?, 'ONLINE', 1, NULL)
       ON CONFLICT(worker_id) DO UPDATE SET identity = excluded.identity, status = 'ONLINE', last_heartbeat = excluded.last_heartbeat`
    ).run(workerId, identity, now, now);
    audit(workerId, "WORKER_REGISTER", { identity });
    return { ok: true, worker: getWorker(workerId) };
  }

  function getWorker(workerId) {
    return db.prepare(`SELECT * FROM orch_workers WHERE worker_id = ?`).get(workerId) || null;
  }

  function heartbeat({ workerId, now = Date.now() } = {}) {
    const worker = getWorker(workerId);
    if (!worker) return { ok: false, code: "WORKER_UNKNOWN" };
    db.prepare(
      `UPDATE orch_workers SET last_heartbeat = ?, status = 'ONLINE', heartbeat_count = heartbeat_count + 1 WHERE worker_id = ?`
    ).run(new Date(now).toISOString(), workerId);
    return { ok: true, worker: getWorker(workerId) };
  }

  function listWorkers({ now = Date.now(), ttlMs = HEARTBEAT_TTL_MS } = {}) {
    return db.prepare(`SELECT * FROM orch_workers`).all().map((row) => {
      const age = now - Date.parse(row.last_heartbeat);
      const expired = !Number.isFinite(age) || age > ttlMs || row.status === "CRASHED";
      return { ...row, ageMs: Number.isFinite(age) ? age : null, expired, live: false };
    });
  }

  function expireHeartbeats({ now = Date.now(), ttlMs = HEARTBEAT_TTL_MS } = {}) {
    const rows = listWorkers({ now, ttlMs });
    let stale = 0;
    for (const row of rows) {
      if (row.expired && row.status !== "CRASHED") {
        db.prepare(`UPDATE orch_workers SET status = 'STALE' WHERE worker_id = ?`).run(row.worker_id);
        stale += 1;
      }
    }
    return { ok: true, stale, production: false };
  }

  function recoverCrashed() {
    return { ok: false, code: "RECOVERY_STARTUP_ONLY", recovered: 0, production: false };
  }

  function markCrashed(workerId) {
    const worker = getWorker(workerId);
    if (!worker) return { ok: false, code: "WORKER_UNKNOWN" };
    db.prepare(`UPDATE orch_workers SET status = 'CRASHED', last_heartbeat = ? WHERE worker_id = ?`).run(
      new Date(0).toISOString(),
      workerId
    );
    return { ok: true, workerId, status: "CRASHED", recovered: 0, code: "RECOVERY_STARTUP_ONLY" };
  }

  function recoverStale() {
    return { ok: false, code: "RECOVERY_STARTUP_ONLY", recovered: 0, production: false };
  }

  function recoverOnStartup({ now = Date.now(), ttlMs = HEARTBEAT_TTL_MS, holder = "orchestrator-startup" } = {}) {
    const claimed = db.transaction(() => {
      const existing = db.prepare(`SELECT holder, locked_at FROM orch_recovery_lock WHERE id = 1`).get();
      if (existing) {
        const age = now - Date.parse(existing.locked_at);
        if (Number.isFinite(age) && age >= 0 && age < 10_000) {
          return { ok: false, code: "RECOVERY_IN_PROGRESS", holder: existing.holder };
        }
      }
      db.prepare(`INSERT OR REPLACE INTO orch_recovery_lock (id, holder, locked_at) VALUES (1, ?, ?)`).run(
        holder,
        new Date(now).toISOString()
      );
      return { ok: true };
    }).immediate();
    if (!claimed.ok) return claimed;
    const run = db.transaction(() => {
      expireHeartbeats({ now, ttlMs });
      const rows = db.prepare(`SELECT * FROM orch_tasks WHERE state = 'RUNNING'`).all();
      const recovered = [];
      const held = [];
      const failed = [];
      const timedOut = [];
      for (const row of rows) {
        const task = rowToTask(row);
        if (task.state !== "RUNNING") continue;
        if (task.needsApproval || task.state === "BLOCKED_APPROVAL" || task.state === "REJECTED") {
          held.push({ taskId: task.id, reason: "PROTECTED_STATE", state: task.state });
          continue;
        }
        const age = now - Date.parse(row.updated_at);
        const overdue = Number.isFinite(age) && age > row.timeout_ms;
        if (overdue) timedOut.push(task.id);
        const worker = task.leaseOwner ? getWorker(task.leaseOwner) : null;
        const workerDead = Boolean(
          worker && (worker.status === "STALE" || worker.status === "CRASHED" || now - Date.parse(worker.last_heartbeat) > ttlMs)
        );
        if (!overdue && !workerDead) {
          held.push({ taskId: task.id, reason: "RUNNING_UNCERTAIN", state: "RUNNING", idempotencyKey: task.idempotencyKey });
          continue;
        }
        const prior = db.prepare(`SELECT action FROM orch_recovery_log WHERE task_id = ? AND attempts = ?`).get(task.id, task.attempts);
        if (prior) {
          held.push({ taskId: task.id, reason: "ALREADY_RECOVERED", action: prior.action, idempotencyKey: task.idempotencyKey });
          continue;
        }
        const kind = String(task.payload?.kind || "");
        if (task.attempts >= task.maxAttempts) {
          db.prepare(`UPDATE orch_tasks SET state = 'FAILED', lease_owner = NULL, updated_at = ? WHERE id = ? AND state = 'RUNNING'`).run(
            new Date(now).toISOString(),
            task.id
          );
          db.prepare(`INSERT INTO orch_recovery_log (task_id, attempts, action, at) VALUES (?, ?, 'FAILED', ?)`).run(
            task.id,
            task.attempts,
            new Date(now).toISOString()
          );
          audit(task.id, "RECOVERY_FAILED", { reason: overdue ? "TIMEOUT" : "WORKER_DEAD", idempotencyKey: task.idempotencyKey, kind });
          failed.push({ taskId: task.id, state: "FAILED", idempotencyKey: task.idempotencyKey, timedOut: overdue });
          continue;
        }
        const changed = db.prepare(
          `UPDATE orch_tasks SET state = 'QUEUED', lease_owner = NULL, updated_at = ? WHERE id = ? AND state = 'RUNNING'`
        ).run(new Date(now).toISOString(), task.id);
        if (changed.changes !== 1) {
          held.push({ taskId: task.id, reason: "RECOVERY_RACE", idempotencyKey: task.idempotencyKey });
          continue;
        }
        db.prepare(`INSERT INTO orch_recovery_log (task_id, attempts, action, at) VALUES (?, ?, 'REQUEUED', ?)`).run(
          task.id,
          task.attempts,
          new Date(now).toISOString()
        );
        audit(task.id, "RECOVERY_REQUEUED", { reason: overdue ? "TIMEOUT" : "WORKER_DEAD", idempotencyKey: task.idempotencyKey, kind });
        recovered.push({ taskId: task.id, state: "QUEUED", idempotencyKey: task.idempotencyKey, timedOut: overdue, kind });
      }
      db.prepare(`DELETE FROM orch_recovery_lock WHERE id = 1 AND holder = ?`).run(holder);
      return {
        ok: true,
        recovered,
        held,
        failed,
        timedOut,
        ran: false,
        stockBuy: "BLOCKED",
        production: false,
      };
    });
    try {
      return run.immediate();
    } catch (error) {
      try { db.prepare(`DELETE FROM orch_recovery_lock WHERE id = 1 AND holder = ?`).run(holder); } catch { /* lock release is best effort after a failed recovery */ }
      return { ok: false, code: "RECOVERY_FAILED", reason: error && error.message ? error.message : "RECOVERY_FAILED" };
    }
  }

  function recoverLeases() {
    return { ok: false, code: "RECOVERY_STARTUP_ONLY", recovered: 0, production: false };
  }

  function markTests(id, { testsPassed, acceptancePassed }) {
    db.prepare(`UPDATE orch_tasks SET tests_passed = ?, acceptance_passed = ?, updated_at = ? WHERE id = ?`).run(
      testsPassed ? 1 : 0,
      acceptancePassed ? 1 : 0,
      new Date().toISOString(),
      id
    );
    return { ok: true, task: get(id) };
  }

  function complete(id) {
    const task = get(id);
    if (!task) return { ok: false, code: "NOT_FOUND" };
    if (task.state === "BLOCKED_APPROVAL") return { ok: false, code: "BLOCKED_APPROVAL" };
    if (!task.testsPassed || !task.acceptancePassed) {
      return { ok: false, code: "ACCEPTANCE_OR_TESTS_REQUIRED", completed: false };
    }
    db.prepare(`UPDATE orch_tasks SET state = 'COMPLETED', lease_owner = NULL, updated_at = ? WHERE id = ?`).run(
      new Date().toISOString(),
      id
    );
    audit(id, "COMPLETE", {});
    return { ok: true, task: get(id) };
  }

  function block(id, { reason = "HUMAN_GATE_REQUIRED" } = {}) {
    db.prepare(
      `UPDATE orch_tasks SET state = 'BLOCKED_APPROVAL', lease_owner = NULL, updated_at = ? WHERE id = ?`
    ).run(new Date().toISOString(), id);
    audit(id, "BLOCKED_APPROVAL", { reason });
    return { ok: true, task: get(id) };
  }

  function failClosed(id, { reason = "FAILED" } = {}) {
    const task = get(id);
    if (!task) return { ok: false, code: "NOT_FOUND" };
    db.prepare(`UPDATE orch_tasks SET state = 'FAILED', lease_owner = NULL, updated_at = ? WHERE id = ?`).run(
      new Date().toISOString(),
      id
    );
    audit(id, "FAILED", { reason });
    return { ok: true, task: get(id) };
  }

  function fail(id, { reason = "FAILED" } = {}) {
    const task = get(id);
    if (!task) return { ok: false, code: "NOT_FOUND" };
    if (task.state === "REJECTED" || task.state === "BLOCKED_APPROVAL" || task.state === "COMPLETED" || task.state === "FAILED") {
      return { ok: false, code: "TASK_NOT_RUNNABLE", task };
    }
    if (task.attempts >= task.maxAttempts) {
      db.prepare(`UPDATE orch_tasks SET state = 'DEAD_LETTER', lease_owner = NULL, updated_at = ? WHERE id = ?`).run(
        new Date().toISOString(),
        id
      );
      db.prepare(`INSERT OR REPLACE INTO orch_dead (task_id, reason, at) VALUES (?,?,?)`).run(
        id,
        reason,
        new Date().toISOString()
      );
      audit(id, "DEAD_LETTER", { reason });
      return { ok: true, task: get(id) };
    }
    db.prepare(`UPDATE orch_tasks SET state = 'QUEUED', lease_owner = NULL, updated_at = ? WHERE id = ?`).run(
      new Date().toISOString(),
      id
    );
    audit(id, "RETRY", { reason });
    return { ok: true, task: get(id) };
  }

  function setPayload(id, payload) {
    db.prepare(`UPDATE orch_tasks SET payload_json = ?, updated_at = ? WHERE id = ?`).run(
      JSON.stringify(payload || {}),
      new Date().toISOString(),
      id
    );
    return { ok: true, task: get(id) };
  }

  function health() {
    const rows = db.prepare(`SELECT state, COUNT(*) AS n FROM orch_tasks GROUP BY state`).all();
    const byState = Object.fromEntries(rows.map((r) => [r.state, r.n]));
    const stale = db.prepare(`SELECT COUNT(*) AS n FROM orch_tasks WHERE state = 'RUNNING'`).get().n;
    const leases = db
      .prepare(`SELECT lease_owner AS workerId, COUNT(*) AS n FROM orch_tasks WHERE lease_owner IS NOT NULL GROUP BY lease_owner`)
      .all();
    const roster = listWorkers();
    const online = roster.filter((row) => row.status === "ONLINE" && row.expired === false);
    const staleWorkers = roster.filter((row) => row.expired || row.status === "STALE" || row.status === "CRASHED");
    return {
      ok: true,
      queued: byState.QUEUED || 0,
      running: byState.RUNNING || 0,
      completed: byState.COMPLETED || 0,
      failed: byState.FAILED || 0,
      blockedApproval: byState.BLOCKED_APPROVAL || 0,
      rejected: byState.REJECTED || 0,
      deadLetter: byState.DEAD_LETTER || 0,
      staleLeases: stale,
      deadLetters: db.prepare(`SELECT COUNT(*) AS n FROM orch_dead`).get().n,
      pendingApprovals: db.prepare(`SELECT COUNT(*) AS n FROM orch_approvals WHERE status = 'WAITING_APPROVAL'`).get().n,
      workers: {
        healthy: online.length > 0 && staleWorkers.length === 0,
        live: false,
        registered: roster.length,
        online: online.length,
        stale: staleWorkers.length,
        identities: roster.map((row) => row.identity),
        heartbeats: roster.reduce((sum, row) => sum + Number(row.heartbeat_count || 0), 0),
        leases,
      },
      byState,
      live: false,
      hostedFactory: false,
      inMemory: false,
    };
  }

  function submitApproval({ taskId, action, requestedBy, reason, risk = "HIGH", ttlMs = 86_400_000, payload = {} } = {}) {
    const existing = db
      .prepare(`SELECT * FROM orch_approvals WHERE task_id = ? AND status = 'WAITING_APPROVAL'`)
      .get(taskId);
    if (existing) return { ok: true, duplicate: true, item: existing };
    const id = `apr_${crypto.randomBytes(6).toString("hex")}`;
    const now = new Date();
    db.prepare(
      `INSERT INTO orch_approvals (id,task_id,action,requested_by,decided_by,status,risk,reason,expires_at,payload_json,created_at,decided_at)
       VALUES (?,?,?,?,NULL,'WAITING_APPROVAL',?,?,?,?,?,NULL)`
    ).run(
      id,
      taskId,
      action,
      requestedBy,
      risk,
      reason || null,
      new Date(now.getTime() + ttlMs).toISOString(),
      JSON.stringify(payload),
      now.toISOString()
    );
    audit(taskId, "APPROVAL_SUBMIT", { id, risk });
    return { ok: true, item: getApproval(id) };
  }

  function getApproval(id) {
    const row = db.prepare(`SELECT * FROM orch_approvals WHERE id = ?`).get(id);
    if (!row) return null;
    return { ...row, payload: JSON.parse(row.payload_json || "{}"), hmacIsSignature: false };
  }

  function listApprovals({ status } = {}) {
    const rows = status
      ? db.prepare(`SELECT * FROM orch_approvals WHERE status = ?`).all(status)
      : db.prepare(`SELECT * FROM orch_approvals`).all();
    return rows.map((r) => ({ ...r, payload: JSON.parse(r.payload_json || "{}") }));
  }

  function releaseToQueued(taskId) {
    db.prepare(
      `UPDATE orch_tasks SET state = 'QUEUED', lease_owner = NULL, updated_at = ? WHERE id = ? AND state = 'BLOCKED_APPROVAL'`
    ).run(new Date().toISOString(), taskId);
    audit(taskId, "RELEASE_AFTER_APPROVAL", {});
    return { ok: true, task: get(taskId) };
  }

  function rejectTerminal(taskId, reason) {
    db.prepare(`UPDATE orch_tasks SET state = 'REJECTED', lease_owner = NULL, updated_at = ? WHERE id = ?`).run(
      new Date().toISOString(),
      taskId
    );
    db.prepare(`INSERT OR REPLACE INTO orch_dead (task_id, reason, at) VALUES (?,?,?)`).run(
      taskId,
      reason || "REJECTED",
      new Date().toISOString()
    );
    audit(taskId, "REJECTED", { reason });
    return { ok: true, task: get(taskId) };
  }

  function decideApproval({
    id,
    approved,
    actorId,
    humanActorId,
    session,
    skipSecurity,
    securitySkipped,
    bypassSecurity,
  } = {}) {
    if (skipSecurity === true || securitySkipped === true || bypassSecurity === true) {
      return { ok: false, code: "SECURITY_CHECK_SKIPPED" };
    }
    let verifySessionApprover;
    try {
      require("./sessionStore");
      ({ verifySessionApprover } = require("./sessionApproval"));
    } catch {
      return { ok: false, code: "SESSION_NOT_VERIFIED", reason: "SESSION_GATE_UNAVAILABLE" };
    }
    if (typeof verifySessionApprover !== "function") {
      return { ok: false, code: "SESSION_NOT_VERIFIED", reason: "SESSION_GATE_UNAVAILABLE" };
    }
    const preview = getApproval(id);
    const verified = verifySessionApprover({
      session,
      actorId,
      humanActorId,
      requestedBy: preview?.requested_by,
    });
    if (!verified.ok) return verified;
    const run = db.transaction(() => {
      const item = getApproval(id);
      if (!item) return { ok: false, code: "NOT_FOUND" };
      const again = verifySessionApprover({
        session: { sessionId: verified.sessionId },
        actorId: verified.actorId,
        humanActorId: verified.humanActorId,
        requestedBy: item.requested_by,
      });
      if (!again.ok) return again;
      if (item.status !== "WAITING_APPROVAL") return { ok: false, code: "ALREADY_DECIDED" };
      if (Date.parse(item.expires_at) < Date.now()) {
        db.prepare(`UPDATE orch_approvals SET status = 'EXPIRED', decided_at = ? WHERE id = ? AND status = 'WAITING_APPROVAL'`).run(
          new Date().toISOString(),
          id
        );
        return { ok: false, code: "EXPIRED" };
      }
      if (item.payload?.inputHash) {
        const task = get(item.task_id);
        const { approvalInputHash } = require("../buzzardNative/core/specialists/brandDraft");
        const current = approvalInputHash({
          actorId: task?.assigneeId || item.requested_by,
          action: task?.payload?.input?.action || task?.payload?.gateBound?.action || item.action,
          input: task?.payload?.input || {},
        });
        const boundHash = approvalInputHash(task?.payload?.gateBound || {});
        if (current !== item.payload.inputHash || boundHash !== item.payload.inputHash) {
          return { ok: false, code: "INPUT_HASH_MISMATCH" };
        }
      }
      const status = approved ? "APPROVED" : "REJECTED";
      const changed = db.prepare(
        `UPDATE orch_approvals SET status = ?, decided_by = ?, decided_at = ? WHERE id = ? AND status = 'WAITING_APPROVAL'`
      ).run(status, again.humanActorId, new Date().toISOString(), id);
      if (changed.changes !== 1) return { ok: false, code: "ALREADY_DECIDED" };
      audit(item.task_id, "APPROVAL_DECIDE", {
        id,
        approved,
        actorId: again.actorId,
        humanActorId: again.humanActorId,
        requestedBy: item.requested_by,
      });
      if (approved) {
        const payload = get(item.task_id)?.payload || {};
        setPayload(item.task_id, { ...payload, humanApproved: true, approvalId: id });
        releaseToQueued(item.task_id);
      } else {
        rejectTerminal(item.task_id, "APPROVAL_REJECTED");
      }
      return { ok: true, item: getApproval(id), task: get(item.task_id) };
    });
    return run.immediate();
  }

  function list({ state = null } = {}) {
    const rows = state
      ? db.prepare(`SELECT * FROM orch_tasks WHERE state = ? ORDER BY updated_at ASC`).all(state)
      : db.prepare(`SELECT * FROM orch_tasks ORDER BY updated_at ASC`).all();
    return rows.map(rowToTask);
  }

  function close() {
    db.close();
  }

  return {
    enqueue,
    get,
    list,
    lease,
    registerWorker,
    heartbeat,
    listWorkers,
    expireHeartbeats,
    recoverCrashed,
    markCrashed,
    recoverLeases,
    recoverStale,
    recoverOnStartup,
    markTests,
    complete,
    fail,
    failClosed,
    block,
    setPayload,
    health,
    submitApproval,
    getApproval,
    listApprovals,
    decideApproval,
    releaseToQueued,
    rejectTerminal,
    close,
    dbPath,
    live: false,
    hostedFactory: false,
  };
}

module.exports = { createDurableTaskQueue, assertNotGuardian };
