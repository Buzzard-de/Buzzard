import { createHash } from "node:crypto";
import { EventEmitter } from "node:events";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { backoffMs, BACKOFF_CAP_MS, PROGRAM_HOURS, PROGRAM_DEADLINE, PROGRAM_START } = require("../lib/workforce/runtime/policy");
const { createRunner } = require("../lib/workforce/runtime/runner");
const { superviseUntil } = require("../lib/workforce/runtime/watchdog");

const root = path.resolve(import.meta.dirname, "../..");
const protectedFiles = [
  "lib/categories/translations/catalog-locale.json",
  "docs/software-completion/C-01-human-label-review.json",
];
const before = Object.fromEntries(protectedFiles.map((file) => [file, hash(file)]));

function hash(relative) {
  return createHash("sha256").update(readFileSync(path.join(root, relative))).digest("hex");
}

function writeTasks(home, tasks) {
  writeFileSync(path.join(home, "plan.json"), `${JSON.stringify({ tasks })}\n`);
}

describe("eight day workforce clock", () => {
  it("caps restart waits and keeps the 192 hour deadline fixed", () => {
    expect(PROGRAM_HOURS).toBe(192);
    expect(Date.parse(PROGRAM_DEADLINE) - Date.parse(PROGRAM_START)).toBe(192 * 60 * 60 * 1000);
    expect(backoffMs(1)).toBe(1000);
    expect(backoffMs(2)).toBe(2000);
    expect(backoffMs(3)).toBe(4000);
    expect(backoffMs(10)).toBe(BACKOFF_CAP_MS);
    expect(backoffMs(30)).toBe(BACKOFF_CAP_MS);
  });

  it("does not start a task after the deadline", () => {
    const home = mkdtempSync(path.join(tmpdir(), "buzzard-deadline-"));
    try {
      writeTasks(home, [{
        planId: "late",
        department: "stock",
        dependsOn: [],
        payload: { onHand: 1, reorderPoint: 2 },
      }]);
      const runner = createRunner({ home, deadlineAt: Date.now() - 1 });
      const result = runner.run();
      expect(result.code).toBe("DEADLINE_REACHED");
      expect(result.events.some((event) => event.event === "TASK_STARTED")).toBe(false);
      expect(result.catalogWrite).toBe(false);
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });

  it("records a failed translation gate and still completes the next task", () => {
    const home = mkdtempSync(path.join(tmpdir(), "buzzard-gate-"));
    try {
      writeTasks(home, [
        {
          planId: "translate",
          department: "translation",
          dependsOn: [],
          payload: { text: "Ölfilter", sourceLocale: "de", targetLocale: "en" },
        },
        {
          planId: "count",
          department: "stock",
          dependsOn: [],
          payload: { onHand: 2, reorderPoint: 5 },
        },
      ]);
      const result = createRunner({ home }).run();
      expect(result).toMatchObject({ ok: false, code: "PLAN_SETTLED", failed: ["translate"] });
      expect(result.items.find((item) => item.planId === "translate")).toMatchObject({
        state: "FAILED",
        code: "MODEL_NOT_INSTALLED",
      });
      expect(result.items.find((item) => item.planId === "count")).toMatchObject({
        state: "COMPLETED",
        code: "STOCK_SUGGESTION_READY",
      });
      expect(result.events.some((event) => event.commercialStarted === true)).toBe(false);
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });

  it("blocks a commercial payload and continues with an independent task", () => {
    const home = mkdtempSync(path.join(tmpdir(), "buzzard-commerce-"));
    try {
      writeTasks(home, [
        {
          planId: "buy",
          department: "marketing",
          dependsOn: [],
          payload: { text: "place purchase order" },
        },
        {
          planId: "count",
          department: "stock",
          dependsOn: [],
          payload: { onHand: 3, reorderPoint: 3 },
        },
      ]);
      const result = createRunner({ home }).run();
      expect(result).toMatchObject({ ok: false, code: "PLAN_SETTLED", blocked: ["buy"] });
      expect(result.items.find((item) => item.planId === "buy")).toMatchObject({ state: "BLOCKED", code: "COMMERCIAL_BLOCKED" });
      expect(result.items.find((item) => item.planId === "count").state).toBe("COMPLETED");
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });

  it("waits longer after each crash and stops at the crash cap", async () => {
    const home = mkdtempSync(path.join(tmpdir(), "buzzard-backoff-"));
    try {
      let nowMs = 0;
      let spawns = 0;
      const sleeps = [];
      const result = await superviseUntil({
        home,
        cliPath: "unused",
        deadlineAt: 100_000,
        maxCrashes: 3,
        pollMs: 60_000,
        staleMs: 60_000,
        now: () => nowMs,
        sleepImpl: async (ms) => {
          sleeps.push(ms);
          nowMs += ms;
        },
        spawnImpl: () => {
          spawns += 1;
          const child = new EventEmitter();
          child.stdout = new EventEmitter();
          child.stderr = new EventEmitter();
          child.pid = 4000 + spawns;
          child.kill = () => {};
          setImmediate(() => child.emit("exit", null, "SIGKILL"));
          return child;
        },
      });
      expect(result.code).toBe("RESTART_LIMIT");
      expect(spawns).toBe(3);
      expect(sleeps).toEqual([1000, 2000]);
      const errors = readFileSync(path.join(home, "errors.jsonl"), "utf8").trim().split("\n").map((line) => JSON.parse(line));
      expect(errors.map((row) => row.backoffMs)).toEqual([1000, 2000, 4000]);
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });

  it("does not spawn a runner after the deadline", async () => {
    const home = mkdtempSync(path.join(tmpdir(), "buzzard-stop-"));
    try {
      let spawns = 0;
      const result = await superviseUntil({
        home,
        cliPath: "unused",
        deadlineAt: 0,
        now: () => 1,
        spawnImpl: () => {
          spawns += 1;
          throw new Error("spawned after deadline");
        },
      });
      expect(spawns).toBe(0);
      expect(result.code).toBe("DEADLINE_REACHED");
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });

  it("does not change the approved catalog or C-01 file", () => {
    for (const file of protectedFiles) expect(hash(file)).toBe(before[file]);
  });
});
