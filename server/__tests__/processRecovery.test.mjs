import { createHash } from "node:crypto";
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, afterEach, describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { containSupervisorCrash } = require("../lib/workforce/runtime/controlledCutover");
const { createSnapshot } = require("../lib/workforce/runtime/rollback");
const { loadedBuild } = require("../lib/workforce/runtime/buildInfo");
const { LIVE_HOME } = require("../lib/workforce/runtime/autonomyBridge");
const { attemptProcessRestart, validateOldCode, validateOldConfig } = require("../lib/workforce/runtime/processRecovery");
const { superviseUntil } = require("../lib/workforce/runtime/watchdog");
const {
  attachChild,
  openRunnerSlot,
  proveRunnerEnded,
  readProcIdentity,
  stopOwnedProcess,
} = require("../lib/workforce/runtime/runnerSlot");

const repoRoot = path.resolve(import.meta.dirname, "../..");
const cliPath = path.join(repoRoot, "server/lib/workforce/runtime/cli.js");
const owned = [];

function sha(file) {
  return createHash("sha256").update(readFileSync(file)).digest("hex");
}

const livePlan = sha(path.join(LIVE_HOME, "plan.json"));
const liveQueue = sha(path.join(LIVE_HOME, "queue.json"));
const liveCatalog = sha(path.join(repoRoot, "lib/categories/translations/catalog-locale.json"));

function remember(identity) {
  if (identity && identity.pid && identity.startTicks && !owned.some((item) => item.pid === identity.pid && item.startTicks === identity.startTicks)) {
    owned.push({ pid: identity.pid, startTicks: String(identity.startTicks) });
  }
}

function statOf(pid) {
  const file = `/proc/${pid}/stat`;
  if (!existsSync(file)) return null;
  return readFileSync(file, "utf8");
}

function homeWithWork() {
  const home = mkdtempSync(path.join(tmpdir(), "buzzard-recover-"));
  writeFileSync(path.join(home, "plan.json"), `${JSON.stringify({
    maxConcurrent: 6,
    tasks: [{ planId: "count", department: "stock", dependsOn: [], payload: { onHand: 4, reorderPoint: 2 } }],
  })}\n`);
  writeFileSync(path.join(home, "queue.json"), `${JSON.stringify({
    tasks: [{
      id: "active-1",
      state: "LEASED",
      leaseOwner: "stock_profile",
      leaseUntil: 4242,
      attempts: 1,
      maxAttempts: 3,
      idempotencyKey: "active-lease",
      department: "stock",
    }],
    messages: [],
  })}\n`);
  writeFileSync(path.join(home, "plan-state.json"), `${JSON.stringify({ items: [{ planId: "count", state: "PENDING" }] })}\n`);
  return home;
}

function spawnLoop(source) {
  const child = spawn(process.execPath, ["-e", source], { stdio: "ignore" });
  return child;
}

async function waitUntil(predicate, timeoutMs = 2000) {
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
  expect(existsSync(path.join(LIVE_HOME, "cutover-audit.jsonl"))).toBe(false);
  expect(existsSync(path.join(LIVE_HOME, "recovery.lock"))).toBe(false);
  expect(existsSync(path.join(LIVE_HOME, "runner.slot"))).toBe(false);
});

describe("process recovery", () => {
  it("does not signal the live pids", () => {
    for (const pid of [2113478, 2113730, 2236690]) {
      const before = statOf(pid);
      const result = stopOwnedProcess({ pid, startTicks: "1" }, { termWaitMs: 50, lastResort: true, lastResortWaitMs: 50 });
      expect(result).toMatchObject({ ok: false, code: "LIVE_PID_FORBIDDEN", signal: null, liveProcessTouched: false });
      expect(statOf(pid)).toBe(before);
    }
  });

  it("keeps a closed child record from starting a second runner while the pid is alive", async () => {
    const home = homeWithWork();
    let spawned = 0;
    const child = spawnLoop("setInterval(() => {}, 200)");
    expect(await waitUntil(() => readProcIdentity(child.pid).alive === true)).toBe(true);
    const identity = readProcIdentity(child.pid);
    remember(identity);
    const blocked = containSupervisorCrash({
      home,
      child: { pid: identity.pid, startTicks: identity.startTicks, ppid: identity.ppid, exited: true, exitCode: 0 },
      spawnImpl: () => { spawned += 1; },
    });
    expect(blocked).toMatchObject({ ok: false, code: "RUNNER_STILL_ALIVE", spawned: false, locked: true });
    expect(blocked.code).not.toBe("SECOND_RUNNER_BLOCK_MISSED");
    expect(spawned).toBe(0);
    expect(readProcIdentity(child.pid).startTicks).toBe(identity.startTicks);
  });

  it("stops an event-loop process with SIGTERM and does not replace it early", async () => {
    const home = homeWithWork();
    const opened = openRunnerSlot(home);
    expect(opened.ok).toBe(true);
    const child = spawnLoop("process.on('SIGTERM', () => process.exit(0)); setInterval(() => {}, 200)");
    const attached = attachChild(home, child);
    expect(attached).toMatchObject({ ok: true, code: "RUNNER_ATTACHED", memoryRestored: false, processRestarted: true });
    expect(attached.identity.ppid).toBe(process.pid);
    remember(attached.identity);
    let replacements = 0;
    const early = openRunnerSlot(home);
    expect(early.ok).toBe(false);
    expect(early.spawned).toBe(false);
    const stopped = stopOwnedProcess(attached.identity, { termWaitMs: 1000, lastResort: false });
    expect(stopped).toMatchObject({ ok: true, code: "STOPPED", signal: "SIGTERM", ended: true, lastResort: false });
    expect(proveRunnerEnded(attached.identity).ended).toBe(true);
    const again = containSupervisorCrash({
      home,
      child: { ...attached.identity, exited: true, exitCode: 0 },
      spawnImpl: () => {
        replacements += 1;
        return spawnLoop("setInterval(() => {}, 200)");
      },
    });
    expect(replacements).toBe(1);
    expect(again.code).toBe("SINGLE_RUNNER_STARTED");
    remember(again.identity);
    const duplicate = containSupervisorCrash({
      home,
      child: { ...attached.identity, exited: true, exitCode: 0 },
      spawnImpl: () => {
        replacements += 1;
        return spawnLoop("setInterval(() => {}, 200)");
      },
    });
    expect(duplicate.spawned).toBe(false);
    expect(duplicate.code).not.toBe("SECOND_RUNNER_BLOCK_MISSED");
    expect(replacements).toBe(1);
    expect(proveRunnerEnded(again.identity).code).toBe("RUNNER_STILL_ALIVE");
  });

  it("uses the last resort when SIGTERM does not end the process", async () => {
    const home = homeWithWork();
    expect(openRunnerSlot(home).ok).toBe(true);
    const ready = path.join(home, "term-ready");
    const hits = path.join(home, "term-hits");
    const child = spawn(process.execPath, ["-e", `const fs=require("fs"); process.on("SIGTERM",()=>{fs.appendFileSync(${JSON.stringify(hits)},"term\\n");}); fs.writeFileSync(${JSON.stringify(ready)}, String(process.pid)); setInterval(()=>{},200);`], { stdio: "ignore" });
    expect(await waitUntil(() => existsSync(ready))).toBe(true);
    const attached = attachChild(home, child);
    remember(attached.identity);
    let spawned = 0;
    const stopped = stopOwnedProcess(attached.identity, { termWaitMs: 250, lastResort: true, lastResortWaitMs: 500 });
    expect(stopped).toMatchObject({ ok: true, code: "LAST_RESORT", signal: "SIGKILL", ended: true, lastResort: true });
    expect(readFileSync(hits, "utf8")).toContain("term");
    expect(spawned).toBe(0);
    expect(proveRunnerEnded(attached.identity).ended).toBe(true);
    const missed = containSupervisorCrash({ home, child: { exited: true, exitCode: null, pid: attached.identity.pid, startTicks: attached.identity.startTicks }, spawnImpl: () => { spawned += 1; } });
    expect(missed.code).not.toBe("SECOND_RUNNER_BLOCK_MISSED");
  });

  it("restarts one runner only after the real runner has ended", async () => {
    const home = homeWithWork();
    expect(openRunnerSlot(home).ok).toBe(true);
    const first = spawn(process.execPath, [cliPath, "run", home], {
      env: { ...process.env, IDLE_POLLS: "1", IDLE_POLL_MS: "20000", HOLD_MS: "0", CRASH_AFTER_COMPLETIONS: "0", BUZZARD_AUTONOMY: "" },
      stdio: "ignore",
    });
    const attached = attachChild(home, first);
    expect(attached.ok).toBe(true);
    remember(attached.identity);
    expect(await waitUntil(() => {
      if (!existsSync(path.join(home, "heartbeat.json"))) return false;
      const heart = JSON.parse(readFileSync(path.join(home, "heartbeat.json"), "utf8"));
      return heart.keepWorking && heart.keepWorking.called === true && heart.pid === first.pid;
    }, 8000)).toBe(true);
    const heart = JSON.parse(readFileSync(path.join(home, "heartbeat.json"), "utf8"));
    expect(heart.ppid).toBe(process.pid);
    expect(heart.pid).toBe(attached.identity.pid);
    expect(heart.build.version).toBe(loadedBuild().version);
    expect(heart.memoryMatchesDisk).toBe(true);
    expect(heart.startedAt).toEqual(expect.any(String));
    expect(openRunnerSlot(home).spawned).toBe(false);
    const stopped = stopOwnedProcess(attached.identity, { termWaitMs: 400, lastResort: true, lastResortWaitMs: 500 });
    expect(stopped.ended).toBe(true);
    expect(["STOPPED", "LAST_RESORT"]).toContain(stopped.code);
    expect(proveRunnerEnded(attached.identity).ended).toBe(true);
    let spawns = 0;
    const blockedWhileDeadRecord = await superviseUntil({
      home,
      cliPath,
      deadlineAt: Date.now() + 1000,
      maxGenerations: 1,
      steadyMs: 0,
      pollMs: 60_000,
      spawnImpl: () => {
        spawns += 1;
        const { EventEmitter } = require("node:events");
        const child = new EventEmitter();
        child.pid = 899999;
        child.stdout = new EventEmitter();
        child.stderr = new EventEmitter();
        child.kill = () => {};
        setImmediate(() => child.emit("exit", 0, null));
        return child;
      },
    });
    expect(blockedWhileDeadRecord.generations).toHaveLength(1);
    expect(spawns).toBe(1);
    expect(blockedWhileDeadRecord.code).not.toBe("SECOND_RUNNER_BLOCK_MISSED");
  }, 20_000);

  it("refuses a second supervisor while the recorded runner is still alive", async () => {
    const home = homeWithWork();
    expect(openRunnerSlot(home).ok).toBe(true);
    const child = spawnLoop("setInterval(() => {}, 200)");
    const attached = attachChild(home, child);
    remember(attached.identity);
    let spawns = 0;
    const restarted = await superviseUntil({
      home,
      cliPath,
      deadlineAt: Date.now() + 1000,
      maxGenerations: 1,
      spawnImpl: () => { spawns += 1; throw new Error("second runner"); },
    });
    expect(restarted).toMatchObject({ ok: false, locked: true, spawned: false });
    expect(["RUNNER_STILL_ALIVE", "SLOT_HELD", "SLOT_UNCERTAIN"]).toContain(restarted.code);
    expect(spawns).toBe(0);
    expect(proveRunnerEnded(attached.identity).code).toBe("RUNNER_STILL_ALIVE");
    const watchdog = containSupervisorCrash({
      home,
      child: { ...attached.identity, exited: true, exitCode: 0 },
      spawnImpl: () => { spawns += 1; },
    });
    expect(watchdog.spawned).toBe(false);
    expect(watchdog.code).not.toBe("SECOND_RUNNER_BLOCK_MISSED");
    expect(spawns).toBe(0);
  });

  it("lets only one of two concurrent supervisors spawn", async () => {
    const home = homeWithWork();
    const script = mkdtempSync(path.join(tmpdir(), "buzzard-claim-"));
    const file = path.join(script, "claim.js");
    writeFileSync(file, `
      const { openRunnerSlot, attachChild } = require(${JSON.stringify(path.join(repoRoot, "server/lib/workforce/runtime/runnerSlot.js"))});
      const { spawn } = require("child_process");
      const opened = openRunnerSlot(process.argv[2]);
      if (!opened.ok) {
        process.stdout.write(JSON.stringify({ spawned: false, code: opened.code }));
        process.exit(0);
      }
      const child = spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"], { detached: true, stdio: "ignore" });
      child.unref();
      const attached = attachChild(process.argv[2], child);
      process.stdout.write(JSON.stringify({ spawned: attached.spawned === true, code: attached.code, pid: child.pid, startTicks: attached.identity && attached.identity.startTicks }));
      process.exit(0);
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
    expect([left, right].every((item) => item.code !== "SECOND_RUNNER_BLOCK_MISSED")).toBe(true);
    remember({ pid: winners[0].pid, startTicks: winners[0].startTicks });
    expect(proveRunnerEnded(winners[0]).code).toBe("RUNNER_STILL_ALIVE");
  });

  it("locks when the replacement cannot start and does not try a second process", async () => {
    const home = homeWithWork();
    const snapshotDir = mkdtempSync(path.join(tmpdir(), "buzzard-recover-snap-"));
    const shot = createSnapshot(home, snapshotDir, { repoRoot, build: loadedBuild().version });
    expect(shot.manifest.codeDigests.length).toBe(5);
    expect(shot.manifest.recreation.memoryRestorableByCopy).toBe(false);
    let spawns = 0;
    const failed = await attemptProcessRestart({
      home,
      snapshotDir,
      repoRoot,
      spawnImpl: () => {
        spawns += 1;
        return spawn(process.execPath, ["-e", "process.exit(2)"], { stdio: "ignore" });
      },
    });
    expect(failed).toMatchObject({ ok: false, code: "RUNNER_START_FAILED", locked: true, attempts: 1, memoryRestored: false });
    const second = await attemptProcessRestart({
      home,
      snapshotDir,
      repoRoot,
      spawnImpl: () => { spawns += 1; return spawnLoop("setInterval(() => {}, 200)"); },
    });
    expect(second).toMatchObject({ ok: false, code: "RECOVERY_LOCKED", spawned: false, memoryRestored: false });
    expect(spawns).toBe(1);
  });

  it("locks when the new process does not call keepWorking", async () => {
    const home = homeWithWork();
    const snapshotDir = mkdtempSync(path.join(tmpdir(), "buzzard-keep-snap-"));
    createSnapshot(home, snapshotDir, { repoRoot, build: loadedBuild().version });
    const heart = path.join(home, "heartbeat.json");
    let spawns = 0;
    const failed = await attemptProcessRestart({
      home,
      snapshotDir,
      repoRoot,
      expectKeepWorking: true,
      timeoutMs: 1000,
      spawnImpl: () => {
        spawns += 1;
        return spawn(process.execPath, ["-e", "const fs=require('fs'); fs.writeFileSync(process.argv[1], JSON.stringify({pid:process.pid,ppid:process.ppid,keepWorking:{called:false}})); setInterval(()=>{},500);", heart], { stdio: "ignore" });
      },
    });
    expect(failed).toMatchObject({ ok: false, code: "KEEP_WORKING_ABSENT", locked: true, attempts: 1, memoryRestored: false, processRestarted: true });
    remember(failed.identity);
    expect(failed.memoryNote).toContain("empty module memory");
    const second = await attemptProcessRestart({
      home,
      snapshotDir,
      repoRoot,
      expectKeepWorking: true,
      spawnImpl: () => { spawns += 1; return spawnLoop("setInterval(() => {}, 200)"); },
    });
    expect(second.spawned).toBe(false);
    expect(second.code).toBe("RECOVERY_LOCKED");
    expect(spawns).toBe(1);
  });

  it("restores the queue, lease, and plan from a verified snapshot without starting a process", async () => {
    const home = homeWithWork();
    const snapshotDir = mkdtempSync(path.join(tmpdir(), "buzzard-file-snap-"));
    const beforeQueue = readFileSync(path.join(home, "queue.json"), "utf8");
    const beforePlan = readFileSync(path.join(home, "plan.json"), "utf8");
    const beforeState = readFileSync(path.join(home, "plan-state.json"), "utf8");
    createSnapshot(home, snapshotDir, { repoRoot, build: loadedBuild().version });
    writeFileSync(path.join(home, "queue.json"), "{\"tasks\":[{\"id\":\"tampered\",\"state\":\"QUEUED\"}]}\n");
    writeFileSync(path.join(home, "plan-state.json"), "{\"items\":[]}\n");
    let spawns = 0;
    const restored = await attemptProcessRestart({ home, snapshotDir, repoRoot, spawnImpl: null });
    expect(restored).toMatchObject({ ok: true, code: "FILES_RESTORED", processRestarted: false, memoryRestored: false, spawned: false });
    expect(readFileSync(path.join(home, "queue.json"), "utf8")).toBe(beforeQueue);
    expect(readFileSync(path.join(home, "plan.json"), "utf8")).toBe(beforePlan);
    expect(readFileSync(path.join(home, "plan-state.json"), "utf8")).toBe(beforeState);
    expect(spawns).toBe(0);
    const task = JSON.parse(beforeQueue).tasks[0];
    expect(task).toMatchObject({ id: "active-1", state: "LEASED", leaseOwner: "stock_profile", leaseUntil: 4242 });
  });

  it("refuses to start the old code when its hash or required state does not match", async () => {
    const home = homeWithWork();
    const snapshotDir = mkdtempSync(path.join(tmpdir(), "buzzard-code-snap-"));
    const shot = createSnapshot(home, snapshotDir, { repoRoot, build: loadedBuild().version });
    expect(validateOldCode(repoRoot, shot.manifest)).toMatchObject({ ok: true, code: "OLD_CODE_MATCH" });
    expect(validateOldConfig(shot.manifest).config).toEqual(expect.arrayContaining(["plan.json", "IDLE_POLLS", "cli.js supervise <home>"]));
    const fakeRoot = mkdtempSync(path.join(tmpdir(), "buzzard-old-code-"));
    for (const item of shot.manifest.codeDigests) {
      const dest = path.join(fakeRoot, item.file);
      require("node:fs").mkdirSync(path.dirname(dest), { recursive: true });
      writeFileSync(dest, readFileSync(path.join(repoRoot, item.file)));
    }
    writeFileSync(path.join(fakeRoot, "server/lib/workforce/runtime/runner.js"), "broken\n");
    let spawns = 0;
    const mismatch = await attemptProcessRestart({
      home,
      snapshotDir,
      repoRoot: fakeRoot,
      spawnImpl: () => { spawns += 1; return spawnLoop("setInterval(() => {}, 200)"); },
    });
    expect(mismatch).toMatchObject({ ok: false, code: "OLD_CODE_MISMATCH", locked: true, spawned: false, memoryRestored: false });
    expect(spawns).toBe(0);
    const thin = mkdtempSync(path.join(tmpdir(), "buzzard-thin-"));
    writeFileSync(path.join(thin, "queue.json"), "{\"tasks\":[]}\n");
    const thinShot = mkdtempSync(path.join(tmpdir(), "buzzard-thin-snap-"));
    createSnapshot(thin, thinShot, { repoRoot, build: loadedBuild().version });
    const missing = await attemptProcessRestart({
      home,
      snapshotDir: thinShot,
      repoRoot,
      spawnImpl: () => { spawns += 1; return spawnLoop("setInterval(() => {}, 200)"); },
    });
    expect(missing).toMatchObject({ ok: false, code: "OLD_STATE_MISSING", spawned: false, locked: true });
    expect(spawns).toBe(0);
  });

  it("starts the recorded code as a new process and preserves keepWorking", async () => {
    const home = homeWithWork();
    const snapshotDir = mkdtempSync(path.join(tmpdir(), "buzzard-restart-snap-"));
    createSnapshot(home, snapshotDir, { repoRoot, build: loadedBuild().version });
    const started = await attemptProcessRestart({
      home,
      snapshotDir,
      repoRoot,
      expectKeepWorking: true,
      timeoutMs: 15000,
      spawnImpl: () => spawn(process.execPath, [cliPath, "run", home], {
        env: { ...process.env, IDLE_POLLS: "0", IDLE_POLL_MS: "0", HOLD_MS: "0", CRASH_AFTER_COMPLETIONS: "0", BUZZARD_AUTONOMY: "" },
        stdio: "ignore",
      }),
    });
    expect(started).toMatchObject({ ok: true, code: "PROCESS_STARTED", memoryRestored: false, processRestarted: true, attempts: 1 });
    expect(started.memoryNote).toContain("new process");
    expect(started.identity.ppid).toBe(process.pid);
    expect(started.heart.keepWorking.called).toBe(true);
    expect(started.heart.build.version).toBe(loadedBuild().version);
    expect(started.heart.pid).toBe(started.identity.pid);
    expect(proveRunnerEnded(started.identity).ended).toBe(true);
    const task = JSON.parse(readFileSync(path.join(home, "queue.json"), "utf8")).tasks.find((item) => item.id === "active-1");
    expect(task).toBeTruthy();
  }, 20_000);
});
