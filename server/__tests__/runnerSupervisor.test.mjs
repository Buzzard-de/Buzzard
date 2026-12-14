import { createHash } from "node:crypto";
import { spawn } from "node:child_process";
import { EventEmitter } from "node:events";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { createRunner } = require("../lib/workforce/runtime/runner");
const { superviseUntil, staleAction, claimChild } = require("../lib/workforce/runtime/watchdog");
const { createSnapshot, verifySnapshot, restoreSnapshot, cutoverGate } = require("../lib/workforce/runtime/rollback");
const { loadedBuild, memoryMatchesDisk } = require("../lib/workforce/runtime/buildInfo");
const { LIVE_HOME } = require("../lib/workforce/runtime/autonomyBridge");
const { readProcIdentity, stopOwnedProcess } = require("../lib/workforce/runtime/runnerSlot");

const repoRoot = path.resolve(import.meta.dirname, "../..");
const catalogPath = path.join(repoRoot, "lib/categories/translations/catalog-locale.json");

function sha(file) {
  return createHash("sha256").update(readFileSync(file)).digest("hex");
}

function writePlan(home, tasks) {
  writeFileSync(path.join(home, "plan.json"), `${JSON.stringify({ maxConcurrent: 6, tasks })}\n`);
}

function stock(planId, dependsOn = []) {
  return { planId, department: "stock", dependsOn, payload: { onHand: 4, reorderPoint: 2 } };
}

function events(result, name) {
  return result.events.filter((event) => event.event === name);
}

describe("runner supervisor backup", () => {
  it("calls keepWorking from the runner", () => {
    const home = mkdtempSync(path.join(tmpdir(), "buzzard-call-"));
    writePlan(home, [stock("count")]);
    const result = createRunner({ home, idlePolls: 0, root: repoRoot }).run();
    expect(result.continuous.called).toBe(true);
    expect(result.continuous.active).toBe(true);
    expect(events(result, "KEEP_WORKING").length).toBeGreaterThan(0);
    expect(events(result, "KEEP_WORKING").every((event) => event.catalogWrite === false)).toBe(true);
  });

  it("processes a real queued plan task", () => {
    const home = mkdtempSync(path.join(tmpdir(), "buzzard-real-"));
    writePlan(home, [stock("count")]);
    const result = createRunner({ home, idlePolls: 0, root: repoRoot }).run();
    expect(result).toMatchObject({ ok: true, code: "PLAN_DONE" });
    expect(result.items[0]).toMatchObject({ planId: "count", state: "COMPLETED" });
    expect(events(result, "TASK_COMPLETED")).toHaveLength(1);
  });

  it("does not invent work when the scan is empty", () => {
    const home = mkdtempSync(path.join(tmpdir(), "buzzard-idle-"));
    writePlan(home, [stock("count")]);
    const first = createRunner({ home, idlePolls: 0, records: [], root: repoRoot }).run();
    const before = first.events.filter((event) => event.event === "KEEP_WORKING").length;
    const second = createRunner({ home, idlePolls: 1, idlePollMs: 0, records: [], root: repoRoot }).run();
    expect(first.continuous).toMatchObject({ code: "IDLE_SCANNED", invented: false, catalogWrite: false });
    expect(second.continuous).toMatchObject({ code: "IDLE_SCANNED", invented: false });
    expect(second.continuous.translation.ingested.created).toBe(0);
    expect(events(second, "TASK_COMPLETED").filter((event) => event.planId === "count")).toHaveLength(0);
    expect(before).toBeGreaterThan(0);
  });

  it("moves to the next plan task after one completes", () => {
    const home = mkdtempSync(path.join(tmpdir(), "buzzard-next-"));
    writePlan(home, [stock("first"), stock("second", ["first"])]);
    const result = createRunner({ home, idlePolls: 0, root: repoRoot }).run();
    expect(result.code).toBe("PLAN_DONE");
    expect(events(result, "TASK_COMPLETED").map((event) => event.planId)).toEqual(["first", "second"]);
  });

  it("keeps the translation lane moving beside the other armies", () => {
    const home = mkdtempSync(path.join(tmpdir(), "buzzard-lane-"));
    writePlan(home, [stock("count")]);
    const result = createRunner({
      home,
      idlePolls: 0,
      root: repoRoot,
      armyInput: { failArmy: "finance" },
      records: [{ id: "textile.cat-01-06-02", slots: { el: { text: "Premium" } } }],
    }).run();
    expect(result.continuous.called).toBe(true);
    expect(result.continuous.translation.translationComplete).toBe(false);
    expect(result.continuous.translation.catalogWrite).toBe(false);
    expect(result.continuous.code).toBe("ARMY_FAILED_OTHERS_CONTINUED");
  });

  it("continues the other armies when one army fails", () => {
    const home = mkdtempSync(path.join(tmpdir(), "buzzard-army-"));
    writePlan(home, [stock("count")]);
    const result = createRunner({ home, idlePolls: 0, root: repoRoot, armyInput: { failArmy: "finance" } }).run();
    expect(result.continuous.armies.waiting.some((row) => row.army === "finance")).toBe(true);
    expect(result.continuous.armies.waiting.some((row) => row.army === "stock")).toBe(false);
    expect(result.items.find((item) => item.planId === "count").state).toBe("COMPLETED");
    expect(result.continuous.armies.peakConcurrent).toBeLessThanOrEqual(4);
  });

  it("does not start a second runner while one is still running", async () => {
    expect(claimChild({ child: { exitCode: null } }).code).toBe("RUNNER_ALREADY_RUNNING");
    const home = mkdtempSync(path.join(tmpdir(), "buzzard-single-"));
    let active = 0;
    let max = 0;
    let spawns = 0;
    await superviseUntil({
      home,
      cliPath: path.resolve(import.meta.dirname, "../lib/workforce/runtime/cli.js"),
      deadlineAt: Date.now() + 10_000,
      maxGenerations: 2,
      steadyMs: 0,
      pollMs: 60_000,
      spawnImpl: () => {
        spawns += 1;
        active += 1;
        max = Math.max(max, active);
        const child = new EventEmitter();
        child.pid = 8100 + spawns;
        child.stdout = new EventEmitter();
        child.stderr = new EventEmitter();
        child.kill = () => {};
        setImmediate(() => {
          active -= 1;
          child.emit("exit", 0, null);
        });
        return child;
      },
    });
    expect(max).toBe(1);
    expect(spawns).toBe(2);
    const locked = await superviseUntil({
      home: LIVE_HOME,
      cliPath: "unused",
      deadlineAt: Date.now() + 1000,
      spawnImpl: () => {
        throw new Error("spawned on live home");
      },
    });
    expect(locked).toMatchObject({ ok: false, code: "LIVE_HOME_LOCKED", processTouched: false });
  });

  it("does not sigkill a live runner for a stale heartbeat alone", async () => {
    const decision = staleAction({ heartAt: 0, now: 10_000, staleMs: 1000, graceMs: 1000, staleSince: 2000, pidAlive: true });
    expect(decision).toMatchObject({ kill: false, action: "REQUEST_STOP", reason: "STALE" });
    const home = mkdtempSync(path.join(tmpdir(), "buzzard-stale-"));
    let identity = null;
    const result = await superviseUntil({
      home,
      cliPath: path.resolve(import.meta.dirname, "../lib/workforce/runtime/cli.js"),
      deadlineAt: Date.now() + 10_000,
      maxGenerations: 1,
      steadyMs: 0,
      staleMs: 20,
      graceMs: 20,
      lastResortMs: 5_000,
      pollMs: 10,
      spawnImpl: () => {
        const child = spawn(process.execPath, ["-e", "setTimeout(() => process.exit(0), 8000); setInterval(() => {}, 500);"], { stdio: ["ignore", "pipe", "pipe"] });
        identity = readProcIdentity(child.pid);
        child.startTicks = identity.startTicks;
        writeFileSync(path.join(home, "heartbeat.json"), JSON.stringify({ pid: child.pid, at: Date.now() - 10_000, phase: "IDLE" }));
        return child;
      },
    });
    if (identity && readProcIdentity(identity.pid).alive) stopOwnedProcess(identity, { termWaitMs: 200, lastResort: true, lastResortWaitMs: 200 });
    expect(result.generations[0].signal).toBe("SIGTERM");
    expect(identity.startTicks).toBeTruthy();
    const log = readFileSync(path.join(home, "supervisor-events.jsonl"), "utf8");
    expect(log).toContain("GRACEFUL_STOP");
    expect(log).not.toContain("LAST_RESORT");
  });

  it("restarts after a safe stop and keeps the queue bytes", async () => {
    const home = mkdtempSync(path.join(tmpdir(), "buzzard-restart-"));
    writeFileSync(path.join(home, "queue.json"), "{\"tasks\":[\"kept\"]}\n");
    const before = sha(path.join(home, "queue.json"));
    let spawns = 0;
    let firstIdentity = null;
    const result = await superviseUntil({
      home,
      cliPath: path.resolve(import.meta.dirname, "../lib/workforce/runtime/cli.js"),
      deadlineAt: Date.now() + 10_000,
      maxGenerations: 2,
      steadyMs: 0,
      staleMs: 20,
      graceMs: 20,
      lastResortMs: 5_000,
      pollMs: 10,
      spawnImpl: () => {
        spawns += 1;
        const child = spawns === 1
          ? spawn(process.execPath, ["-e", "setTimeout(() => process.exit(0), 8000); setInterval(() => {}, 500);"], { stdio: ["ignore", "pipe", "pipe"] })
          : spawn(process.execPath, ["-e", "process.exit(0)"], { stdio: ["ignore", "pipe", "pipe"] });
        const identity = readProcIdentity(child.pid);
        child.startTicks = identity.startTicks;
        if (spawns === 1) {
          firstIdentity = identity;
          writeFileSync(path.join(home, "heartbeat.json"), JSON.stringify({ pid: child.pid, at: Date.now() - 10_000, phase: "IDLE" }));
        }
        return child;
      },
    });
    if (firstIdentity && readProcIdentity(firstIdentity.pid).alive) stopOwnedProcess(firstIdentity, { termWaitMs: 200, lastResort: true, lastResortWaitMs: 200 });
    expect(spawns).toBe(2);
    expect(result.generations[0].signal).toBe("SIGTERM");
    expect(sha(path.join(home, "queue.json"))).toBe(before);
    const log = readFileSync(path.join(home, "supervisor-events.jsonl"), "utf8");
    expect(log).toContain("GRACEFUL_STOP");
    expect(log).not.toContain("LAST_RESORT");
    expect(log).toContain("RUNNER_SPAWNED");
  });

  it("verifies a snapshot with sha256 and refuses cutover without approval", () => {
    const source = mkdtempSync(path.join(tmpdir(), "buzzard-snap-src-"));
    const dest = mkdtempSync(path.join(tmpdir(), "buzzard-snap-dst-"));
    writeFileSync(path.join(source, "plan.json"), "{\"tasks\":[\"p\"]}\n");
    writeFileSync(path.join(source, "queue.json"), "{\"tasks\":[\"q\"]}\n");
    writeFileSync(path.join(source, "autonomy-store.json"), "{\"enabled\":false}\n");
    const shot = createSnapshot(source, dest, { catalogPath, build: loadedBuild().version });
    expect(shot.ok).toBe(true);
    expect(shot.manifest.version).toBe(1);
    expect(shot.manifest.memoryRestorableByCopy).toBe(false);
    expect(shot.manifest.processRestartSeparate).toBe(true);
    expect(shot.manifest.catalog.sha256).toBe(sha(catalogPath));
    expect(shot.manifest.catalog.copied).toBe(false);
    expect(shot.cutoverAllowed).toBe(false);
    expect(verifySnapshot(dest)).toMatchObject({ ok: true, backupVerified: true, cutoverAllowed: false });
    expect(cutoverGate(dest)).toMatchObject({ ok: false, code: "USER_APPROVAL_REQUIRED", backupVerified: true, cutoverAllowed: false, memoryRestored: false });
    expect(cutoverGate(path.join(dest, "missing"))).toMatchObject({ cutoverAllowed: false, backupVerified: false });
  });

  it("refuses a damaged snapshot and leaves the target unchanged", () => {
    const source = mkdtempSync(path.join(tmpdir(), "buzzard-bad-src-"));
    const dest = mkdtempSync(path.join(tmpdir(), "buzzard-bad-dst-"));
    const home = mkdtempSync(path.join(tmpdir(), "buzzard-bad-home-"));
    writeFileSync(path.join(source, "queue.json"), "{\"tasks\":[\"original\"]}\n");
    expect(createSnapshot(source, dest).ok).toBe(true);
    writeFileSync(path.join(dest, "queue.json"), "{\"tasks\":[\"tampered\"]}\n");
    writeFileSync(path.join(home, "queue.json"), "{\"tasks\":[\"sentinel\"]}\n");
    const refused = restoreSnapshot(dest, home);
    expect(refused.ok).toBe(false);
    expect(refused.code).toBe("SNAPSHOT_MISMATCH");
    expect(refused.cutoverAllowed).toBe(false);
    expect(readFileSync(path.join(home, "queue.json"), "utf8")).toContain("sentinel");
    expect(cutoverGate(dest).cutoverAllowed).toBe(false);
  });

  it("restores an isolated snapshot without pretending to restore process memory", () => {
    const source = mkdtempSync(path.join(tmpdir(), "buzzard-restore-src-"));
    const dest = mkdtempSync(path.join(tmpdir(), "buzzard-restore-dst-"));
    const home = mkdtempSync(path.join(tmpdir(), "buzzard-restore-home-"));
    writeFileSync(path.join(source, "plan.json"), "{\"tasks\":[\"plan\"]}\n");
    writeFileSync(path.join(source, "queue.json"), "{\"tasks\":[\"queue\"]}\n");
    expect(createSnapshot(source, dest).ok).toBe(true);
    writeFileSync(path.join(home, "plan.json"), "{\"tasks\":[\"changed\"]}\n");
    writeFileSync(path.join(home, "queue.json"), "{\"tasks\":[\"changed\"]}\n");
    const restored = restoreSnapshot(dest, home);
    expect(restored).toMatchObject({ ok: true, processRestarted: false, memoryRestored: false, cutoverAllowed: false, catalogWrite: false });
    expect(readFileSync(path.join(home, "queue.json"), "utf8")).toContain("queue");
    expect(readFileSync(path.join(home, "plan.json"), "utf8")).toContain("plan");
    expect(restoreSnapshot(dest, LIVE_HOME).code).toBe("LIVE_HOME_LOCKED");
    expect(existsSync(path.join(LIVE_HOME, "manifest.json"))).toBe(false);
  });

  it("reports the code version loaded in this process", () => {
    const home = mkdtempSync(path.join(tmpdir(), "buzzard-build-"));
    writePlan(home, [stock("count")]);
    const result = createRunner({ home, idlePolls: 0, root: repoRoot }).run();
    const heart = JSON.parse(readFileSync(path.join(home, "heartbeat.json"), "utf8"));
    expect(result.continuous.called).toBe(true);
    expect(heart.pid).toBe(process.pid);
    expect(heart.ppid).toBe(process.ppid);
    expect(heart.startedAt).toEqual(expect.any(String));
    expect(heart.build.version).toBe(loadedBuild().version);
    expect(heart.build.modules.map((item) => item.file)).toContain("keepWorking.js");
    expect(heart.memoryMatchesDisk).toBe(memoryMatchesDisk());
    expect(heart.keepWorking).toMatchObject({ active: true, called: true });
    expect(heart.lastScanAt).toEqual(expect.any(Number));
    expect(heart.queue).toEqual(expect.any(Object));
    expect(heart.activeArmies).toBe(0);
    expect(loadedBuild()).toBe(loadedBuild());
  });

  it("keeps plan records when a second isolated runner starts after the first exits", () => {
    const home = mkdtempSync(path.join(tmpdir(), "buzzard-keep-"));
    writePlan(home, [stock("count")]);
    const first = createRunner({ home, idlePolls: 0, root: repoRoot }).run();
    expect(first.items[0].state).toBe("COMPLETED");
    const queueBefore = sha(path.join(home, "queue.json"));
    writeFileSync(path.join(home, "runner.lock"), "1\n");
    const blocked = createRunner({ home, idlePolls: 0, root: repoRoot }).run();
    expect(blocked).toMatchObject({ ok: false, code: "RUNNER_ALREADY_RUNNING" });
    expect(sha(path.join(home, "queue.json"))).toBe(queueBefore);
    const { unlinkSync } = require("node:fs");
    unlinkSync(path.join(home, "runner.lock"));
    const second = createRunner({ home, idlePolls: 0, root: repoRoot }).run();
    expect(second.items.filter((item) => item.planId === "count")).toHaveLength(1);
    expect(second.items[0].state).toBe("COMPLETED");
    expect(events(second, "TASK_COMPLETED")).toHaveLength(0);
    expect(sha(path.join(home, "queue.json"))).toBe(queueBefore);
  });
});
