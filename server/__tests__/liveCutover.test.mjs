import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { EventEmitter } from "node:events";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { createRunner } = require("../lib/workforce/runtime/runner");
const { superviseUntil } = require("../lib/workforce/runtime/watchdog");
const { createSnapshot, verifySnapshot, restoreSnapshot } = require("../lib/workforce/runtime/rollback");
const { openRunnerSlot, readProcIdentity } = require("../lib/workforce/runtime/runnerSlot");
const { LIVE_HOME } = require("../lib/workforce/runtime/autonomyBridge");
const { redactValue } = require("../lib/workforce/runtime/redact");
const {
  issueLiveCutoverPermit,
  consumeLiveCutoverPermit,
  restoreProvenFile,
} = require("../lib/workforce/runtime/liveCutover");

const repoRoot = path.resolve(import.meta.dirname, "../..");
const cli = path.resolve(import.meta.dirname, "../lib/workforce/runtime/cli.js");
const modulePath = path.resolve(import.meta.dirname, "../lib/workforce/runtime/liveCutover.js");
const liveRecords = path.join(LIVE_HOME, "..");

function sha(file) {
  return createHash("sha256").update(readFileSync(file)).digest("hex");
}

function liveHashes() {
  return {
    plan: sha(path.join(LIVE_HOME, "plan.json")),
    queue: sha(path.join(LIVE_HOME, "queue.json")),
    journal: sha(path.join(LIVE_HOME, "journal.jsonl")),
    errors: sha(path.join(LIVE_HOME, "errors.jsonl")),
    day: sha(path.join(liveRecords, "day-1.md")),
    catalog: sha(path.join(repoRoot, "lib/categories/translations/catalog-locale.json")),
  };
}

function stage() {
  const home = mkdtempSync(path.join(tmpdir(), "buzzard-cutover-home-"));
  const shot = mkdtempSync(path.join(tmpdir(), "buzzard-cutover-shot-"));
  writeFileSync(path.join(home, "plan.json"), `${JSON.stringify({ tasks: [{ planId: "count", department: "stock", payload: { onHand: 4, reorderPoint: 2 } }] })}\n`);
  writeFileSync(path.join(home, "queue.json"), "{\"tasks\":[]}\n");
  const snap = createSnapshot(home, shot);
  const issued = issueLiveCutoverPermit({ home, snapshotDir: shot });
  return { home, shot, snap, issued };
}

describe("single-use live cutover", () => {
  it("keeps the real live home closed and masks a sample before any disk write", () => {
    const before = liveHashes();
    expect(createRunner({ home: LIVE_HOME, releaseSlotOnReturn: false }).code).toBe("LIVE_HOME_LOCKED");
    expect(openRunnerSlot(LIVE_HOME, {
      kind: "LIVE_CUTOVER_GRANT",
      protectHome: true,
      home: LIVE_HOME,
      supervisorPid: process.pid,
      supervisorStartTicks: readProcIdentity(process.pid).startTicks,
    }).code).toBe("LIVE_HOME_LOCKED");
    expect(existsSync(path.join(LIVE_HOME, "runner.slot"))).toBe(false);
    expect(existsSync(path.join(LIVE_HOME, "recovery.lock"))).toBe(false);
    const masked = JSON.stringify(redactValue({
      department: "customer",
      text: "Ada Lovelace ada@example.com 0176 12345678",
      iban: "DE89 3704 0044 0532 0130 00",
      card: "4242 4242 4242 4242",
    }));
    expect(masked).not.toContain("ada@example.com");
    expect(masked).not.toContain("0176");
    expect(masked).not.toContain("DE89");
    expect(masked).not.toContain("4242");
    const cliRun = spawnSync(process.execPath, [cli, "supervise", LIVE_HOME], {
      cwd: repoRoot,
      encoding: "utf8",
      timeout: 8000,
      env: { ...process.env, BUZZARD_LIVE_CUTOVER_PERMIT: "" },
    });
    expect(cliRun.stdout).toContain("LIVE_HOME_LOCKED");
    expect(cliRun.status).not.toBe(0);
    expect(existsSync(path.join(LIVE_HOME, "runner.slot"))).toBe(false);
    expect(liveHashes()).toEqual(before);
  });

  it("requires a verified backup and consumes the permit once", () => {
    const { home, shot, snap, issued } = stage();
    expect(snap.ok).toBe(true);
    expect(issued).toMatchObject({ ok: true, code: "LIVE_CUTOVER_ISSUED", cutoverAllowed: false, backupVerified: true });
    expect(issueLiveCutoverPermit({ home, snapshotDir: shot, helperPath: path.join(shot, "missing-helper") }).code).toBe("PIDFD_UNAVAILABLE");
    expect(issueLiveCutoverPermit({ home: LIVE_HOME, snapshotDir: shot }).code).toBe("PERMIT_HOME_MISMATCH");
    expect(consumeLiveCutoverPermit({ permitPath: issued.permitPath, home: LIVE_HOME }).code).toBe("RUNNER_STILL_ALIVE");
    expect(existsSync(issued.permitPath)).toBe(true);
    const first = consumeLiveCutoverPermit({ permitPath: issued.permitPath, home });
    expect(first).toMatchObject({ ok: true, code: "LIVE_CUTOVER_CONSUMED", backupVerified: true, cutoverAllowed: false });
    expect(consumeLiveCutoverPermit({ permitPath: issued.permitPath, home }).code).toBe("PERMIT_CONSUMED");
    expect(verifySnapshot(shot).ok).toBe(true);
  });

  it("starts one designated supervisor and refuses a second runner", async () => {
    const { home, issued } = stage();
    let spawns = 0;
    const started = await superviseUntil({
      home,
      liveHome: home,
      permitPath: issued.permitPath,
      cliPath: cli,
      deadlineAt: Date.now() + 10_000,
      maxGenerations: 1,
      steadyMs: 0,
      pollMs: 60_000,
      spawnImpl: () => {
        spawns += 1;
        const child = new EventEmitter();
        child.pid = 4000000 + spawns;
        child.stdout = new EventEmitter();
        child.stderr = new EventEmitter();
        setImmediate(() => child.emit("exit", 0, null));
        return child;
      },
    });
    expect(started.ok).toBe(true);
    expect(spawns).toBe(1);
    let secondSpawns = 0;
    const second = await superviseUntil({
      home,
      liveHome: home,
      permitPath: issued.permitPath,
      cliPath: cli,
      deadlineAt: Date.now() + 1000,
      spawnImpl: () => {
        secondSpawns += 1;
        throw new Error("second supervisor");
      },
    });
    expect(second.code).toBe("PERMIT_CONSUMED");
    expect(secondSpawns).toBe(0);
    const bare = await superviseUntil({
      home,
      liveHome: home,
      cliPath: cli,
      deadlineAt: Date.now() + 1000,
      spawnImpl: () => {
        throw new Error("unpermitted");
      },
    });
    expect(bare).toMatchObject({ ok: false, code: "LIVE_HOME_LOCKED", cutoverAllowed: false });
    const grantPath = path.join(path.dirname(issued.permitPath), "live-cutover-grant.json");
    const run = (label) => spawnSync(process.execPath, ["-e", "const {claimDelegatedRunner}=require(process.env.CUTOVER_MODULE); const r=claimDelegatedRunner({grantPath:process.env.CUTOVER_GRANT,home:process.env.CUTOVER_HOME}); process.stdout.write(JSON.stringify({ok:r.ok,code:r.code,label:process.env.CUTOVER_LABEL}));"], {
      encoding: "utf8",
      env: {
        ...process.env,
        CUTOVER_MODULE: modulePath,
        CUTOVER_GRANT: grantPath,
        CUTOVER_HOME: home,
        CUTOVER_LABEL: label,
      },
    });
    const winner = JSON.parse(run("one").stdout);
    const loser = JSON.parse(run("two").stdout);
    expect(winner).toMatchObject({ ok: true, code: "LIVE_RUNNER_ADMITTED" });
    expect(loser).toMatchObject({ ok: false, code: "RUNNER_STILL_ALIVE" });
  });

  it("restores only a hash-proven isolated copy", () => {
    const { home, shot } = stage();
    writeFileSync(path.join(home, "queue.json"), "{\"tasks\":[\"changed\"]}\n");
    const restored = restoreSnapshot(shot, home);
    expect(restored).toMatchObject({ ok: true, processRestarted: false, memoryRestored: false, cutoverAllowed: false });
    expect(readFileSync(path.join(home, "queue.json"), "utf8")).toContain("[]");
    const source = path.join(shot, "plan.json");
    const good = sha(source);
    const dest = path.join(shot, "restored-plan.json");
    expect(restoreProvenFile(source, dest, "0".repeat(64)).code).toBe("ROLLBACK_UNPROVEN");
    expect(existsSync(dest)).toBe(false);
    expect(restoreProvenFile(source, dest, good)).toMatchObject({ ok: true, code: "ROLLBACK_RESTORED", sha256: good });
    expect(sha(dest)).toBe(good);
    expect(restoreProvenFile(source, path.join(LIVE_HOME, "not-a-rollback.json"), good).code).toBe("LIVE_HOME_LOCKED");
    expect(existsSync(path.join(LIVE_HOME, "not-a-rollback.json"))).toBe(false);
    expect(restoreSnapshot(shot, LIVE_HOME).code).toBe("LIVE_HOME_LOCKED");
  });
});
