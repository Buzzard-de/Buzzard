import { spawn } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { afterAll, describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const { readHeartbeat, attachWatch, superviseUntil } = require("../lib/workforce/runtime/watchdog.js");
const { readProcIdentity } = require("../lib/workforce/runtime/runnerSlot.js");
const { writeProgramStatus } = require("../lib/workforce/runtime/dayRecord.js");
const { LIVE_HOME } = require("../lib/workforce/runtime/autonomyBridge.js");

const children = [];

function hold() {
  const child = spawn(process.execPath, ["-e", "setInterval(() => {}, 1000);"], { stdio: "ignore" });
  children.push(child);
  return child;
}

afterAll(() => {
  for (const child of children) child.kill("SIGTERM");
});

describe("day 7 watchdog attach", () => {
  it("treats a torn heartbeat as unreadable instead of crashing", () => {
    const home = mkdtempSync(path.join(tmpdir(), "buzzard-heart-"));
    writeFileSync(path.join(home, "heartbeat.json"), "{\"pid\":1");
    expect(readHeartbeat(home)).toBeNull();
  });

  it("watches an existing runner without spawning another", async () => {
    const home = mkdtempSync(path.join(tmpdir(), "buzzard-watch-"));
    const child = hold();
    await new Promise((resolve) => child.once("spawn", resolve));
    const identity = readProcIdentity(child.pid);
    mkdirSync(path.join(home, "runner.slot"));
    writeFileSync(path.join(home, "runner.slot", "owner.json"), JSON.stringify({
      phase: "RUNNING",
      supervisorPid: 1,
      supervisorStartTicks: "1",
      pid: child.pid,
      startTicks: identity.startTicks,
    }));
    const result = await attachWatch({ home, deadlineAt: Date.now() + 60_000, pollMs: 1, maxBeats: 1, sleepImpl: async () => {} });
    expect(result).toMatchObject({ ok: true, code: "ATTACHED", spawned: false, beats: 1, runnerPid: child.pid, cutoverAllowed: false });
    const service = JSON.parse(readFileSync(path.join(home, "service.json"), "utf8"));
    expect(service).toMatchObject({ phase: "WATCHING", runnerPid: child.pid, attached: true, spawned: false, catalogWrite: false, commercialStarted: false });
    expect(readFileSync(path.join(home, "runner.slot", "owner.json"), "utf8")).toContain(String(child.pid));
  });

  it("refuses a dead slot and still locks a new supervisor on the live home", async () => {
    const home = mkdtempSync(path.join(tmpdir(), "buzzard-watch-dead-"));
    mkdirSync(path.join(home, "runner.slot"));
    writeFileSync(path.join(home, "runner.slot", "owner.json"), JSON.stringify({ pid: 999999, startTicks: "1" }));
    const refused = await attachWatch({ home, deadlineAt: Date.now() + 1000, maxBeats: 1 });
    expect(refused).toMatchObject({ ok: false, code: "RUNNER_NOT_ATTACHABLE", spawned: false, processTouched: false });
    const locked = await superviseUntil({ home: LIVE_HOME, cliPath: "cli.js", deadlineAt: Date.now() + 1000, pollMs: 60_000 });
    expect(locked).toMatchObject({ ok: false, code: "LIVE_HOME_LOCKED", generations: [], processTouched: false, cutoverAllowed: false });
  });
});

describe("eight-day program status", () => {
  it("writes the eight-day status without replacing the permanent registry file", () => {
    const home = mkdtempSync(path.join(tmpdir(), "buzzard-status-"));
    writeFileSync(path.join(home, "clock.json"), JSON.stringify({
      startedAt: "2026-12-07T19:58:00.000Z",
      deadlineAt: "2026-12-15T19:58:00.000Z",
      weightsInstalled: false,
    }));
    writeFileSync(path.join(home, "plan-state.json"), JSON.stringify({
      items: [
        { planId: "d8-category", state: "COMPLETED", code: "CATEGORY_CLASSIFIED" },
        { planId: "d8-translation-gate", state: "FAILED", code: "MODEL_NOT_INSTALLED" },
      ],
    }));
    const written = writeProgramStatus({
      home,
      now: Date.parse("2026-12-13T15:00:00.000Z"),
      readiness: { code: "MODEL_NOT_INSTALLED", ctranslate2: false, sentencepiece: false },
    });
    expect(written.ok).toBe(true);
    expect(written.code).toBe("MODEL_NOT_INSTALLED");
    const stored = JSON.parse(readFileSync(written.path, "utf8"));
    expect(stored.summary).toMatchObject({ done: 1, failed: 1, weightsInstalled: false, liveTranslation: false, commercialExecution: "BLOCKED" });
    expect(stored.deadlineAt).toBe("2026-12-15T19:58:00.000Z");
    expect(writeProgramStatus({
      home: path.resolve("server/lib/workforce/records"),
      now: Date.now(),
    }).code).toBe("PERMANENT_STATUS_UNCHANGED");
  });
});
