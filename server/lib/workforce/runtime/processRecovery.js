"use strict";

const fs = require("fs");
const path = require("path");
const { isLiveHome } = require("./homeLock");
const { verifySnapshot, restoreSnapshot, RECREATION } = require("./rollback");
const { openRunnerSlot, attachChild, abortOwnClaim, lockRecovery, stopOwnedProcess, releaseIfEnded } = require("./runnerSlot");

function sha256(filePath) {
  const crypto = require("crypto");
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex");
}

function validateOldCode(repoRoot, manifest) {
  if (!repoRoot) return { ok: false, code: "CODE_ROOT_REQUIRED" };
  const expected = Array.isArray(manifest && manifest.codeDigests) ? manifest.codeDigests : [];
  if (!expected.length) return { ok: false, code: "CODE_DIGEST_REQUIRED" };
  const required = new Set(RECREATION.requiredCode);
  for (const item of expected) {
    if (!required.has(item.file)) continue;
    const filePath = path.join(repoRoot, item.file);
    if (!fs.existsSync(filePath)) return { ok: false, code: "OLD_CODE_MISSING", file: item.file };
    if (sha256(filePath) !== item.sha256) return { ok: false, code: "OLD_CODE_MISMATCH", file: item.file };
    required.delete(item.file);
  }
  if (required.size) return { ok: false, code: "OLD_CODE_MISSING", file: [...required][0] };
  return { ok: true, code: "OLD_CODE_MATCH" };
}

function validateOldConfig(manifest) {
  for (const name of ["plan.json", "queue.json", "plan-state.json"]) {
    if (!manifest || !manifest.files || !manifest.files[name] || !manifest.files[name].sha256) {
      return { ok: false, code: "OLD_STATE_MISSING", file: name };
    }
  }
  if (!Array.isArray(RECREATION.requiredConfig) || RECREATION.requiredConfig.length === 0) {
    return { ok: false, code: "OLD_CONFIG_MISSING" };
  }
  return { ok: true, code: "OLD_CONFIG_MATCH", config: RECREATION.requiredConfig };
}

function restoreFiles(snapshotDir, home) {
  const restored = restoreSnapshot(snapshotDir, home);
  return {
    ...restored,
    processRestarted: false,
    memoryRestored: false,
    memoryNote: RECREATION.processRestart,
  };
}

function blocked(code, extra = {}) {
  return {
    ok: false,
    code,
    locked: true,
    spawned: false,
    attempts: 0,
    processRestarted: false,
    memoryRestored: false,
    memoryNote: RECREATION.processRestart,
    cutoverAllowed: false,
    liveProcessTouched: false,
    processTouched: false,
    ...extra,
  };
}

function readHeart(home) {
  const file = path.join(home, "heartbeat.json");
  if (!fs.existsSync(file)) return null;
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (error) {
    return null;
  }
}

async function attemptProcessRestart({ home, snapshotDir, repoRoot, spawnImpl = null, expectKeepWorking = false, timeoutMs = 4000 } = {}) {
  if (isLiveHome(home)) return blocked("LIVE_HOME_LOCKED");
  const verified = verifySnapshot(snapshotDir);
  if (!verified.ok) return blocked(verified.code);
  const code = validateOldCode(repoRoot, verified.manifest);
  if (!code.ok) return blocked(code.code, { file: code.file });
  const config = validateOldConfig(verified.manifest);
  if (!config.ok) return blocked(config.code, { file: config.file });
  const files = restoreFiles(snapshotDir, home);
  if (!files.ok) return blocked(files.code, { filesRestored: false });
  if (typeof spawnImpl !== "function") {
    return {
      ok: true,
      code: "FILES_RESTORED",
      locked: false,
      spawned: false,
      attempts: 0,
      filesRestored: true,
      processRestarted: false,
      memoryRestored: false,
      memoryNote: RECREATION.processRestart,
      cutoverAllowed: false,
      liveProcessTouched: false,
      processTouched: false,
    };
  }
  const opened = openRunnerSlot(home);
  if (!opened.ok) return blocked(opened.code, { filesRestored: true });
  let child;
  try {
    child = spawnImpl();
  } catch (error) {
    abortOwnClaim(home);
    lockRecovery(home, "RUNNER_START_FAILED");
    return blocked("RUNNER_START_FAILED", { filesRestored: true, attempts: 1 });
  }
  const attached = attachChild(home, child);
  if (!attached.ok || !attached.identity) {
    lockRecovery(home, "RUNNER_START_FAILED");
    return blocked(attached.code === "RUNNER_ALREADY_EXITED" ? "RUNNER_START_FAILED" : (attached.code || "RUNNER_START_FAILED"), {
      filesRestored: true,
      attempts: 1,
      spawned: attached.spawned === true,
    });
  }
  const exit = await new Promise((resolve) => {
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(value);
    };
    const timer = setTimeout(() => finish({ timeout: true }), timeoutMs);
    child.once("exit", (status, signal) => finish({ timeout: false, code: status, signal: signal || null }));
    if (child.exitCode != null || child.signalCode) finish({ timeout: false, code: child.exitCode, signal: child.signalCode || null });
  });
  const heart = readHeart(home);
  const keep = Boolean(heart && heart.keepWorking && heart.keepWorking.called === true);
  if (exit.timeout || (expectKeepWorking && !keep)) {
    const stopped = stopOwnedProcess(attached.identity, { termWaitMs: 300, lastResort: true, lastResortWaitMs: 300 });
    const failure = expectKeepWorking && !keep ? "KEEP_WORKING_ABSENT" : (stopped.ended ? "PROCESS_OBSERVED" : "STOP_UNCONFIRMED");
    if (failure !== "PROCESS_OBSERVED") {
      lockRecovery(home, failure);
      return blocked(failure, { filesRestored: true, attempts: 1, spawned: true, processRestarted: true, identity: attached.identity, heart, stopped });
    }
    releaseIfEnded(home);
    return {
      ok: true,
      code: "PROCESS_OBSERVED",
      locked: false,
      filesRestored: true,
      attempts: 1,
      spawned: true,
      processRestarted: true,
      memoryRestored: false,
      memoryNote: RECREATION.processRestart,
      identity: attached.identity,
      heart,
      stopped,
      cutoverAllowed: false,
      liveProcessTouched: false,
      processTouched: false,
    };
  }
  releaseIfEnded(home);
  if (exit.code !== 0 || exit.signal) {
    lockRecovery(home, "RUNNER_START_FAILED");
    return blocked("RUNNER_START_FAILED", {
      filesRestored: true,
      attempts: 1,
      spawned: true,
      processRestarted: true,
      identity: attached.identity,
      heart,
      exitCode: exit.code,
      signal: exit.signal,
    });
  }
  if (expectKeepWorking && !keep) {
    lockRecovery(home, "KEEP_WORKING_ABSENT");
    return blocked("KEEP_WORKING_ABSENT", { filesRestored: true, attempts: 1, spawned: true, processRestarted: true, identity: attached.identity, heart });
  }
  return {
    ok: true,
    code: "PROCESS_STARTED",
    locked: false,
    filesRestored: true,
    attempts: 1,
    spawned: true,
    processRestarted: true,
    memoryRestored: false,
    memoryNote: RECREATION.processRestart,
    identity: attached.identity,
    heart,
    exitCode: exit.code,
    cutoverAllowed: false,
    liveProcessTouched: false,
    processTouched: false,
  };
}

module.exports = { validateOldCode, validateOldConfig, restoreFiles, attemptProcessRestart };
