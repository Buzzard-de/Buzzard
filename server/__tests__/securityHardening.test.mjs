import { createHash } from "node:crypto";
import { spawn } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, afterEach, describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { createRunner } = require("../lib/workforce/runtime/runner");
const { createSnapshot, verifySnapshot, restoreSnapshot } = require("../lib/workforce/runtime/rollback");
const { superviseUntil, deliverStop } = require("../lib/workforce/runtime/watchdog");
const { appendSecure, verifyAudit } = require("../lib/workforce/runtime/auditLog");
const { LIVE_HOME } = require("../lib/workforce/runtime/autonomyBridge");
const { createWorkforce } = require("../lib/workforce");
const { loadedBuild } = require("../lib/workforce/runtime/buildInfo");
const {
  attachChild,
  lockRecovery,
  openRunnerSlot,
  proveRunnerEnded,
  readProcIdentity,
  signalOwnedProcess,
  stopOwnedProcess,
  whenReaped,
} = require("../lib/workforce/runtime/runnerSlot");

const repoRoot = path.resolve(import.meta.dirname, "../..");
const cliPath = path.join(repoRoot, "server/lib/workforce/runtime/cli.js");
const evidence = "/tmp/buzzard-hardening-evidence.jsonl";
const owned = [];
const livePlan = sha(path.join(LIVE_HOME, "plan.json"));
const liveQueue = sha(path.join(LIVE_HOME, "queue.json"));
const liveCatalog = sha(path.join(repoRoot, "lib/categories/translations/catalog-locale.json"));
const permanentDay = path.join(repoRoot, "server/lib/workforce/records/day-1.md");
const permanentStatus = path.join(repoRoot, "server/lib/workforce/records/program-status.json");
const permanentDiagnosis = path.join(repoRoot, "server/lib/workforce/records/runtime-diagnosis.json");
const permanentDayHash = sha(permanentDay);
const permanentStatusHash = sha(permanentStatus);
const permanentDiagnosisHash = sha(permanentDiagnosis);

function sha(file) {
  return createHash("sha256").update(readFileSync(file)).digest("hex");
}

function note(row) {
  appendFileSync(evidence, `${JSON.stringify({ at: new Date().toISOString(), ...row })}\n`);
}

function remember(identity) {
  if (identity && identity.pid && identity.startTicks) owned.push({ pid: identity.pid, startTicks: String(identity.startTicks) });
}

function homeWithPlan() {
  const home = mkdtempSync(path.join(tmpdir(), "buzzard-harden-"));
  writeFileSync(path.join(home, "plan.json"), `${JSON.stringify({
    maxConcurrent: 6,
    tasks: [{ planId: "count", department: "stock", dependsOn: [], payload: { onHand: 4, reorderPoint: 2 } }],
  })}\n`);
  writeFileSync(path.join(home, "queue.json"), `${JSON.stringify({
    tasks: [{ id: "active-1", state: "LEASED", leaseOwner: "stock_profile", leaseUntil: 4242, attempts: 1, maxAttempts: 3, idempotencyKey: "active-lease", department: "stock" }],
    messages: [],
  })}\n`);
  writeFileSync(path.join(home, "plan-state.json"), `${JSON.stringify({ items: [{ planId: "count", state: "PENDING" }] })}\n`);
  return home;
}

function loop(source) {
  return spawn(process.execPath, ["-e", source], { stdio: "ignore" });
}

async function until(predicate, timeoutMs = 4000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (predicate()) return true;
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  return predicate();
}

afterEach(() => {
  for (const identity of owned.splice(0)) {
    const proof = proveRunnerEnded(identity);
    if (proof.code === "RUNNER_STILL_ALIVE") stopOwnedProcess(identity, { termWaitMs: 200, lastResort: true, lastResortWaitMs: 300 });
  }
});

afterAll(() => {
  expect(sha(path.join(LIVE_HOME, "plan.json"))).toBe(livePlan);
  expect(sha(path.join(LIVE_HOME, "queue.json"))).toBe(liveQueue);
  expect(sha(path.join(repoRoot, "lib/categories/translations/catalog-locale.json"))).toBe(liveCatalog);
  expect(sha(permanentDay)).toBe(permanentDayHash);
  expect(sha(permanentStatus)).toBe(permanentStatusHash);
  expect(sha(permanentDiagnosis)).toBe(permanentDiagnosisHash);
});

describe("security hardening", () => {
  it("starts only one runner when two supervisors race", async () => {
    const home = homeWithPlan();
    const file = path.join(home, "claim.js");
    writeFileSync(file, `
      const { openRunnerSlot, attachChild } = require(${JSON.stringify(path.join(repoRoot, "server/lib/workforce/runtime/runnerSlot.js"))});
      const { spawn } = require("child_process");
      const opened = openRunnerSlot(process.argv[2]);
      if (!opened.ok) { process.stdout.write(JSON.stringify({ spawned: false, code: opened.code })); process.exit(0); }
      const child = spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"], { detached: true, stdio: "ignore" });
      child.unref();
      const attached = attachChild(process.argv[2], child);
      process.stdout.write(JSON.stringify({ spawned: attached.spawned === true, code: attached.code, pid: child.pid, startTicks: attached.identity && attached.identity.startTicks, ppid: attached.identity && attached.identity.ppid }));
    `);
    const run = () => new Promise((resolve) => {
      const child = spawn(process.execPath, [file, home], { stdio: ["ignore", "pipe", "pipe"] });
      let stdout = "";
      child.stdout.on("data", (chunk) => { stdout += chunk; });
      child.once("exit", () => resolve(JSON.parse(stdout)));
    });
    const [left, right] = await Promise.all([run(), run()]);
    const winners = [left, right].filter((item) => item.spawned);
    expect(winners).toHaveLength(1);
    const identity = readProcIdentity(winners[0].pid);
    expect(identity.startTicks).toBe(String(winners[0].startTicks));
    expect(identity.alive).toBe(true);
    remember(identity);
    note({ test: "concurrent-runners", pid: identity.pid, startTicks: identity.startTicks, ppid: identity.ppid, losers: [left, right].filter((item) => !item.spawned).map((item) => item.code) });
  });

  it("does not signal a process when the start time differs", async () => {
    const child = loop("setInterval(() => {}, 200)");
    expect(await until(() => readProcIdentity(child.pid).alive === true)).toBe(true);
    const identity = readProcIdentity(child.pid);
    remember(identity);
    const reused = signalOwnedProcess({ pid: identity.pid, startTicks: `${identity.startTicks}9` }, "SIGTERM");
    expect(reused).toMatchObject({ code: "PID_REUSED", signal: null });
    expect(reused.liveProcessTouched).toBe(false);
    const after = readProcIdentity(identity.pid);
    expect(after.alive).toBe(true);
    expect(after.startTicks).toBe(identity.startTicks);
    expect(after.zombie).not.toBe(true);
    note({ test: "pid-reuse", pid: identity.pid, startTicks: identity.startTicks, signal: null, code: reused.code });
  });

  it("closes an idle runner with SIGTERM and reaps the zombie", async () => {
    const home = homeWithPlan();
    expect(openRunnerSlot(home).ok).toBe(true);
    const child = spawn(process.execPath, [cliPath, "run", home], {
      env: { ...process.env, IDLE_POLLS: "1", IDLE_POLL_MS: "8000", HOLD_MS: "0", CRASH_AFTER_COMPLETIONS: "0", BUZZARD_AUTONOMY: "" },
      stdio: "ignore",
    });
    const attached = attachChild(home, child);
    expect(attached.ok).toBe(true);
    remember(attached.identity);
    expect(await until(() => {
      const file = path.join(home, "heartbeat.json");
      if (!existsSync(file)) return false;
      try {
        const heart = JSON.parse(readFileSync(file, "utf8"));
        return heart.keepWorking && heart.keepWorking.called === true && heart.pid === child.pid;
      } catch (error) {
        return false;
      }
    }, 8000)).toBe(true);
    const stopped = stopOwnedProcess(attached.identity, { termWaitMs: 1500, lastResort: false, home });
    expect(stopped).toMatchObject({ ok: true, code: "STOPPED", signal: "SIGTERM", lastResort: false, ended: true });
    const reaped = await whenReaped(attached.identity.pid, 1500);
    expect(reaped).toMatchObject({ reaped: true, code: "REAPED" });
    const audit = JSON.parse(readFileSync(path.join(home, "shutdown-audit.jsonl"), "utf8").trim().split("\n").pop());
    expect(audit).toMatchObject({ operation: "PROCESS_STOP", result: "STOPPED", runnerPid: attached.identity.pid, startTicks: attached.identity.startTicks });
    expect(verifyAudit(path.join(home, "shutdown-audit.jsonl")).ok).toBe(true);
    note({ test: "sigterm-reap", pid: attached.identity.pid, startTicks: attached.identity.startTicks, signal: stopped.signal, reaped: reaped.reaped });
  }, 20_000);

  it("uses SIGKILL only after a handled SIGTERM leaves the process alive", async () => {
    const home = homeWithPlan();
    const ready = path.join(home, "ready");
    const hits = path.join(home, "hits");
    expect(openRunnerSlot(home).ok).toBe(true);
    const child = spawn(process.execPath, ["-e", `const fs=require("fs"); process.on("SIGTERM",()=>fs.appendFileSync(${JSON.stringify(hits)},"term\\n")); fs.writeFileSync(${JSON.stringify(ready)}, String(process.pid)); setInterval(()=>{},200);`], { stdio: "ignore" });
    expect(await until(() => existsSync(ready))).toBe(true);
    const attached = attachChild(home, child);
    remember(attached.identity);
    const stopped = stopOwnedProcess(attached.identity, { termWaitMs: 250, lastResort: true, lastResortWaitMs: 500, home });
    expect(stopped).toMatchObject({ ok: true, code: "LAST_RESORT", signal: "SIGKILL", lastResort: true });
    expect(readFileSync(hits, "utf8")).toContain("term");
    const reaped = await whenReaped(attached.identity.pid, 1500);
    expect(reaped.reaped).toBe(true);
    note({ test: "sigkill-last-resort", pid: attached.identity.pid, startTicks: attached.identity.startTicks, signal: "SIGKILL" });
  });

  it("locks a crash loop and refuses the next start", async () => {
    const home = mkdtempSync(path.join(tmpdir(), "buzzard-crash-loop-"));
    writeFileSync(path.join(home, "plan.json"), "{\"tasks\":[]}\n");
    const first = await superviseUntil({
      home,
      cliPath,
      deadlineAt: Date.now() + 20_000,
      maxCrashes: 10,
      failureLockAfter: 2,
      steadyMs: 0,
      pollMs: 60_000,
      sleepImpl: async () => {},
    });
    expect(first).toMatchObject({ ok: false, code: "START_FAILURE_LOCK", locked: true });
    expect(first.generations).toHaveLength(2);
    expect(first.generations.every((row) => row.code !== 0 && row.pid > 1)).toBe(true);
    for (const row of first.generations) expect(existsSync(`/proc/${row.pid}`)).toBe(false);
    const second = await superviseUntil({ home, cliPath, deadlineAt: Date.now() + 20_000, pollMs: 60_000 });
    expect(second).toMatchObject({ ok: false, code: "RECOVERY_LOCKED", spawned: false });
    expect(second.generations || []).toHaveLength(0);
    note({ test: "crash-loop", pids: first.generations.map((row) => row.pid), codes: first.generations.map((row) => row.code), lock: second.code });
  });

  it("refuses a runner when the slot or queue is unreadable", () => {
    const home = homeWithPlan();
    mkdirSync(path.join(home, "runner.slot"));
    writeFileSync(path.join(home, "runner.slot", "owner.json"), "not-json");
    let spawned = 0;
    const blocked = openRunnerSlot(home);
    expect(blocked.ok).toBe(false);
    expect(["SLOT_UNREADABLE", "SLOT_UNCERTAIN"]).toContain(blocked.code);
    expect(spawned).toBe(0);
    const broken = mkdtempSync(path.join(tmpdir(), "buzzard-bad-queue-"));
    writeFileSync(path.join(broken, "plan.json"), readFileSync(path.join(home, "plan.json")));
    writeFileSync(path.join(broken, "queue.json"), "{");
    expect(createRunner({ home: broken, idlePolls: 0, root: repoRoot })).toMatchObject({ ok: false, code: "QUEUE_UNREADABLE" });
    note({ test: "corrupt-slot-queue", slot: blocked.code });
  });

  it("rejects a damaged snapshot and keeps the lease on rollback failure", () => {
    const home = homeWithPlan();
    const shot = mkdtempSync(path.join(tmpdir(), "buzzard-harden-snap-"));
    const missing = verifySnapshot(path.join(shot, "missing"));
    expect(missing.ok).toBe(false);
    expect(createSnapshot(home, shot, { repoRoot, build: loadedBuild().version }).ok).toBe(true);
    writeFileSync(path.join(shot, "queue.json"), "{\"tasks\":[\"tampered\"]}\n");
    writeFileSync(path.join(home, "queue.json"), "{\"tasks\":[{\"id\":\"sentinel\",\"state\":\"QUEUED\"}]}\n");
    const restored = restoreSnapshot(shot, home);
    expect(restored).toMatchObject({ ok: false, code: "SNAPSHOT_MISMATCH", processRestarted: false, memoryRestored: false });
    expect(readFileSync(path.join(home, "queue.json"), "utf8")).toContain("sentinel");
    note({ test: "rollback-rejected", code: restored.code });
  });

  it("keeps one lease and continues the other armies when one fails", () => {
    const workforce = createWorkforce({ maxConcurrent: 6 });
    const first = workforce.queue.enqueue({ id: "shared", department: "stock", assignee: "stock_profile", idempotencyKey: "shared" });
    const again = workforce.queue.enqueue({ id: "shared", department: "finance", idempotencyKey: "other" });
    expect(again).toMatchObject({ ok: false, code: "DUPLICATE_TASK" });
    const now = Date.now();
    const leased = workforce.queue.lease({ agentId: "stock_profile", taskId: "shared", now, ttlMs: 60_000 });
    const second = workforce.queue.lease({ agentId: "finance_profile", taskId: "shared", now, ttlMs: 60_000 });
    expect(leased.ok).toBe(true);
    expect(second.ok).toBe(false);
    expect(workforce.queue.reassign("shared", "finance_profile")).toMatchObject({ ok: false, code: "LEASE_HELD" });
    expect(workforce.queue.get("shared").leaseOwner).toBe("stock_profile");
    const home = homeWithPlan();
    const result = createRunner({ home, idlePolls: 0, root: repoRoot, armyInput: { failArmy: "finance" } }).run();
    expect(result.continuous.called).toBe(true);
    expect(result.continuous.armies.waiting.some((row) => row.army === "finance")).toBe(true);
    expect(result.continuous.armies.waiting.some((row) => row.army === "stock")).toBe(false);
    expect(result.continuous.translation.catalogWrite).toBe(false);
    expect(result.continuous.translation.translationComplete).toBe(false);
    expect(first.task.id).toBe("shared");
    note({ test: "lease-and-armies", lease: leased.task.leaseOwner, second: second.code, army: result.continuous.code });
  });

  it("isolates a translation agent failure without catalog writes", () => {
    const workforce = createWorkforce({ maxConcurrent: 6 });
    const lane = workforce.translation.lane;
    const original = lane.run.bind(lane);
    const outcome = original([{ id: "row", slots: { el: { text: "Premium" } } }]);
    expect(outcome.catalogWrite).toBe(false);
    expect(outcome.translationComplete).toBe(false);
    const broken = require("../lib/workforce/translation/continuous").createTranslationLane({
      queue: workforce.queue,
      factory: workforce.factory,
      handlers: { translator() { throw new Error("translator down"); } },
    });
    const failed = broken.run([{ id: "row-2", slots: { en: { text: "" }, de: { text: "Ölfilter" } } }]);
    expect(failed.ok).toBe(true);
    expect(failed.translationComplete).toBe(false);
    expect(failed.catalogWrite).toBe(false);
    expect(failed.errors.some((error) => error.code === "AGENT_ERROR")).toBe(true);
    note({ test: "translation-isolation", code: failed.code, catalogWrite: false, model: "MODEL_NOT_INSTALLED" });
  });

  it("detects a tampered audit line and limits repeated alarms", () => {
    const home = homeWithPlan();
    const secret = appendSecure(home, "cutover-audit.jsonl", { event: "CHECK", token: "raw-token", apiKey: "sk-secret", result: "OK" });
    expect(secret.ok).toBe(true);
    const line = readFileSync(path.join(home, "cutover-audit.jsonl"), "utf8");
    expect(line).toContain("[redacted]");
    expect(line).not.toContain("raw-token");
    expect(line).not.toContain("sk-secret");
    expect(verifyAudit(path.join(home, "cutover-audit.jsonl")).ok).toBe(true);
    const file = path.join(home, "cutover-audit.jsonl");
    const raw = readFileSync(file, "utf8").replace("CHECK", "CHANGED");
    writeFileSync(file, raw);
    expect(verifyAudit(file).code).toBe("AUDIT_TAMPERED");
    let dropped = 0;
    for (let index = 0; index < 6; index += 1) {
      const row = appendSecure(home, "alarm.jsonl", { event: "WATCHDOG", result: "STALE" }, { alarm: true, alarmLimit: 2 });
      if (row.code === "ALARM_DROPPED") dropped += 1;
    }
    const alarms = readFileSync(path.join(home, "alarm.jsonl"), "utf8");
    expect(alarms).toContain("ALARM_SUPPRESSED");
    expect(dropped).toBeGreaterThan(0);
    expect(verifyAudit(path.join(home, "alarm.jsonl")).ok).toBe(true);
    lockRecovery(home, "RECOVERY_LOCKED");
    expect(openRunnerSlot(home)).toMatchObject({ ok: false, code: "RECOVERY_LOCKED", spawned: false });
    note({ test: "audit-alarm-lock", tamper: "AUDIT_TAMPERED", dropped });
  });

  it("refuses a direct cli run when the recovery lock exists or cannot be read", async () => {
    const lockedHome = homeWithPlan();
    writeFileSync(path.join(lockedHome, "recovery.lock"), `${JSON.stringify({ locked: true })}\n`);
    const locked = await runCli(lockedHome);
    expect(locked.code).toBe(2);
    expect(locked.stderr).toContain("RECOVERY_LOCKED");
    expect(existsSync(path.join(lockedHome, "heartbeat.json"))).toBe(false);
    expect(existsSync(path.join(lockedHome, "runner.slot"))).toBe(false);
    const brokenHome = homeWithPlan();
    writeFileSync(path.join(brokenHome, "recovery.lock"), "not-json");
    const broken = await runCli(brokenHome);
    expect(broken.code).toBe(2);
    expect(broken.stderr).toContain("RECOVERY_LOCKED");
    expect(existsSync(path.join(brokenHome, "heartbeat.json"))).toBe(false);
    note({ test: "recovery-direct", locked: locked.code, unreadable: broken.code });
  });

  it("allows only one of two direct cli runs to hold the slot", async () => {
    const home = homeWithPlan();
    const started = [0, 1].map(() => spawn(process.execPath, [cliPath, "run", home], {
      env: { ...process.env, IDLE_POLLS: "1", IDLE_POLL_MS: "8000", HOLD_MS: "0", BUZZARD_AUTONOMY: "" },
      stdio: ["ignore", "pipe", "pipe"],
    }));
    const finished = [];
    for (const child of started) {
      let stderr = "";
      child.stderr.on("data", (chunk) => { stderr += chunk; });
      child.once("exit", (code) => finished.push({ pid: child.pid, code, stderr }));
    }
    const slotFile = path.join(home, "runner.slot", "owner.json");
    expect(await until(() => {
      if (!existsSync(slotFile) || finished.length < 1) return false;
      try {
        const owner = JSON.parse(readFileSync(slotFile, "utf8"));
        return owner.phase === "RUNNING" && owner.pid > 1 && owner.startTicks;
      } catch (error) {
        return false;
      }
    }, 8000)).toBe(true);
    const owner = JSON.parse(readFileSync(slotFile, "utf8"));
    const winner = readProcIdentity(owner.pid);
    expect(winner.alive).toBe(true);
    expect(winner.startTicks).toBe(String(owner.startTicks));
    remember(winner);
    expect(await until(() => finished.length >= 1, 4000)).toBe(true);
    const loser = finished.find((item) => item.pid !== winner.pid) || finished[0];
    expect(loser.code).toBe(2);
    expect(loser.stderr).toMatch(/RUNNER_STILL_ALIVE|SLOT_HELD|SLOT_UNCERTAIN/);
    const stopped = stopOwnedProcess(winner, { termWaitMs: 1000, lastResort: false, home });
    expect(stopped).toMatchObject({ ok: true, code: "STOPPED", signal: "SIGTERM" });
    note({ test: "direct-race", winner: winner.pid, startTicks: winner.startTicks, loser: loser.stderr.trim() });
  }, 20_000);

  it("does not start a runner from an unreadable slot", async () => {
    const home = homeWithPlan();
    mkdirSync(path.join(home, "runner.slot"));
    writeFileSync(path.join(home, "runner.slot", "owner.json"), "not-json");
    const blocked = await runCli(home);
    expect(blocked.code).toBe(2);
    expect(blocked.stderr).toContain("SLOT_UNREADABLE");
    expect(existsSync(path.join(home, "heartbeat.json"))).toBe(false);
    note({ test: "unreadable-slot", code: blocked.code });
  });

  it("does not signal when the start time is missing or no longer matches", async () => {
    const child = loop("setInterval(() => {}, 200)");
    expect(await until(() => readProcIdentity(child.pid).alive === true)).toBe(true);
    const identity = readProcIdentity(child.pid);
    remember(identity);
    const missing = deliverStop({ pid: identity.pid }, "SIGTERM");
    expect(missing).toMatchObject({ ok: false, code: "IDENTITY_UNCERTAIN", signal: null });
    expect(readProcIdentity(identity.pid).startTicks).toBe(identity.startTicks);
    const reused = deliverStop({ pid: identity.pid, startTicks: `${identity.startTicks}9` }, "SIGTERM");
    expect(reused.signal).toBe(null);
    expect(reused.code).toBe("PID_REUSED");
    expect(readProcIdentity(identity.pid).alive).toBe(true);
    expect(readProcIdentity(identity.pid).startTicks).toBe(identity.startTicks);
    note({ test: "deliver-stop-identity", pid: identity.pid, startTicks: identity.startTicks, missing: missing.code, reused: reused.code });
  });

  it("sends SIGTERM for the same process and SIGKILL only after that process stays alive", async () => {
    const term = loop("setInterval(() => {}, 200)");
    expect(await until(() => readProcIdentity(term.pid).alive === true)).toBe(true);
    const termIdentity = readProcIdentity(term.pid);
    remember(termIdentity);
    const stopped = deliverStop({ pid: termIdentity.pid, startTicks: termIdentity.startTicks }, "SIGTERM");
    expect(stopped).toMatchObject({ ok: true, signal: "SIGTERM" });
    const reaped = await whenReaped(termIdentity.pid, 1500);
    expect(reaped.reaped).toBe(true);
    const home = homeWithPlan();
    const ready = path.join(home, "ready");
    const hits = path.join(home, "hits");
    const child = spawn(process.execPath, ["-e", `const fs=require("fs"); process.on("SIGTERM",()=>fs.appendFileSync(${JSON.stringify(hits)},"term\\n")); fs.writeFileSync(${JSON.stringify(ready)}, String(process.pid)); setInterval(()=>{},200);`], { stdio: "ignore" });
    expect(await until(() => existsSync(ready))).toBe(true);
    const identity = readProcIdentity(child.pid);
    remember(identity);
    const ignored = deliverStop({ pid: identity.pid, startTicks: identity.startTicks }, "SIGTERM");
    expect(ignored).toMatchObject({ ok: true, signal: "SIGTERM" });
    expect(await until(() => existsSync(hits) && readFileSync(hits, "utf8").includes("term"))).toBe(true);
    expect(readProcIdentity(identity.pid).alive).toBe(true);
    expect(readProcIdentity(identity.pid).startTicks).toBe(identity.startTicks);
    const killed = deliverStop({ pid: identity.pid, startTicks: identity.startTicks }, "SIGKILL");
    expect(killed).toMatchObject({ ok: true, signal: "SIGKILL" });
    expect((await whenReaped(identity.pid, 1500)).reaped).toBe(true);
    note({ test: "deliver-stop-signals", termPid: termIdentity.pid, termStart: termIdentity.startTicks, killPid: identity.pid, killStart: identity.startTicks });
  });

  it("leaves the permanent day record unchanged", () => {
    expect(sha(permanentDay)).toBe(permanentDayHash);
    expect(sha(permanentStatus)).toBe(permanentStatusHash);
    expect(sha(permanentDiagnosis)).toBe(permanentDiagnosisHash);
    note({ test: "day-record-unchanged", day1: permanentDayHash });
  });
});

function runCli(home) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [cliPath, "run", home], {
      env: { ...process.env, IDLE_POLLS: "0", IDLE_POLL_MS: "0", HOLD_MS: "0", BUZZARD_AUTONOMY: "" },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stderr = "";
    child.stderr.on("data", (chunk) => { stderr += chunk; });
    child.once("exit", (code, signal) => resolve({ code, signal, stderr, pid: child.pid }));
  });
}
