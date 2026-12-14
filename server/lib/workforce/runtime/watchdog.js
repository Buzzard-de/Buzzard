"use strict";

const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");
const { backoffMs, deadlineReached } = require("./policy");
const { LIVE_HOME } = require("./autonomyBridge");
const { loadedBuild } = require("./buildInfo");
const { isLivePid } = require("./homeLock");
const { openRunnerSlot, attachChild, abortOwnClaim, releaseIfEnded, signalOwnedProcess, lockRecovery, readSlot, readProcIdentity } = require("./runnerSlot");
const { appendSecure } = require("./auditLog");
const { redactValue, appendRedactedLine } = require("./redact");
const { consumeLiveCutoverPermit } = require("./liveCutover");

function guardLive(home, permitPath, liveHome) {
  const root = path.resolve(home || "");
  const boundary = path.resolve(liveHome || LIVE_HOME);
  if (root !== boundary) return { ok: true, home: root, grant: null, grantPath: null };
  if (!permitPath) return { ok: false, code: "LIVE_HOME_LOCKED", backupVerified: false };
  const consumed = consumeLiveCutoverPermit({ permitPath, home: root });
  if (!consumed.ok) return { ok: false, code: consumed.code, backupVerified: consumed.backupVerified === true };
  return { ok: true, home: root, grant: consumed.grant, grantPath: consumed.grantPath, backupVerified: true };
}

function childEnv(env, grantPath) {
  const next = { ...process.env, ...env };
  delete next.BUZZARD_LIVE_CUTOVER_PERMIT;
  if (grantPath) next.BUZZARD_LIVE_CUTOVER_GRANT = grantPath;
  else delete next.BUZZARD_LIVE_CUTOVER_GRANT;
  return next;
}

function readHeartbeat(home) {
  const file = path.join(home, "heartbeat.json");
  if (!fs.existsSync(file)) return null;
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (error) {
    return null;
  }
}

function planDone(home) {
  const file = path.join(home, "journal.jsonl");
  if (!fs.existsSync(file)) return false;
  return fs.readFileSync(file, "utf8").includes('"event":"PLAN_DONE"');
}

function pidExists(pid) {
  const numeric = Number(pid);
  if (!Number.isInteger(numeric) || numeric <= 0) return false;
  return fs.existsSync(`/proc/${numeric}/status`);
}

function claimChild(state) {
  if (state && state.child && state.child.exited !== true && state.child.exitCode == null) {
    return { ok: false, code: "RUNNER_ALREADY_RUNNING", catalogWrite: false };
  }
  return { ok: true, catalogWrite: false };
}

function supervise({
  home,
  cliPath,
  staleMs = 1000,
  graceMs = null,
  lastResortMs = null,
  maxGenerations = 4,
  env = {},
  pollMs = 50,
  permitPath = null,
  liveHome = null,
} = {}) {
  const guard = guardLive(home, permitPath, liveHome);
  if (!guard.ok) return Promise.resolve({ ok: false, code: guard.code, generations: [], catalogWrite: false, processTouched: false, liveProcessTouched: false, cutoverAllowed: false, backupVerified: guard.backupVerified === true });
  const generations = [];
  const state = { child: null };

  function waitForChild(child) {
    return new Promise((resolve) => {
      let stdout = "";
      let stderr = "";
      child.stdout.on("data", (chunk) => {
        stdout += chunk;
      });
      child.stderr.on("data", (chunk) => {
        stderr += chunk;
      });
      const stop = armStopWatch({ home, child, staleMs, graceMs: graceMs ?? staleMs, lastResortMs: lastResortMs ?? staleMs, pollMs });
      child.once("exit", (code, signal) => {
        stop();
        child.exited = true;
        resolve({ code, signal, stdout, stderr });
      });
    });
  }

  async function loop() {
    for (let generation = 1; generation <= maxGenerations; generation += 1) {
      const claim = claimChild(state);
      if (!claim.ok) return { ok: false, code: claim.code, generations, catalogWrite: false, locked: true, spawned: false, processTouched: false };
      const opened = openRunnerSlot(home, guard.grant);
      if (!opened.ok) return { ok: false, code: opened.code, generations, catalogWrite: false, locked: true, spawned: false, processTouched: false, liveProcessTouched: false };
      let child;
      try {
        child = spawn(process.execPath, [cliPath, "run", home], {
          env: childEnv(env, guard.grantPath),
          stdio: ["ignore", "pipe", "pipe"],
        });
      } catch (error) {
        abortOwnClaim(home);
        lockRecovery(home, "RUNNER_START_FAILED");
        return { ok: false, code: "RUNNER_START_FAILED", generations, catalogWrite: false, locked: true, spawned: false, attempts: 1, processTouched: false, liveProcessTouched: false };
      }
      const attached = attachChild(home, child);
      if (attached.code === "LIVE_PID_FORBIDDEN" || attached.code === "IDENTITY_UNCERTAIN") {
        lockRecovery(home, attached.code);
        return { ok: false, code: attached.code, generations, catalogWrite: false, locked: true, spawned: false, processTouched: false, liveProcessTouched: false };
      }
      state.child = child;
      const exit = await waitForChild(child);
      state.child = null;
      generations.push({ generation, pid: child.pid, ...exit });
      const released = releaseIfEnded(home, guard.grant);
      if (!released.ok) return { ok: false, code: released.code, generations, catalogWrite: false, locked: true, spawned: false, processTouched: false, liveProcessTouched: false };
      if (planDone(home)) return { ok: true, generations, catalogWrite: false, locked: false, processTouched: false, liveProcessTouched: false };
    }
    return { ok: false, code: "RESTART_LIMIT", generations, catalogWrite: false };
  }

  return loop();
}

function processAlive(pid) {
  return pidExists(pid);
}

function staleAction({ heartAt, now, staleMs, graceMs, staleSince, pidAlive, stopRequestedAt = null, lastResortMs = null }) {
  const resortMs = Number.isFinite(lastResortMs) ? lastResortMs : graceMs;
  if (!pidAlive) return { kill: true, action: "NONE", staleSince: null, reason: "PID_DEAD" };
  if (now - heartAt <= staleMs) return { kill: false, action: "NONE", staleSince: null, reason: "FRESH" };
  if (staleSince == null) return { kill: false, action: "NONE", staleSince: now, reason: "GRACE" };
  if (now - staleSince < graceMs) return { kill: false, action: "NONE", staleSince, reason: "GRACE" };
  if (stopRequestedAt == null) return { kill: false, action: "REQUEST_STOP", staleSince, reason: "STALE" };
  if (now - stopRequestedAt < resortMs) return { kill: false, action: "WAIT_STOP", staleSince, reason: "STOP_REQUESTED" };
  return { kill: true, action: "LAST_RESORT", staleSince, reason: "LAST_RESORT" };
}

function appendSupervisorEvent(home, row) {
  return appendSecure(home, "supervisor-events.jsonl", { build: loadedBuild().version, ...row }, { alarm: true, alarmLimit: 8 });
}

function deliverStop(child, signal) {
  if (!child || child.pid == null || isLivePid(child.pid)) {
    return { ok: false, code: child && isLivePid(child.pid) ? "LIVE_PID_FORBIDDEN" : "IDENTITY_UNCERTAIN", signal: null, ended: false, liveProcessTouched: false };
  }
  if (child.startTicks == null || child.startTicks === "") {
    return { ok: false, code: "IDENTITY_UNCERTAIN", signal: null, ended: false, liveProcessTouched: false };
  }
  return signalOwnedProcess({ pid: child.pid, startTicks: child.startTicks }, signal);
}

function armStopWatch({ home, child, staleMs, graceMs, lastResortMs, pollMs, now = () => Date.now(), pidAliveImpl = null, log = null }) {
  let staleSince = null;
  let stopRequestedAt = null;
  let lastResortSent = false;
  const timer = setInterval(() => {
    const beat = readHeartbeat(home);
    if (!beat || beat.pid !== child.pid) return;
    const alive = pidAliveImpl ? pidAliveImpl(child.pid) : pidExists(child.pid);
    const decision = staleAction({
      heartAt: beat.at,
      now: now(),
      staleMs,
      graceMs,
      lastResortMs,
      staleSince,
      stopRequestedAt,
      pidAlive: alive,
    });
    staleSince = decision.staleSince;
    if (decision.action === "REQUEST_STOP" && stopRequestedAt == null) {
      stopRequestedAt = now();
      const row = { event: "GRACEFUL_STOP", pid: child.pid, signal: "SIGTERM" };
      if (log) log(row);
      else if (home) appendSupervisorEvent(home, row);
      deliverStop(child, "SIGTERM");
    } else if (decision.action === "LAST_RESORT" && !lastResortSent) {
      lastResortSent = true;
      const row = { event: "LAST_RESORT", pid: child.pid, signal: "SIGKILL" };
      if (log) log(row);
      else if (home) appendSupervisorEvent(home, row);
      deliverStop(child, "SIGKILL");
    }
  }, pollMs);
  return () => clearInterval(timer);
}

function journalHas(home, eventName) {
  const file = path.join(home, "journal.jsonl");
  if (!fs.existsSync(file)) return false;
  return fs.readFileSync(file, "utf8").includes(`"event":"${eventName}"`);
}

function writeService(home, body) {
  fs.mkdirSync(home, { recursive: true });
  fs.writeFileSync(path.join(home, "service.json"), `${JSON.stringify(redactValue(body), null, 2)}\n`);
}

function appendError(home, row) {
  fs.mkdirSync(home, { recursive: true });
  appendRedactedLine(path.join(home, "errors.jsonl"), row);
}

function superviseUntil({
  home,
  cliPath,
  deadlineAt,
  staleMs = 120_000,
  graceMs = null,
  lastResortMs = null,
  pollMs = 1000,
  env = {},
  maxCrashes = 500,
  failureLockAfter = 5,
  maxGenerations = Infinity,
  steadyMs = 30_000,
  permitPath = null,
  liveHome = null,
  spawnImpl = spawn,
  sleepImpl = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  now = () => Date.now(),
  pidAliveImpl = null,
} = {}) {
  const guard = guardLive(home, permitPath, liveHome);
  if (!guard.ok) return Promise.resolve({ ok: false, code: guard.code, generations: [], crashes: 0, catalogWrite: false, processTouched: false, liveProcessTouched: false, cutoverAllowed: false, backupVerified: guard.backupVerified === true });
  const root = guard.home;
  const generations = [];
  let crashes = 0;
  const serviceStartedAt = new Date(now()).toISOString();

  function beat(phase, runnerPid) {
    const body = { pid: process.pid, at: now(), phase, runnerPid: runnerPid || null, crashes };
    fs.mkdirSync(root, { recursive: true });
    fs.writeFileSync(path.join(root, "watchdog-heartbeat.json"), `${JSON.stringify(redactValue(body))}\n`);
    writeService(root, {
      role: "watchdog",
      pid: process.pid,
      startedAt: serviceStartedAt,
      deadlineAt: Number.isFinite(deadlineAt) ? new Date(deadlineAt).toISOString() : null,
      phase,
      runnerPid: runnerPid || null,
      generations: generations.length,
      crashes,
      catalogWrite: false,
      commercialStarted: false,
    });
  }

  const state = { child: null };

  function waitForChild(child) {
    return new Promise((resolve) => {
      let stdout = "";
      let stderr = "";
      if (child.stdout) {
        child.stdout.on("data", (chunk) => {
          stdout += chunk;
        });
      }
      if (child.stderr) {
        child.stderr.on("data", (chunk) => {
          stderr += chunk;
        });
      }
      const stop = armStopWatch({
        home: root,
        child,
        staleMs,
        graceMs: graceMs ?? staleMs,
        lastResortMs: lastResortMs ?? staleMs,
        pollMs,
        now,
        pidAliveImpl,
      });
      const beatTimer = setInterval(() => {
        const heart = readHeartbeat(root);
        beat("WATCHING", heart?.pid || child.pid);
      }, pollMs);
      child.once("exit", (code, signal) => {
        stop();
        clearInterval(beatTimer);
        child.exited = true;
        appendSupervisorEvent(root, { event: "RUNNER_EXIT", pid: child.pid, code, signal: signal || null });
        resolve({ code, signal, stdout, stderr });
      });
    });
  }

  async function loop() {
    fs.mkdirSync(root, { recursive: true });
    while (!deadlineReached(now(), deadlineAt)) {
      if (journalHas(root, "DEADLINE_REACHED")) break;
      if (generations.length >= maxGenerations) break;
      const claim = claimChild(state);
      if (!claim.ok) return { ok: false, code: claim.code, generations, crashes, catalogWrite: false, locked: true, spawned: false, processTouched: false };
      const opened = openRunnerSlot(root, guard.grant);
      if (!opened.ok) return { ok: false, code: opened.code, generations, crashes, catalogWrite: false, locked: true, spawned: false, processTouched: false, liveProcessTouched: false };
      const startedAt = new Date(now()).toISOString();
      let child;
      try {
        child = spawnImpl(process.execPath, [cliPath, "run", root], {
          env: childEnv(env, guard.grantPath),
          stdio: ["ignore", "pipe", "pipe"],
        });
      } catch (error) {
        abortOwnClaim(root);
        lockRecovery(root, "RUNNER_START_FAILED");
        return { ok: false, code: "RUNNER_START_FAILED", generations, crashes, catalogWrite: false, locked: true, spawned: false, attempts: 1, processTouched: false, liveProcessTouched: false };
      }
      const attached = attachChild(root, child);
      if (attached.code === "LIVE_PID_FORBIDDEN" || attached.code === "IDENTITY_UNCERTAIN") {
        lockRecovery(root, attached.code);
        return { ok: false, code: attached.code, generations, crashes, catalogWrite: false, locked: true, spawned: false, processTouched: false, liveProcessTouched: false };
      }
      state.child = child;
      beat("RUNNER_SPAWNED", child.pid);
      appendSupervisorEvent(root, { event: "RUNNER_SPAWNED", pid: child.pid, ppid: process.pid, cliPath, args: [cliPath, "run", root] });
      const exit = await waitForChild(child);
      state.child = null;
      generations.push({ pid: child.pid, startedAt, ...exit });
      const released = releaseIfEnded(root, guard.grant);
      if (!released.ok) return { ok: false, code: released.code, generations, crashes, catalogWrite: false, locked: true, spawned: false, processTouched: false, liveProcessTouched: false };
      if (journalHas(root, "DEADLINE_REACHED") || deadlineReached(now(), deadlineAt)) break;
      const crashed = exit.code !== 0 || Boolean(exit.signal);
      if (!crashed) {
        crashes = 0;
        await sleepImpl(steadyMs);
        continue;
      }
      crashes += 1;
      appendError(root, {
        at: new Date(now()).toISOString(),
        pid: child.pid,
        code: exit.code,
        signal: exit.signal,
        crashNumber: crashes,
        backoffMs: backoffMs(crashes),
      });
      beat("RESTART_WAIT", null);
      if (crashes >= maxCrashes) {
        return { ok: false, code: "RESTART_LIMIT", generations, crashes, catalogWrite: false };
      }
      if (crashes >= failureLockAfter) {
        lockRecovery(root, "START_FAILURE_LOCK");
        return { ok: false, code: "START_FAILURE_LOCK", locked: true, generations, crashes, catalogWrite: false, spawned: false, processTouched: false, liveProcessTouched: false };
      }
      await sleepImpl(backoffMs(crashes));
    }
    beat("STOPPED", null);
    return {
      ok: true,
      code: deadlineReached(now(), deadlineAt) || journalHas(root, "DEADLINE_REACHED") ? "DEADLINE_REACHED" : "STOPPED",
      generations,
      crashes,
      catalogWrite: false,
    };
  }

  return loop();
}

function attachWatch({
  home,
  deadlineAt,
  pollMs = 5000,
  maxBeats = Infinity,
  now = () => Date.now(),
  sleepImpl = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
} = {}) {
  const root = path.resolve(home || "");
  const slot = readSlot(root);
  if (!slot.ok || !slot.owner || !slot.owner.pid) {
    return Promise.resolve({ ok: false, code: slot.ok ? "RUNNER_NOT_ATTACHABLE" : (slot.code || "SLOT_UNREADABLE"), spawned: false, processTouched: false, liveProcessTouched: false, cutoverAllowed: false });
  }
  const owner = slot.owner;
  const identity = readProcIdentity(owner.pid);
  if (!identity.alive || identity.uncertain || String(identity.startTicks) !== String(owner.startTicks)) {
    return Promise.resolve({ ok: false, code: "RUNNER_NOT_ATTACHABLE", spawned: false, processTouched: false, liveProcessTouched: false, cutoverAllowed: false });
  }
  const startedAt = new Date(now()).toISOString();
  let beats = 0;

  function beat(phase, runnerPid) {
    const body = { pid: process.pid, at: now(), phase, runnerPid: runnerPid || null, crashes: 0, attached: true, spawned: false };
    fs.mkdirSync(root, { recursive: true });
    fs.writeFileSync(path.join(root, "watchdog-heartbeat.json"), `${JSON.stringify(redactValue(body))}\n`);
    writeService(root, {
      role: "watchdog",
      pid: process.pid,
      startedAt,
      deadlineAt: Number.isFinite(deadlineAt) ? new Date(deadlineAt).toISOString() : null,
      phase,
      runnerPid: runnerPid || null,
      generations: 0,
      crashes: 0,
      catalogWrite: false,
      commercialStarted: false,
      attached: true,
      spawned: false,
    });
  }

  async function loop() {
    while (beats < maxBeats && !deadlineReached(now(), deadlineAt)) {
      const current = readProcIdentity(owner.pid);
      const same = current.alive === true && current.uncertain !== true && String(current.startTicks) === String(owner.startTicks);
      beat(same ? "WATCHING" : "RUNNER_ABSENT", same ? owner.pid : null);
      beats += 1;
      if (!same) {
        return { ok: false, code: "RUNNER_ABSENT", spawned: false, beats, processTouched: false, liveProcessTouched: false, cutoverAllowed: false };
      }
      if (beats >= maxBeats || deadlineReached(now(), deadlineAt)) break;
      await sleepImpl(pollMs);
    }
    return { ok: true, code: "ATTACHED", spawned: false, beats, runnerPid: owner.pid, processTouched: false, liveProcessTouched: false, cutoverAllowed: false };
  }

  return loop();
}

module.exports = { supervise, superviseUntil, attachWatch, readHeartbeat, planDone, staleAction, processAlive, claimChild, pidExists, deliverStop, appendError };
