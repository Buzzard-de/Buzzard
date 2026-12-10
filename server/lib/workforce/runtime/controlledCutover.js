"use strict";

const fs = require("fs");
const path = require("path");
const { LIVE_HOME } = require("./autonomyBridge");
const { loadedBuild } = require("./buildInfo");
const { createSnapshot, verifySnapshot, restoreSnapshot, cutoverGate } = require("./rollback");
const { describePermit, decideHome, isLiveHome, isLivePid } = require("./homeLock");
const { proveRunnerEnded, openRunnerSlot, attachChild, abortOwnClaim, lockRecovery } = require("./runnerSlot");
const { appendSecure } = require("./auditLog");
const { createRunner } = require("./runner");

const STEP_IDS = Object.freeze([
  "identity",
  "queueConsistency",
  "pauseDispatch",
  "preserveActive",
  "snapshot",
  "safeStop",
  "supervisorVersion",
  "runnerStart",
  "runtimeHash",
  "keepWorking",
  "queuePreserved",
  "rollbackReady",
]);

function step(id, status, extra = {}) {
  return { id, status, execute: status === "PASS", appliedToLive: false, ...extra };
}

function blockRest(fromId, code) {
  const start = STEP_IDS.indexOf(fromId);
  return STEP_IDS.slice(start).map((id, index) => step(id, index === 0 ? "FAIL" : "BLOCKED", { code }));
}

function appendAudit(home, row) {
  return appendSecure(home, "cutover-audit.jsonl", { build: loadedBuild().version, ...row });
}

function readTasks(home) {
  const file = path.join(home, "queue.json");
  if (!fs.existsSync(file)) return [];
  const body = JSON.parse(fs.readFileSync(file, "utf8"));
  const tasks = Array.isArray(body.tasks) ? body.tasks : [];
  return tasks.filter((task) => task && typeof task === "object");
}

function queueConsistent(home) {
  let tasks;
  try {
    tasks = readTasks(home);
  } catch (error) {
    return { ok: false, code: "QUEUE_UNREADABLE" };
  }
  const ids = new Set();
  for (const task of tasks) {
    if (!task.id || ids.has(task.id)) return { ok: false, code: "DUPLICATE_TASK" };
    ids.add(task.id);
    if (task.state === "LEASED" && !task.leaseOwner) return { ok: false, code: "LEASE_OWNER_MISSING" };
  }
  return { ok: true, code: "QUEUE_CONSISTENT", tasks: tasks.length };
}

function requestSafeStop(pid, stopper) {
  if (isLivePid(pid)) return { ok: false, code: "LIVE_PID_FORBIDDEN", processTouched: false, signal: null };
  if (typeof stopper !== "function") return { ok: false, code: "STOP_NOT_SIMULATED", processTouched: false, signal: null };
  const signal = stopper(pid);
  return { ok: signal === "SIGTERM", code: signal === "SIGTERM" ? "SAFE_STOP_REQUESTED" : "STOP_REFUSED", signal, processTouched: false };
}

function containSupervisorCrash({ home = null, child = null, spawnImpl = null } = {}) {
  const refused = { spawned: false, locked: true, cutoverAllowed: false, processTouched: false, liveProcessTouched: false, memoryRestored: false, processRestarted: false };
  const recordOpen = Boolean(child) && child.exited !== true && child.exitCode == null;
  if (recordOpen) return { ok: true, code: "CRASH_CONTAINED", ...refused };
  const proof = proveRunnerEnded(child || {});
  if (!proof.ended) return { ok: false, code: proof.code, uncertain: proof.uncertain === true, ...refused };
  if (typeof spawnImpl !== "function") return { ok: true, code: "RUNNER_ENDED", ended: true, ...refused };
  if (!home || isLiveHome(home)) return { ok: false, code: home ? "LIVE_HOME_LOCKED" : "HOME_REQUIRED", ended: true, ...refused };
  const opened = openRunnerSlot(home);
  if (!opened.ok) return { ok: false, code: opened.code, ended: true, ...refused };
  let next;
  try {
    next = spawnImpl();
  } catch (error) {
    abortOwnClaim(home);
    lockRecovery(home, "RUNNER_START_FAILED");
    return { ok: false, code: "RUNNER_START_FAILED", attempts: 1, ...refused };
  }
  const attached = attachChild(home, next);
  if (!attached.ok || !attached.identity) {
    lockRecovery(home, attached.code || "RUNNER_START_FAILED");
    return { ok: false, code: attached.code || "RUNNER_START_FAILED", attempts: 1, spawned: attached.spawned === true, locked: true, cutoverAllowed: false, processTouched: false, liveProcessTouched: false, memoryRestored: false, processRestarted: false };
  }
  return {
    ok: true,
    code: "SINGLE_RUNNER_STARTED",
    spawned: true,
    locked: false,
    attempts: 1,
    child: next,
    identity: attached.identity,
    cutoverAllowed: false,
    processTouched: false,
    liveProcessTouched: false,
    memoryRestored: false,
    processRestarted: true,
    memoryNote: "The replacement is a new process. It does not restore the previous process memory.",
  };
}

function rollbackOrLock(snapshotDir, home) {
  const restored = restoreSnapshot(snapshotDir, home);
  if (!restored.ok) {
    appendAudit(home, { event: "ROLLBACK_REJECTED", code: restored.code });
    return { ...restored, locked: true, cutoverAllowed: false, processRestarted: false };
  }
  appendAudit(home, { event: "ROLLBACK_RESTORED", processRestarted: false });
  return { ...restored, locked: false, cutoverAllowed: false };
}

function rehearseCutover({ home, catalogPath = null, repoRoot = null, now = Date.now(), observation = null, stopper = null } = {}) {
  if (isLiveHome(home)) {
    return {
      ok: false,
      code: "LIVE_HOME_LOCKED",
      appliedToLive: false,
      cutoverAllowed: false,
      processTouched: false,
      steps: STEP_IDS.map((id) => step(id, "BLOCKED", { code: "LIVE_HOME_LOCKED" })),
    };
  }
  const steps = [];
  const log = (row) => appendAudit(home, row);
  if (!observation || observation.runnerPid == null || observation.supervisorVersion == null) {
    return { ok: false, code: "IDENTITY_REQUIRED", appliedToLive: false, cutoverAllowed: false, processTouched: false, steps: blockRest("identity", "IDENTITY_REQUIRED") };
  }
  if (isLivePid(observation.runnerPid) || isLivePid(observation.supervisorPid)) {
    log({ event: "LIVE_PID_FORBIDDEN" });
    return { ok: false, code: "LIVE_PID_FORBIDDEN", appliedToLive: false, cutoverAllowed: false, processTouched: false, steps: blockRest("identity", "LIVE_PID_FORBIDDEN") };
  }
  steps.push(step("identity", "PASS", { runnerPid: observation.runnerPid, ppid: observation.runnerPpid || null }));
  log({ event: "IDENTITY_CHECKED", runnerPid: observation.runnerPid });

  const consistent = queueConsistent(home);
  if (!consistent.ok) {
    log({ event: "QUEUE_REJECTED", code: consistent.code });
    return { ok: false, code: consistent.code, appliedToLive: false, cutoverAllowed: false, processTouched: false, steps: [...steps, ...blockRest("queueConsistency", consistent.code)] };
  }
  steps.push(step("queueConsistency", "PASS"));

  const pauseFile = path.join(home, "dispatch.pause");
  fs.writeFileSync(pauseFile, `${JSON.stringify({ at: new Date(now).toISOString(), reason: "CUTOVER_HOLD" })}\n`);
  const paused = createRunner({ home, protectedHome: true, permit: null, idlePolls: 0, root: repoRoot || undefined });
  if (paused.code !== "LIVE_HOME_LOCKED" && paused.code !== "DISPATCH_PAUSED") {
    return { ok: false, code: "PAUSE_DID_NOT_HOLD", appliedToLive: false, cutoverAllowed: false, steps: [...steps, step("pauseDispatch", "FAIL")] };
  }
  steps.push(step("pauseDispatch", "PASS", { code: paused.code }));
  log({ event: "DISPATCH_PAUSED" });

  const before = readTasks(home);
  const active = before.filter((task) => task.state === "LEASED");
  steps.push(step("preserveActive", "PASS", { leased: active.length }));

  const snapshotDir = path.join(path.dirname(home), `${path.basename(home)}-snapshot`);
  const shot = createSnapshot(home, snapshotDir, {
    catalogPath,
    build: loadedBuild().version,
    repoRoot,
    observation: {
      runnerPid: observation.runnerPid,
      runnerPpid: observation.runnerPpid || null,
      supervisorPid: observation.supervisorPid || null,
      startedAt: observation.startedAt || null,
      version: loadedBuild().version,
    },
  });
  if (!shot.ok || !shot.manifest.digest) {
    log({ event: "SNAPSHOT_REJECTED", code: shot.code });
    return { ok: false, code: shot.code || "SNAPSHOT_INVALID", appliedToLive: false, cutoverAllowed: false, locked: true, processTouched: false, steps: [...steps, ...blockRest("snapshot", shot.code || "SNAPSHOT_INVALID")] };
  }
  steps.push(step("snapshot", "PASS", { digest: shot.manifest.digest }));
  log({ event: "SNAPSHOT_VERIFIED", digest: shot.manifest.digest });

  const stopped = requestSafeStop(observation.runnerPid, stopper);
  if (!stopped.ok) {
    log({ event: "SAFE_STOP_REJECTED", code: stopped.code });
    return { ok: false, code: stopped.code, appliedToLive: false, cutoverAllowed: false, processTouched: false, steps: [...steps, ...blockRest("safeStop", stopped.code)] };
  }
  steps.push(step("safeStop", "PASS", { signal: stopped.signal }));
  log({ event: "SAFE_STOP_REQUESTED", signal: "SIGTERM" });

  if (observation.supervisorVersion !== loadedBuild().version) {
    return { ok: false, code: "SUPERVISOR_VERSION_MISMATCH", appliedToLive: false, cutoverAllowed: false, steps: [...steps, ...blockRest("supervisorVersion", "SUPERVISOR_VERSION_MISMATCH")] };
  }
  steps.push(step("supervisorVersion", "PASS", { version: loadedBuild().version }));

  fs.unlinkSync(pauseFile);
  const described = describePermit({ home, snapshotDir, snapshotDigest: shot.manifest.digest, now, ttlMs: 60 * 1000 });
  const runner = createRunner({ home, protectedHome: true, permit: described.permit, now, idlePolls: 0, root: repoRoot || undefined });
  if (!runner.ok) {
    log({ event: "RUNNER_REJECTED", code: runner.code });
    return { ok: false, code: runner.code, appliedToLive: false, cutoverAllowed: false, steps: [...steps, ...blockRest("runnerStart", runner.code)] };
  }
  const result = runner.run();
  steps.push(step("runnerStart", "PASS", { plan: result.code }));
  const heart = JSON.parse(fs.readFileSync(path.join(home, "heartbeat.json"), "utf8"));
  if (heart.build.version !== loadedBuild().version || heart.memoryMatchesDisk !== true) {
    return { ok: false, code: "RUNTIME_HASH_MISMATCH", appliedToLive: false, cutoverAllowed: false, steps: [...steps, ...blockRest("runtimeHash", "RUNTIME_HASH_MISMATCH")] };
  }
  steps.push(step("runtimeHash", "PASS", { version: heart.build.version, pid: heart.pid, ppid: heart.ppid }));
  if (result.continuous?.called !== true) {
    return { ok: false, code: "KEEP_WORKING_NOT_CALLED", appliedToLive: false, cutoverAllowed: false, steps: [...steps, ...blockRest("keepWorking", "KEEP_WORKING_NOT_CALLED")] };
  }
  steps.push(step("keepWorking", "PASS", { code: result.continuous.code }));
  const afterIds = new Set(readTasks(home).map((task) => task.id));
  const missing = before.filter((task) => !afterIds.has(task.id)).map((task) => task.id);
  if (missing.length) {
    return { ok: false, code: "TASK_LOST", appliedToLive: false, cutoverAllowed: false, steps: [...steps, ...blockRest("queuePreserved", "TASK_LOST")] };
  }
  steps.push(step("queuePreserved", "PASS", { kept: before.length }));
  const gate = cutoverGate(snapshotDir);
  const verified = verifySnapshot(snapshotDir);
  if (!verified.ok || gate.cutoverAllowed !== false || gate.backupVerified !== true) {
    return { ok: false, code: "ROLLBACK_NOT_READY", appliedToLive: false, cutoverAllowed: false, locked: true, steps: [...steps, step("rollbackReady", "FAIL")] };
  }
  steps.push(step("rollbackReady", "PASS", { cutoverAllowed: false }));
  log({ event: "REHEARSAL_PASSED", cutoverAllowed: false });
  return {
    ok: true,
    code: "REHEARSAL_PASSED",
    appliedToLive: false,
    cutoverAllowed: false,
    processTouched: false,
    processRestarted: false,
    memoryRestored: false,
    version: loadedBuild().version,
    steps,
  };
}

module.exports = { STEP_IDS, appendAudit, queueConsistent, requestSafeStop, containSupervisorCrash, rollbackOrLock, rehearseCutover };
