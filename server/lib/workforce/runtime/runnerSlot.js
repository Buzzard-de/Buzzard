"use strict";

const { spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const { isLiveHome, isLivePid } = require("./homeLock");

const PIDFD_HELPER = path.join(__dirname, "native", "pidfd-signal");

const SLOT_NAME = "runner.slot";
const HANDLES = new Map();

function trackChild(child) {
  if (!child || !child.pid || typeof child.once !== "function") return;
  const pid = Number(child.pid);
  HANDLES.set(pid, child);
  child.once("exit", () => {
    if (HANDLES.get(pid) === child) HANDLES.delete(pid);
  });
}

function processState(pid) {
  try {
    const status = fs.readFileSync(`/proc/${pid}/status`, "utf8");
    const line = status.split("\n").find((row) => row.startsWith("State:"));
    if (!line) return null;
    return line.slice(line.indexOf(":") + 1).trim().split(/\s+/)[0];
  } catch (error) {
    return null;
  }
}

function sleepMs(ms) {
  if (!(ms > 0)) return;
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

function slotDir(home) {
  return path.join(path.resolve(home || ""), SLOT_NAME);
}

function recoveryFile(home) {
  return path.join(path.resolve(home || ""), "recovery.lock");
}

function readProcIdentity(pid) {
  const numeric = Number(pid);
  if (!Number.isInteger(numeric) || numeric <= 1) return { alive: false, uncertain: false, pid: numeric };
  if (isLivePid(numeric)) return { alive: true, uncertain: true, live: true, pid: numeric, code: "LIVE_PID_FORBIDDEN" };
  const statPath = `/proc/${numeric}/stat`;
  if (!fs.existsSync(statPath)) return { alive: false, uncertain: false, pid: numeric };
  let stat;
  try {
    stat = fs.readFileSync(statPath, "utf8");
  } catch (error) {
    return { alive: null, uncertain: true, pid: numeric, code: "IDENTITY_UNREADABLE" };
  }
  const end = stat.lastIndexOf(")");
  const rest = end >= 0 ? stat.slice(end + 2).trim().split(/\s+/) : [];
  const startTicks = rest[19];
  const ppid = Number(rest[1]);
  if (!startTicks || !Number.isInteger(ppid)) return { alive: null, uncertain: true, pid: numeric, code: "IDENTITY_UNREADABLE" };
  const state = processState(numeric);
  if (state == null) return { alive: null, uncertain: true, pid: numeric, code: "IDENTITY_UNREADABLE" };
  if (state === "Z" || state === "X") return { alive: false, zombie: state === "Z", uncertain: false, pid: numeric, startTicks: String(startTicks), ppid, state };
  return { alive: true, uncertain: false, pid: numeric, startTicks: String(startTicks), ppid, state };
}

function proveRunnerEnded(expected) {
  const pid = Number(expected && expected.pid);
  if (!Number.isInteger(pid) || pid <= 1) return { ok: false, ended: false, uncertain: true, code: "IDENTITY_REQUIRED", signal: null };
  if (isLivePid(pid)) return { ok: false, ended: false, uncertain: true, code: "LIVE_PID_FORBIDDEN", signal: null, liveProcessTouched: false };
  const current = readProcIdentity(pid);
  if (current.uncertain) return { ok: false, ended: false, uncertain: true, code: current.code || "IDENTITY_UNCERTAIN", signal: null, liveProcessTouched: false };
  if (!current.alive) return { ok: true, ended: true, zombie: current.zombie === true, uncertain: false, code: current.zombie ? "RUNNER_ZOMBIE" : "RUNNER_ENDED", signal: null, liveProcessTouched: false };
  if (expected.startTicks == null || expected.startTicks === "") {
    return { ok: false, ended: false, uncertain: true, code: "IDENTITY_UNCERTAIN", signal: null, liveProcessTouched: false };
  }
  if (String(current.startTicks) !== String(expected.startTicks)) {
    return { ok: true, ended: true, uncertain: false, code: "PID_REUSED", reused: true, signal: null, liveProcessTouched: false };
  }
  return { ok: false, ended: false, uncertain: false, code: "RUNNER_STILL_ALIVE", current, signal: null, liveProcessTouched: false };
}

function readSlot(home) {
  const file = path.join(slotDir(home), "owner.json");
  let raw;
  try {
    raw = fs.readFileSync(file, "utf8");
  } catch (error) {
    return { ok: false, code: "SLOT_UNREADABLE", uncertain: true };
  }
  try {
    const owner = JSON.parse(raw);
    if (!owner || typeof owner !== "object") return { ok: false, code: "SLOT_UNREADABLE", uncertain: true };
    return { ok: true, owner, raw };
  } catch (error) {
    return { ok: false, code: "SLOT_UNREADABLE", uncertain: true };
  }
}

function retireRaw(home, raw) {
  const current = readSlot(home);
  if (!current.ok) return { ok: false, code: "SLOT_UNCERTAIN", locked: true, uncertain: true, spawned: false, processTouched: false, liveProcessTouched: false };
  if (current.raw !== raw) return { ok: false, code: "SLOT_CHANGED", locked: true, spawned: false, processTouched: false, liveProcessTouched: false };
  const grave = `${slotDir(home)}.retired-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  try {
    fs.renameSync(slotDir(home), grave);
  } catch (error) {
    if (error.code === "ENOENT") return { ok: true, code: "SLOT_RETIRED", locked: false, spawned: false, processTouched: false, liveProcessTouched: false };
    return { ok: false, code: "SLOT_UNCERTAIN", locked: true, uncertain: true, spawned: false, processTouched: false, liveProcessTouched: false };
  }
  return { ok: true, code: "SLOT_RETIRED", locked: false, spawned: false, processTouched: false, liveProcessTouched: false };
}

function releaseIfEnded(home, grant) {
  if (isLiveHome(home) && !allowLiveSlot(home, grant)) return { ok: false, code: "LIVE_HOME_LOCKED", locked: true, spawned: false, processTouched: false, liveProcessTouched: false };
  if (!fs.existsSync(slotDir(home))) return { ok: true, code: "SLOT_EMPTY", locked: false, spawned: false, processTouched: false, liveProcessTouched: false };
  const current = readSlot(home);
  if (!current.ok) return { ok: false, code: current.code, locked: true, uncertain: true, spawned: false, processTouched: false, liveProcessTouched: false };
  const owner = current.owner;
  if (!owner.pid) {
    const self = readProcIdentity(process.pid);
    const ours = owner.supervisorPid === process.pid && self.alive && String(self.startTicks) === String(owner.supervisorStartTicks);
    if (ours) return retireRaw(home, current.raw);
    const supervisor = proveRunnerEnded({ pid: owner.supervisorPid, startTicks: owner.supervisorStartTicks });
    if (!supervisor.ended) {
      return { ok: false, code: supervisor.uncertain ? "SLOT_UNCERTAIN" : "SLOT_HELD", locked: true, uncertain: supervisor.uncertain === true, spawned: false, processTouched: false, liveProcessTouched: false };
    }
    return retireRaw(home, current.raw);
  }
  const proof = proveRunnerEnded(owner);
  if (!proof.ended) return { ok: false, code: proof.code, locked: true, uncertain: proof.uncertain === true, spawned: false, processTouched: false, liveProcessTouched: false };
  return retireRaw(home, current.raw);
}

function writeOwner(home, owner) {
  fs.writeFileSync(path.join(slotDir(home), "owner.json"), JSON.stringify(owner));
  return readSlot(home);
}

function claimRunnerSlot(home, grant) {
  if (isLiveHome(home) && !allowLiveSlot(home, grant)) return { ok: false, code: "LIVE_HOME_LOCKED", locked: true, spawned: false, processTouched: false, liveProcessTouched: false };
  const root = path.resolve(home || "");
  fs.mkdirSync(root, { recursive: true });
  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      fs.mkdirSync(slotDir(root));
    } catch (error) {
      if (error.code !== "EEXIST") return { ok: false, code: "SLOT_UNREADABLE", locked: true, uncertain: true, spawned: false, processTouched: false, liveProcessTouched: false };
      const released = releaseIfEnded(root);
      if (!released.ok) return released;
      continue;
    }
    const self = readProcIdentity(process.pid);
    if (!self.alive || self.uncertain || self.startTicks == null) {
      try { fs.rmdirSync(slotDir(root)); } catch (error) { return { ok: false, code: "SUPERVISOR_IDENTITY_UNCERTAIN", locked: true, spawned: false, processTouched: false, liveProcessTouched: false }; }
      return { ok: false, code: "SUPERVISOR_IDENTITY_UNCERTAIN", locked: true, spawned: false, processTouched: false, liveProcessTouched: false };
    }
    const owner = { phase: "CLAIMING", supervisorPid: process.pid, supervisorStartTicks: self.startTicks, claimedAt: new Date().toISOString() };
    writeOwner(root, owner);
    return { ok: true, code: "SLOT_CLAIMED", owner, locked: false, spawned: false, processTouched: false, liveProcessTouched: false };
  }
  return { ok: false, code: "SLOT_UNCERTAIN", locked: true, uncertain: true, spawned: false, processTouched: false, liveProcessTouched: false };
}

function allowLiveSlot(home, grant) {
  if (!isLiveHome(home)) return true;
  const { slotGrantAllows } = require("./liveCutover");
  return slotGrantAllows(home, grant) === true;
}

function recoveryStatus(home, grant) {
  if (isLiveHome(home) && !allowLiveSlot(home, grant)) return { ok: false, code: "LIVE_HOME_LOCKED", locked: true, uncertain: false, processTouched: false, liveProcessTouched: false };
  const file = recoveryFile(home);
  let stat;
  try {
    stat = fs.lstatSync(file);
  } catch (error) {
    if (error.code === "ENOENT") return { ok: true, locked: false, code: "RECOVERY_CLEAR" };
    return { ok: false, code: "RECOVERY_LOCKED", locked: true, uncertain: true, processTouched: false, liveProcessTouched: false };
  }
  try {
    if (!stat.isFile()) return { ok: false, code: "RECOVERY_LOCKED", locked: true, uncertain: true, processTouched: false, liveProcessTouched: false };
    const parsed = JSON.parse(fs.readFileSync(file, "utf8"));
    if (!parsed || parsed.locked !== true) return { ok: false, code: "RECOVERY_LOCKED", locked: true, uncertain: true, processTouched: false, liveProcessTouched: false };
  } catch (error) {
    return { ok: false, code: "RECOVERY_LOCKED", locked: true, uncertain: true, processTouched: false, liveProcessTouched: false };
  }
  return { ok: false, code: "RECOVERY_LOCKED", locked: true, uncertain: false, processTouched: false, liveProcessTouched: false };
}

function openRunnerSlot(home, grant) {
  if (isLiveHome(home) && !allowLiveSlot(home, grant)) return { ok: false, code: "LIVE_HOME_LOCKED", locked: true, spawned: false, processTouched: false, liveProcessTouched: false };
  const root = path.resolve(home || "");
  const recovery = recoveryStatus(root, grant);
  if (!recovery.ok) return { ...recovery, spawned: false };
  const released = releaseIfEnded(root, grant);
  if (!released.ok) return released;
  return claimRunnerSlot(root, grant);
}

function noteSpawnedPid(home, pid) {
  const current = readSlot(home);
  if (!current.ok) return current;
  if (current.owner.supervisorPid !== process.pid || current.owner.phase !== "CLAIMING") {
    return { ok: false, code: "SLOT_NOT_OWNED", locked: true, spawned: false, processTouched: false, liveProcessTouched: false };
  }
  return writeOwner(home, { ...current.owner, pid: Number(pid) });
}

function commitRunnerIdentity(home, identity) {
  const current = readSlot(home);
  if (!current.ok) return { ...current, locked: true, spawned: false, processTouched: false, liveProcessTouched: false };
  if (current.owner.phase !== "CLAIMING" || current.owner.supervisorPid !== process.pid) {
    return { ok: false, code: "SLOT_NOT_OWNED", locked: true, spawned: false, processTouched: false, liveProcessTouched: false };
  }
  if (!identity || !identity.pid || identity.startTicks == null) {
    return { ok: false, code: "IDENTITY_UNCERTAIN", locked: true, uncertain: true, spawned: true, processTouched: false, liveProcessTouched: false };
  }
  return writeOwner(home, {
    ...current.owner,
    phase: "RUNNING",
    pid: identity.pid,
    startTicks: String(identity.startTicks),
    ppid: identity.ppid,
    startedAt: new Date().toISOString(),
  });
}

function abortOwnClaim(home) {
  const current = readSlot(home);
  if (!current.ok) return { ok: false, code: current.code, locked: true, uncertain: true, spawned: false, processTouched: false, liveProcessTouched: false };
  if (current.owner.supervisorPid !== process.pid) return { ok: false, code: "SLOT_NOT_OWNED", locked: true, spawned: false, processTouched: false, liveProcessTouched: false };
  if (current.owner.pid) {
    const proof = proveRunnerEnded(current.owner);
    if (!proof.ended) return { ok: false, code: proof.code, locked: true, uncertain: proof.uncertain === true, spawned: false, processTouched: false, liveProcessTouched: false };
  }
  return retireRaw(home, current.raw);
}

function attachChild(home, child) {
  trackChild(child);
  if (!child || !child.pid || isLivePid(child.pid)) {
    abortOwnClaim(home);
    return { ok: false, code: child && isLivePid(child.pid) ? "LIVE_PID_FORBIDDEN" : "RUNNER_START_FAILED", locked: true, spawned: false, processRestarted: false, memoryRestored: false, processTouched: false, liveProcessTouched: false };
  }
  const noted = noteSpawnedPid(home, child.pid);
  if (!noted.ok) return { ok: false, code: noted.code || "SLOT_NOT_OWNED", locked: true, spawned: true, processRestarted: false, memoryRestored: false, processTouched: false, liveProcessTouched: false };
  const identity = readProcIdentity(child.pid);
  if (identity.uncertain || identity.live) {
    return { ok: false, code: identity.code || "IDENTITY_UNCERTAIN", locked: true, uncertain: true, spawned: true, processRestarted: false, memoryRestored: false, processTouched: false, liveProcessTouched: false };
  }
  if (!identity.alive) {
    releaseIfEnded(home);
    return { ok: true, code: "RUNNER_ALREADY_EXITED", locked: false, spawned: false, processRestarted: false, memoryRestored: false, processTouched: false, liveProcessTouched: false };
  }
  child.startTicks = identity.startTicks;
  child.observedPpid = identity.ppid;
  const committed = commitRunnerIdentity(home, identity);
  if (!committed.ok) return { ok: false, code: committed.code || "IDENTITY_UNCERTAIN", locked: true, spawned: true, processRestarted: false, memoryRestored: false, processTouched: false, liveProcessTouched: false };
  return { ok: true, code: "RUNNER_ATTACHED", identity, owner: committed.owner, locked: false, spawned: true, processRestarted: true, memoryRestored: false, processTouched: false, liveProcessTouched: false };
}

function admitDelegated(root) {
  const file = recoveryFile(root);
  try {
    fs.lstatSync(file);
    return { ok: false, code: "RECOVERY_LOCKED", locked: true, spawned: false, processTouched: false, liveProcessTouched: false };
  } catch (error) {
    if (error.code !== "ENOENT") return { ok: false, code: "RECOVERY_LOCKED", locked: true, uncertain: true, spawned: false, processTouched: false, liveProcessTouched: false };
  }
  const slot = readSlot(root);
  if (!slot.ok) return { ok: false, code: slot.code || "LIVE_HOME_LOCKED", locked: true, spawned: false, processTouched: false, liveProcessTouched: false };
  const owner = slot.owner;
  if (Number(owner.supervisorPid) !== Number(process.ppid)) {
    return { ok: false, code: "LIVE_HOME_LOCKED", locked: true, spawned: false, processTouched: false, liveProcessTouched: false };
  }
  const parent = readProcIdentity(process.ppid);
  const self = readProcIdentity(process.pid);
  if (!parent.alive || parent.uncertain || !self.alive || self.uncertain || String(parent.startTicks) !== String(owner.supervisorStartTicks)) {
    return { ok: false, code: parent.uncertain || self.uncertain ? "IDENTITY_UNCERTAIN" : "LIVE_HOME_LOCKED", locked: true, uncertain: true, spawned: false, processTouched: false, liveProcessTouched: false };
  }
  const unnamed = !owner.pid;
  const namedUs = owner.pid && String(owner.pid) === String(self.pid) && String(owner.startTicks) === String(self.startTicks);
  if (!unnamed && !namedUs) return { ok: false, code: "RUNNER_STILL_ALIVE", locked: true, spawned: false, processTouched: false, liveProcessTouched: false };
  return { ok: true, code: "SLOT_DELEGATED", release: "delegated", identity: self, processTouched: false, liveProcessTouched: false };
}

function admitRunner(home, grant) {
  const root = path.resolve(home || "");
  if (grant && grant.delegated === true) return admitDelegated(root);
  const recovery = recoveryStatus(root);
  if (!recovery.ok) return { ...recovery, spawned: false };
  const self = readProcIdentity(process.pid);
  if (!self.alive || self.uncertain || self.startTicks == null) {
    return { ok: false, code: "IDENTITY_UNCERTAIN", locked: true, uncertain: true, spawned: false, processTouched: false, liveProcessTouched: false };
  }
  const opened = openRunnerSlot(root);
  if (opened.ok) {
    const committed = commitRunnerIdentity(root, self);
    if (!committed.ok) {
      abortOwnClaim(root);
      return { ok: false, code: committed.code || "IDENTITY_UNCERTAIN", locked: true, uncertain: true, spawned: false, processTouched: false, liveProcessTouched: false };
    }
    return { ok: true, code: "SLOT_ACQUIRED", release: "owned", identity: self, processTouched: false, liveProcessTouched: false };
  }
  const slot = readSlot(root);
  if (!slot.ok) {
    return { ok: false, code: slot.code || "SLOT_UNCERTAIN", locked: true, uncertain: true, spawned: false, processTouched: false, liveProcessTouched: false };
  }
  const owner = slot.owner;
  if (owner.pid && String(owner.pid) === String(self.pid) && String(owner.startTicks) === String(self.startTicks)) {
    return { ok: true, code: "SLOT_OWNED", release: "owned", identity: self, processTouched: false, liveProcessTouched: false };
  }
  if (Number(owner.supervisorPid) === Number(process.ppid)) {
    const parent = readProcIdentity(process.ppid);
    const parentMatches = parent.alive && !parent.uncertain && String(parent.startTicks) === String(owner.supervisorStartTicks);
    const unnamed = !owner.pid;
    const namedUs = owner.pid && String(owner.pid) === String(self.pid) && String(owner.startTicks) === String(self.startTicks);
    if (parentMatches && (unnamed || namedUs)) {
      return { ok: true, code: "SLOT_DELEGATED", release: "delegated", identity: self, processTouched: false, liveProcessTouched: false };
    }
    return { ok: false, code: parent.uncertain ? "IDENTITY_UNCERTAIN" : "RUNNER_STILL_ALIVE", locked: true, uncertain: parent.uncertain === true, spawned: false, processTouched: false, liveProcessTouched: false };
  }
  if (owner.pid) {
    const proof = proveRunnerEnded(owner);
    if (!proof.ended) return { ok: false, code: proof.code || "RUNNER_STILL_ALIVE", locked: true, uncertain: proof.uncertain === true, spawned: false, processTouched: false, liveProcessTouched: false };
  }
  return { ok: false, code: opened.code || "SLOT_UNCERTAIN", locked: true, uncertain: opened.uncertain === true, spawned: false, processTouched: false, liveProcessTouched: false };
}

function releaseOwnedSlot(home, grant) {
  if (isLiveHome(home) && !allowLiveSlot(home, grant)) return { ok: false, code: "LIVE_HOME_LOCKED", processTouched: false, liveProcessTouched: false };
  const slot = readSlot(home);
  if (!slot.ok) return { ok: false, code: slot.code || "SLOT_UNCERTAIN", uncertain: true, processTouched: false, liveProcessTouched: false };
  const self = readProcIdentity(process.pid);
  const owner = slot.owner;
  if (!self.alive || String(owner.pid) !== String(self.pid) || String(owner.startTicks) !== String(self.startTicks)) {
    return { ok: false, code: "SLOT_NOT_OWNED", processTouched: false, liveProcessTouched: false };
  }
  return retireRaw(home, slot.raw);
}

function lockRecovery(home, code) {
  if (!home || isLiveHome(home)) return { ok: false, code: "LIVE_HOME_LOCKED", locked: true, processTouched: false, liveProcessTouched: false };
  const body = { at: new Date().toISOString(), code: code || "RECOVERY_LOCKED", locked: true, cutoverAllowed: false, memoryRestored: false };
  fs.mkdirSync(path.resolve(home), { recursive: true });
  fs.writeFileSync(recoveryFile(home), `${JSON.stringify(body)}\n`);
  return { ok: true, code: "RECOVERY_LOCKED", locked: true, processTouched: false, liveProcessTouched: false };
}

function sendOwnedSignal(expected, signal, helperPath) {
  const helper = helperPath || PIDFD_HELPER;
  if (process.platform !== "linux" || !helper || !fs.existsSync(helper)) {
    return { ok: false, code: "PIDFD_UNAVAILABLE", signal: null, ended: false, processTouched: false, liveProcessTouched: false };
  }
  let result;
  try {
    result = spawnSync(helper, ["send", String(expected.pid), String(expected.startTicks), signal], {
      encoding: "utf8",
      timeout: 3000,
    });
  } catch (error) {
    return { ok: false, code: "PIDFD_UNAVAILABLE", signal: null, ended: false, processTouched: false, liveProcessTouched: false };
  }
  let parsed = null;
  try {
    const lines = String(result.stdout || "").trim().split("\n").filter(Boolean);
    parsed = lines.length ? JSON.parse(lines[lines.length - 1]) : null;
  } catch (error) {
    parsed = null;
  }
  if (!parsed || parsed.ok !== true) {
    return {
      ok: false,
      code: (parsed && parsed.code) || "PIDFD_UNAVAILABLE",
      signal: null,
      ended: false,
      processTouched: false,
      liveProcessTouched: false,
    };
  }
  return {
    ok: true,
    code: parsed.code,
    signal: parsed.signal || null,
    ended: parsed.code === "ALREADY_ENDED",
    pid: Number(expected.pid),
    processTouched: false,
    liveProcessTouched: false,
  };
}

function signalOwnedProcess(expected, signal, options = {}) {
  if (signal !== "SIGTERM" && signal !== "SIGKILL") return { ok: false, code: "SIGNAL_REFUSED", signal: null, processTouched: false, liveProcessTouched: false };
  const proof = proveRunnerEnded(expected);
  if (proof.code === "LIVE_PID_FORBIDDEN" || proof.code === "IDENTITY_REQUIRED" || proof.uncertain) {
    return { ok: false, code: proof.code, signal: null, ended: false, processTouched: false, liveProcessTouched: false };
  }
  if (proof.ended) return { ok: true, code: proof.code, signal: null, ended: true, processTouched: false, liveProcessTouched: false };
  const again = readProcIdentity(expected.pid);
  if (!again || again.uncertain || again.live) {
    return { ok: false, code: (again && again.code) || "IDENTITY_UNCERTAIN", signal: null, ended: false, processTouched: false, liveProcessTouched: false };
  }
  if (!again.alive) return { ok: true, code: again.zombie ? "RUNNER_ZOMBIE" : "ALREADY_ENDED", signal: null, ended: true, processTouched: false, liveProcessTouched: false };
  if (String(again.startTicks) !== String(expected.startTicks)) {
    return { ok: false, code: "PID_REUSED", signal: null, ended: false, processTouched: false, liveProcessTouched: false };
  }
  return sendOwnedSignal(expected, signal, options.helperPath);
}

function whenReaped(pid, timeoutMs = 1000) {
  const numeric = Number(pid);
  return new Promise((resolve) => {
    const started = Date.now();
    const timer = setInterval(() => {
      if (!Number.isInteger(numeric) || numeric <= 1 || isLivePid(numeric)) {
        clearInterval(timer);
        resolve({ reaped: false, code: isLivePid(numeric) ? "LIVE_PID_FORBIDDEN" : "IDENTITY_REQUIRED" });
        return;
      }
      if (!fs.existsSync(`/proc/${numeric}`)) {
        clearInterval(timer);
        resolve({ reaped: true, code: "REAPED" });
        return;
      }
      if (Date.now() - started >= timeoutMs) {
        clearInterval(timer);
        resolve({ reaped: false, code: "REAP_TIMEOUT", state: processState(numeric) });
      }
    }, 15);
  });
}

function waitUntilEnded(expected, timeoutMs) {
  const deadline = Date.now() + Math.max(0, timeoutMs || 0);
  let proof = proveRunnerEnded(expected);
  while (!proof.ended && !proof.uncertain && Date.now() < deadline) {
    sleepMs(20);
    proof = proveRunnerEnded(expected);
  }
  return proof;
}

function recordStop(home, expected, result) {
  if (!home || isLiveHome(home)) return;
  const { appendSecure } = require("./auditLog");
  appendSecure(home, "shutdown-audit.jsonl", {
    operation: "PROCESS_STOP",
    result: result.code,
    signal: result.signal || null,
    ended: result.ended === true,
    runnerPid: expected && expected.pid,
    startTicks: expected && expected.startTicks ? String(expected.startTicks) : null,
  });
}

function stopOwnedProcess(expected, { termWaitMs = 400, lastResort = true, lastResortWaitMs = 400, home = null } = {}) {
  const term = signalOwnedProcess(expected, "SIGTERM");
  if (!term.ok) return { ...term, locked: true, spawned: false, lastResort: false };
  let proof = term.ended ? term : waitUntilEnded(expected, termWaitMs);
  if (proof.ended) {
    const stopped = { ok: true, code: "STOPPED", signal: term.signal, ended: true, lastResort: false, locked: false, spawned: false, processTouched: false, liveProcessTouched: false };
    recordStop(home, expected, stopped);
    return stopped;
  }
  if (proof.uncertain || !lastResort) {
    const incomplete = { ok: false, code: proof.uncertain ? proof.code : "STOP_INCOMPLETE", ended: false, locked: true, signal: "SIGTERM", spawned: false, processTouched: false, liveProcessTouched: false };
    recordStop(home, expected, incomplete);
    return incomplete;
  }
  const killed = signalOwnedProcess(expected, "SIGKILL");
  if (!killed.ok) {
    const refused = { ...killed, locked: true, spawned: false, lastResort: true };
    recordStop(home, expected, refused);
    return refused;
  }
  proof = killed.ended ? killed : waitUntilEnded(expected, lastResortWaitMs);
  if (!proof.ended) {
    const unconfirmed = { ok: false, code: proof.uncertain ? proof.code : "STOP_UNCONFIRMED", ended: false, locked: true, signal: "SIGKILL", spawned: false, processTouched: false, liveProcessTouched: false };
    recordStop(home, expected, unconfirmed);
    return unconfirmed;
  }
  const resorted = { ok: true, code: "LAST_RESORT", signal: "SIGKILL", ended: true, lastResort: true, locked: false, spawned: false, processTouched: false, liveProcessTouched: false };
  recordStop(home, expected, resorted);
  return resorted;
}

module.exports = {
  readProcIdentity,
  proveRunnerEnded,
  readSlot,
  releaseIfEnded,
  openRunnerSlot,
  recoveryStatus,
  admitRunner,
  releaseOwnedSlot,
  attachChild,
  abortOwnClaim,
  lockRecovery,
  signalOwnedProcess,
  waitUntilEnded,
  whenReaped,
  stopOwnedProcess,
};
