/**
 * Wave-2 Pusat final facade.
 * Closes local assignment, tracking, result validation, retry, Esat hook,
 * and session-gated human approval on isolated stores only.
 * Never opens buzzard.db. Never marks work LIVE.
 */
const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const { createLocalCompletion } = require("./completion");
const { openIsolatedStore } = require("../finalWave/isolatedStore");
const { assertIsolatedPath } = require("../finalWave/pathGuard");
const { envelope, fail } = require("../finalWave/envelope");
const { resolveCanonical, isAiIdentity } = require("../identity/canonicalRegistry");
const { verifyDispatch } = require("./dispatchVerify");
const { dispatch } = require("../buzzardNative/core/specialistDispatch");
const { runEsatSecurityCheck } = require("./esatHook");
const { verifySessionApprover, NEEDS_HUMAN_APPROVAL } = require("./sessionApproval");
const { verifyCanonicalAiSystems } = require("./aiSystemsInventory");
const { isSalesEnabled } = require("../salesMode");

const COMMERCIAL_KIND = /\b(PAYMENT|ORDER|STOCK_BUY|PURCHASE|SUPPLIER|CAPTURE|REFUND|TRANSFER|SALES|CHECKOUT|PAY)\b/i;
const NON_RETRYABLE = new Set([
  "STOCK_BUY",
  "SALES_LOCKED",
  "BLOCKED",
  "COMMERCIAL_ACTION_BLOCKED",
  "ESAT_SECURITY_HOLD",
  "ESAT_MONEY_ACTION_BLOCKED",
  "NEEDS HUMAN APPROVAL",
  "AI_SELF_APPROVAL_DENIED",
  "HUMAN_IDENTITY_REQUIRED",
]);

function tempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "buzzard-g08-final-"));
}

function migrate(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS assignments (
      task_id TEXT PRIMARY KEY,
      assignee_id TEXT NOT NULL,
      assigned_by TEXT NOT NULL,
      assigned_at TEXT NOT NULL,
      live INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS tracking (
      id TEXT PRIMARY KEY,
      task_id TEXT NOT NULL,
      state TEXT NOT NULL,
      detail_json TEXT NOT NULL,
      at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS retries (
      task_id TEXT PRIMARY KEY,
      attempts INTEGER NOT NULL,
      last_code TEXT,
      retryable INTEGER NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);
}

function createFinalWavePusat({ dir, dbPath, storePath, esatDbPath } = {}) {
  const root = dir || tempDir();
  const orchPath = assertIsolatedPath(dbPath || path.join(root, "pusat-orch.sqlite"));
  const isolatedPath = assertIsolatedPath(storePath || path.join(root, "pusat-track.sqlite"));
  const esatPath = assertIsolatedPath(esatDbPath || path.join(root, "esat-events.sqlite"));
  const local = createLocalCompletion({ dbPath: orchPath });
  const store = openIsolatedStore(isolatedPath);
  migrate(store);

  function track(taskId, state, detail = {}) {
    const id = `trk_${crypto.randomBytes(6).toString("hex")}`;
    store
      .prepare("INSERT INTO tracking (id, task_id, state, detail_json, at) VALUES (?, ?, ?, ?, ?)")
      .run(id, taskId, state, JSON.stringify({ ...detail, live: false }), new Date().toISOString());
    return { id, taskId, state, live: false };
  }

  function assignTask({ taskId, assigneeId, assignedBy = "pusat" } = {}) {
    const id = String(taskId || "").trim();
    const resolved = resolveCanonical(assigneeId);
    if (!id) return fail("TASK_ID_REQUIRED");
    if (!resolved.ok) return fail(resolved.code || "IDENTITY_UNKNOWN");
    if (isAiIdentity(assignedBy) && assignedBy !== "pusat" && assignedBy !== resolved.canonicalId) {
      return fail("CROSS_AI_ASSIGN_DENIED", { assignedBy, assigneeId: resolved.canonicalId });
    }
    store
      .prepare(
        `INSERT INTO assignments (task_id, assignee_id, assigned_by, assigned_at, live)
         VALUES (?, ?, ?, ?, 0)
         ON CONFLICT(task_id) DO UPDATE SET assignee_id=excluded.assignee_id, assigned_by=excluded.assigned_by, assigned_at=excluded.assigned_at`
      )
      .run(id, resolved.canonicalId, String(assignedBy || "pusat"), new Date().toISOString());
    track(id, "ASSIGNED", { assigneeId: resolved.canonicalId, assignedBy });
    return envelope(true, {
      code: "ASSIGNED",
      taskId: id,
      assigneeId: resolved.canonicalId,
      assignedBy,
    });
  }

  function trackTask(taskId) {
    const id = String(taskId || "").trim();
    if (!id) return fail("TASK_ID_REQUIRED");
    const assignment = store.prepare("SELECT * FROM assignments WHERE task_id = ?").get(id) || null;
    const history = store.prepare("SELECT * FROM tracking WHERE task_id = ? ORDER BY at ASC").all(id);
    const retry = store.prepare("SELECT * FROM retries WHERE task_id = ?").get(id) || null;
    return envelope(true, {
      code: "TRACKED",
      taskId: id,
      assignment,
      history,
      retry,
    });
  }

  function validateResult({ kind = "THINK", result } = {}) {
    if (!result) return fail("RESULT_REQUIRED");
    if (result.live === true || result.dryRun === false) {
      return fail("LIVE_CLAIM_REJECTED", { result });
    }
    if (kind && result.kind) {
      const verified = verifyDispatch({ kind, result });
      if (!verified.ok) {
        return fail(verified.code || "NOT_VERIFIED", { verified, result });
      }
      return envelope(true, { code: "RESULT_VALID", verified, result });
    }
    if (result.ok === true && result.live === false) {
      return envelope(true, { code: "RESULT_VALID", result });
    }
    return fail("NOT_VERIFIED", { result });
  }

  function retryTask({ taskId, kind = "THINK", lastCode = "TRANSIENT_ERROR", maxAttempts = 3 } = {}) {
    const id = String(taskId || "").trim();
    if (!id) return fail("TASK_ID_REQUIRED");
    if (COMMERCIAL_KIND.test(kind) || NON_RETRYABLE.has(kind) || NON_RETRYABLE.has(lastCode)) {
      store
        .prepare(
          `INSERT INTO retries (task_id, attempts, last_code, retryable, updated_at)
           VALUES (?, 0, ?, 0, ?)
           ON CONFLICT(task_id) DO UPDATE SET last_code=excluded.last_code, retryable=0, updated_at=excluded.updated_at`
        )
        .run(id, lastCode, new Date().toISOString());
      track(id, "RETRY_BLOCKED", { kind, lastCode });
      return fail("NOT_RETRYABLE", { taskId: id, kind, lastCode, purchased: false });
    }
    const current = store.prepare("SELECT * FROM retries WHERE task_id = ?").get(id);
    const attempts = (current ? current.attempts : 0) + 1;
    if (attempts > maxAttempts) {
      track(id, "RETRY_EXHAUSTED", { attempts });
      return fail("MAX_RETRIES_EXCEEDED", { taskId: id, attempts });
    }
    store
      .prepare(
        `INSERT INTO retries (task_id, attempts, last_code, retryable, updated_at)
         VALUES (?, ?, ?, 1, ?)
         ON CONFLICT(task_id) DO UPDATE SET attempts=excluded.attempts, last_code=excluded.last_code, retryable=1, updated_at=excluded.updated_at`
      )
      .run(id, attempts, lastCode, new Date().toISOString());
    track(id, "RETRIED", { attempts, lastCode });
    return envelope(true, { code: "RETRY_SCHEDULED", taskId: id, attempts, live: false });
  }

  function securityCheck(input = {}) {
    return runEsatSecurityCheck({ ...input, dbPath: esatPath });
  }

  function orchestrate(spec = {}) {
    if (isSalesEnabled()) return fail("SALES_LOCKED");
    const security = securityCheck({
      payload: spec.input || spec,
      text: spec.title || spec.body || "",
      actor: spec.ownerId || "pusat",
      action: spec.kind || "THINK",
    });
    if (!security.ok) {
      local.recordException({
        code: security.code,
        message: "Esat Bey security hook held the task",
        details: security,
      });
      return fail(security.code, { security, live: false });
    }
    const kind = spec.kind || "THINK";
    if (COMMERCIAL_KIND.test(kind) && kind !== "STOCK_BUY") {
      return fail("COMMERCIAL_ACTION_BLOCKED", { kind });
    }
    const ran = local.orchestrate(spec);
    const taskId = ran.data && ran.data.queued && ran.data.queued.task && ran.data.queued.task.id;
    if (taskId) {
      assignTask({ taskId, assigneeId: spec.assigneeId || "pusat", assignedBy: spec.ownerId || "pusat" });
      track(taskId, ran.ok ? "ORCHESTRATED" : "FAILED", { code: ran.code, kind });
    }
    if (spec.assigneeId && spec.kind && spec.kind !== "THINK" && spec.kind !== "STOCK_BUY") {
      const dispatched = dispatch({ agentId: spec.assigneeId, kind: spec.kind, input: spec.input || {} });
      const validated = validateResult({ kind: spec.kind, result: dispatched });
      if (taskId) track(taskId, validated.ok ? "RESULT_VALID" : "RESULT_NOT_VERIFIED", { code: validated.code });
    }
    return envelope(Boolean(ran.ok), {
      ...(ran.data || {}),
      code: ran.code,
      error: ran.error,
      security,
      live: false,
      dryRun: true,
    });
  }

  function requestApproval(input = {}) {
    const requested = local.requestApproval(input);
    return envelope(Boolean(requested.ok), {
      ...(requested.data || {}),
      code: requested.code || NEEDS_HUMAN_APPROVAL,
      label: NEEDS_HUMAN_APPROVAL,
      humanApprovalRequired: true,
    });
  }

  function decideApproval(input = {}) {
    const preview = local.pendingApprovals();
    const item = (preview.data || []).find((row) => row.id === input.id) || null;
    const verified = verifySessionApprover({
      session: input.session,
      actorId: input.actorId,
      humanActorId: input.humanActorId,
      requestedBy: (item && item.requested_by) || input.requestedBy,
    });
    if (!verified.ok) {
      return fail(verified.code || NEEDS_HUMAN_APPROVAL, {
        label: verified.label || NEEDS_HUMAN_APPROVAL,
        pending: true,
        approvalId: input.id,
        reason: verified.reason || verified.code,
        liveIdentity: false,
        accessStatus: "EXTERNAL ACCESS REQUIRED",
      });
    }
    if (input.skipSecurity === true || input.securitySkipped === true || input.bypassSecurity === true) {
      return fail("SECURITY_CHECK_SKIPPED", {
        pending: true,
        approvalId: input.id,
        live: false,
      });
    }
    const esat = require("../security/esatBeyController");
    const humanGate = esat.requireHumanApproval({
      actor: verified.humanActorId,
      action: "PUSAT_APPROVAL",
    });
    if (!humanGate.ok) {
      return fail(humanGate.code || "HUMAN_GATE_REQUIRED", {
        pending: true,
        approvalId: input.id,
        security: humanGate,
      });
    }
    const decided = local.decideApproval({
      id: input.id,
      approved: Boolean(input.approved),
      actorId: "human",
      humanActorId: verified.humanActorId,
      session: { sessionId: verified.sessionId },
      ...(input.skipSecurity !== undefined ? { skipSecurity: input.skipSecurity } : {}),
      ...(input.securitySkipped !== undefined ? { securitySkipped: input.securitySkipped } : {}),
      ...(input.bypassSecurity !== undefined ? { bypassSecurity: input.bypassSecurity } : {}),
    });
    return envelope(Boolean(decided.ok), {
      ...(decided.data || {}),
      code: decided.code,
      error: decided.error,
      sessionId: verified.sessionId,
      signedIn: true,
    });
  }

  function report() {
    const localReport = local.report();
    const assignments = store.prepare("SELECT COUNT(*) AS n FROM assignments").get().n;
    const tracking = store.prepare("SELECT COUNT(*) AS n FROM tracking").get().n;
    const retries = store.prepare("SELECT COUNT(*) AS n FROM retries").get().n;
    const inventory = verifyCanonicalAiSystems();
    return envelope(true, {
      code: "REPORT",
      generatedAt: new Date().toISOString(),
      hostedFactory: false,
      local: localReport.data,
      assignments,
      tracking,
      retries,
      humanApprovalRequired: true,
      sessionAuthRequired: true,
      aiSystems: inventory.summary,
      storePath: isolatedPath,
      mainCatalogOpened: false,
    });
  }

  function status() {
    const localStatus = local.status();
    return envelope(true, {
      code: "STATUS",
      hostedFactory: false,
      humanApprovalRequired: true,
      sessionAuthRequired: true,
      local: localStatus.data,
      storePath: isolatedPath,
      esatDbPath: esatPath,
      mainCatalogOpened: false,
      plugin: "/api/final-wave/pusat",
    });
  }

  function close() {
    store.close();
    local.close();
  }

  return {
    dir: root,
    dbPath: orchPath,
    storePath: isolatedPath,
    live: false,
    dryRun: true,
    orchestrate,
    assignTask,
    trackTask,
    validateResult,
    retryTask,
    securityCheck,
    communicate: (input) => local.communicate(input),
    inbox: (agentId) => local.inbox(agentId),
    remember: (input) => local.remember(input),
    recall: (input) => local.recall(input),
    requestApproval,
    decideApproval,
    pendingApprovals: () => local.pendingApprovals(),
    recordException: (input) => local.recordException(input),
    listExceptions: (filter) => local.listExceptions(filter),
    report,
    status,
    inventoryAiSystems: verifyCanonicalAiSystems,
    close,
  };
}

module.exports = { createFinalWavePusat, NEEDS_HUMAN_APPROVAL };
