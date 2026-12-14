import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { createRunner } = require("../lib/workforce/runtime/runner");
const { createSnapshot, verifySnapshot } = require("../lib/workforce/runtime/rollback");
const { loadedBuild } = require("../lib/workforce/runtime/buildInfo");
const { describePermit, evaluatePermit, PERMIT_MAX_MS } = require("../lib/workforce/runtime/homeLock");
const { LIVE_HOME } = require("../lib/workforce/runtime/autonomyBridge");
const { rehearseCutover, requestSafeStop, containSupervisorCrash, rollbackOrLock, appendAudit, queueConsistent } = require("../lib/workforce/runtime/controlledCutover");

const repoRoot = path.resolve(import.meta.dirname, "../..");
const catalogPath = path.join(repoRoot, "lib/categories/translations/catalog-locale.json");

function sha(file) {
  return createHash("sha256").update(readFileSync(file)).digest("hex");
}

function homeWithWork() {
  const home = mkdtempSync(path.join(tmpdir(), "buzzard-cutover-"));
  writeFileSync(path.join(home, "plan.json"), `${JSON.stringify({
    maxConcurrent: 6,
    tasks: [{ planId: "count", department: "stock", dependsOn: [], payload: { onHand: 4, reorderPoint: 2 } }],
  })}\n`);
  writeFileSync(path.join(home, "queue.json"), `${JSON.stringify({
    tasks: [{
      id: "active-1",
      state: "LEASED",
      leaseOwner: "stock_profile",
      attempts: 0,
      maxAttempts: 3,
      idempotencyKey: "active-lease",
      department: "stock",
    }],
    messages: [],
  })}\n`);
  return home;
}

describe("controlled cutover preparation", () => {
  it("keeps the live home locked and does not write it", () => {
    const beforeHeart = sha(path.join(LIVE_HOME, "heartbeat.json"));
    const beforeQueue = sha(path.join(LIVE_HOME, "queue.json"));
    const blocked = createRunner({ home: LIVE_HOME, idlePolls: 0 });
    expect(blocked).toMatchObject({ ok: false, code: "LIVE_HOME_LOCKED", processTouched: false, cutoverAllowed: false });
    expect(sha(path.join(LIVE_HOME, "heartbeat.json"))).toBe(beforeHeart);
    expect(sha(path.join(LIVE_HOME, "queue.json"))).toBe(beforeQueue);
    expect(rehearseCutover({ home: LIVE_HOME }).code).toBe("LIVE_HOME_LOCKED");
    expect(appendAudit(LIVE_HOME, { event: "NOPE" }).code).toBe("LIVE_HOME_LOCKED");
    expect(existsSync(path.join(LIVE_HOME, "cutover-audit.jsonl"))).toBe(false);
  });

  it("refuses a process change without a permit, including the live pids", () => {
    const home = homeWithWork();
    const denied = createRunner({ home, protectedHome: true, permit: null, idlePolls: 0 });
    expect(denied).toMatchObject({ ok: false, code: "LIVE_HOME_LOCKED", processTouched: false });
    expect(requestSafeStop(2236690, () => "SIGTERM")).toMatchObject({ ok: false, code: "LIVE_PID_FORBIDDEN", signal: null });
    expect(requestSafeStop(2113730, () => "SIGKILL")).toMatchObject({ code: "LIVE_PID_FORBIDDEN" });
    expect(requestSafeStop(2113478, () => "SIGTERM").ok).toBe(false);
    const described = describePermit({ home: LIVE_HOME, snapshotDir: home, snapshotDigest: "abc", ttlMs: 60_000 });
    expect(described.executable).toBe(false);
    expect(described.permit.home).toBe(LIVE_HOME);
    expect(describePermit({ home, snapshotDir: home, snapshotDigest: "abc", ttlMs: PERMIT_MAX_MS + 1 }).code).toBe("PERMIT_WINDOW_INVALID");
  });

  it("rejects a missing or damaged snapshot before any cutover", () => {
    const home = homeWithWork();
    const dest = mkdtempSync(path.join(tmpdir(), "buzzard-cutover-snap-"));
    expect(evaluatePermit({ approved: true, home, snapshotDir: path.join(dest, "missing"), snapshotDigest: "none", issuedAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 60_000).toISOString(), executable: true }).code).toBe("SNAPSHOT_INVALID");
    const shot = createSnapshot(home, dest, { catalogPath, build: loadedBuild().version, repoRoot });
    writeFileSync(path.join(dest, "queue.json"), "{\"tasks\":[\"tampered\"]}\n");
    expect(verifySnapshot(dest).code).toBe("SNAPSHOT_MISMATCH");
    const locked = rollbackOrLock(dest, home);
    expect(locked).toMatchObject({ ok: false, code: "SNAPSHOT_MISMATCH", locked: true, cutoverAllowed: false });
    expect(readFileSync(path.join(home, "queue.json"), "utf8")).toContain("active-1");
    const audit = readFileSync(path.join(home, "cutover-audit.jsonl"), "utf8");
    expect(audit).toContain("ROLLBACK_REJECTED");
    expect(shot.manifest.memoryRestorableByCopy).toBe(false);
  });

  it("verifies the snapshot hash and rehearses the controlled procedure", () => {
    const home = homeWithWork();
    const signals = [];
    const result = rehearseCutover({
      home,
      catalogPath,
      repoRoot,
      observation: {
        runnerPid: 9001,
        runnerPpid: 9000,
        supervisorPid: 8999,
        supervisorVersion: loadedBuild().version,
        startedAt: new Date().toISOString(),
      },
      stopper: (pid) => {
        signals.push(pid);
        return "SIGTERM";
      },
    });
    expect(result).toMatchObject({ ok: true, code: "REHEARSAL_PASSED", appliedToLive: false, cutoverAllowed: false, processRestarted: false, memoryRestored: false });
    expect(result.steps.map((item) => item.status)).toEqual(Array(12).fill("PASS"));
    expect(result.steps.map((item) => item.id)).toContain("safeStop");
    expect(signals).toEqual([9001]);
    const snapStep = result.steps.find((item) => item.id === "snapshot");
    expect(snapStep.digest).toMatch(/^[a-f0-9]{64}$/);
    const heart = JSON.parse(readFileSync(path.join(home, "heartbeat.json"), "utf8"));
    expect(heart.build.version).toBe(loadedBuild().version);
    expect(heart.keepWorking.called).toBe(true);
    expect(heart.pid).toBe(process.pid);
    expect(heart.ppid).toBe(process.ppid);
    const tasks = JSON.parse(readFileSync(path.join(home, "queue.json"), "utf8")).tasks;
    expect(tasks.some((task) => task.id === "active-1")).toBe(true);
    expect(queueConsistent(home).ok).toBe(true);
    expect(readFileSync(path.join(home, "cutover-audit.jsonl"), "utf8")).toContain("REHEARSAL_PASSED");
  });

  it("does not spawn another runner while a child is still open", () => {
    let spawned = 0;
    const contained = containSupervisorCrash({
      child: { exitCode: null },
      spawnImpl: () => { spawned += 1; },
    });
    expect(contained).toMatchObject({ ok: true, code: "CRASH_CONTAINED", spawned: false, locked: true, cutoverAllowed: false });
    expect(spawned).toBe(0);
  });

  it("stays locked when rollback fails and restores when the snapshot is intact", () => {
    const home = homeWithWork();
    const dest = mkdtempSync(path.join(tmpdir(), "buzzard-cutover-restore-"));
    const shot = createSnapshot(home, dest, { catalogPath, repoRoot, build: loadedBuild().version });
    expect(verifySnapshot(dest)).toMatchObject({ ok: true, backupVerified: true, cutoverAllowed: false });
    expect(shot.manifest.digest).toBe(verifySnapshot(dest).manifest.digest);
    expect(shot.manifest.recreation.memoryRestorableByCopy).toBe(false);
    expect(shot.manifest.languages.length).toBeGreaterThan(0);
    writeFileSync(path.join(home, "queue.json"), "{\"tasks\":[]}\n");
    const restored = rollbackOrLock(dest, home);
    expect(restored).toMatchObject({ ok: true, processRestarted: false, memoryRestored: false, cutoverAllowed: false });
    expect(readFileSync(path.join(home, "queue.json"), "utf8")).toContain("active-1");
    const expired = evaluatePermit({ ...describePermit({ home, snapshotDir: dest, snapshotDigest: shot.manifest.digest, ttlMs: 1000 }).permit }, { now: Date.now() + 5000 });
    expect(expired.code).toBe("PERMIT_EXPIRED");
  });
});
