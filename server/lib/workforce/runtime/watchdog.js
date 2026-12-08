"use strict";

const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");
const { backoffMs, deadlineReached } = require("./policy");

function readHeartbeat(home) {
  const file = path.join(home, "heartbeat.json");
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function planDone(home) {
  const file = path.join(home, "journal.jsonl");
  if (!fs.existsSync(file)) return false;
  return fs.readFileSync(file, "utf8").includes('"event":"PLAN_DONE"');
}

function supervise({
  home,
  cliPath,
  staleMs = 1000,
  maxGenerations = 4,
  env = {},
  pollMs = 50,
} = {}) {
  const generations = [];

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
      const timer = setInterval(() => {
        const beat = readHeartbeat(home);
        if (!beat || beat.pid !== child.pid) return;
        if (Date.now() - beat.at > staleMs) child.kill("SIGKILL");
      }, pollMs);
      child.once("exit", (code, signal) => {
        clearInterval(timer);
        resolve({ code, signal, stdout, stderr });
      });
    });
  }

  async function loop() {
    for (let generation = 1; generation <= maxGenerations; generation += 1) {
      const child = spawn(process.execPath, [cliPath, "run", home], {
        env: { ...process.env, ...env },
        stdio: ["ignore", "pipe", "pipe"],
      });
      const exit = await waitForChild(child);
      generations.push({ generation, pid: child.pid, ...exit });
      if (planDone(home)) return { ok: true, generations, catalogWrite: false };
    }
    return { ok: false, code: "RESTART_LIMIT", generations, catalogWrite: false };
  }

  return loop();
}

function processAlive(pid) {
  if (!pid) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error && error.code === "EPERM";
  }
}

function staleAction({ heartAt, now, staleMs, graceMs, staleSince, pidAlive }) {
  if (!pidAlive) return { kill: true, staleSince: null, reason: "PID_DEAD" };
  if (now - heartAt <= staleMs) return { kill: false, staleSince: null, reason: "FRESH" };
  if (staleSince == null) return { kill: false, staleSince: now, reason: "GRACE" };
  if (now - staleSince >= graceMs) return { kill: true, staleSince, reason: "STALE" };
  return { kill: false, staleSince, reason: "GRACE" };
}

function journalHas(home, eventName) {
  const file = path.join(home, "journal.jsonl");
  if (!fs.existsSync(file)) return false;
  return fs.readFileSync(file, "utf8").includes(`"event":"${eventName}"`);
}

function writeService(home, body) {
  fs.mkdirSync(home, { recursive: true });
  fs.writeFileSync(path.join(home, "service.json"), `${JSON.stringify(body, null, 2)}\n`);
}

function appendError(home, row) {
  fs.mkdirSync(home, { recursive: true });
  fs.appendFileSync(path.join(home, "errors.jsonl"), `${JSON.stringify(row)}\n`);
}

function superviseUntil({
  home,
  cliPath,
  deadlineAt,
  staleMs = 120_000,
  pollMs = 1000,
  env = {},
  maxCrashes = 500,
  steadyMs = 30_000,
  spawnImpl = spawn,
  sleepImpl = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  now = () => Date.now(),
} = {}) {
  const root = path.resolve(home);
  const generations = [];
  let crashes = 0;
  const serviceStartedAt = new Date(now()).toISOString();

  function beat(phase, runnerPid) {
    const body = { pid: process.pid, at: now(), phase, runnerPid: runnerPid || null, crashes };
    fs.mkdirSync(root, { recursive: true });
    fs.writeFileSync(path.join(root, "watchdog-heartbeat.json"), `${JSON.stringify(body)}\n`);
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
      let staleSince = null;
      const timer = setInterval(() => {
        const heart = readHeartbeat(root);
        beat("WATCHING", heart?.pid || child.pid);
        if (!heart || heart.pid !== child.pid) return;
        const decision = staleAction({
          heartAt: heart.at,
          now: now(),
          staleMs,
          graceMs: staleMs,
          staleSince,
          pidAlive: processAlive(child.pid),
        });
        staleSince = decision.staleSince;
        if (decision.kill) child.kill("SIGKILL");
      }, pollMs);
      child.once("exit", (code, signal) => {
        clearInterval(timer);
        resolve({ code, signal, stdout, stderr });
      });
    });
  }

  async function loop() {
    fs.mkdirSync(root, { recursive: true });
    while (!deadlineReached(now(), deadlineAt)) {
      if (journalHas(root, "DEADLINE_REACHED")) break;
      const startedAt = new Date(now()).toISOString();
      const child = spawnImpl(process.execPath, [cliPath, "run", root], {
        env: { ...process.env, ...env },
        stdio: ["ignore", "pipe", "pipe"],
      });
      beat("RUNNER_SPAWNED", child.pid);
      const exit = await waitForChild(child);
      generations.push({ pid: child.pid, startedAt, ...exit });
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

module.exports = { supervise, superviseUntil, readHeartbeat, planDone, staleAction, processAlive };
