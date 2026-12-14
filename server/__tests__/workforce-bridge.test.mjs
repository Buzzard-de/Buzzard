import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { createRunner } = require("../lib/workforce/runtime/runner");
const { supervise } = require("../lib/workforce/runtime/watchdog");
const { autonomyAllowed, LIVE_HOME } = require("../lib/workforce/runtime/autonomyBridge");
const { REAL_CATALOG } = require("../lib/workforce/catalogWriter");

const root = path.resolve(import.meta.dirname, "../..");
const cliPath = path.join(root, "server/lib/workforce/runtime/cli.js");
const protectedFiles = [
  "lib/categories/translations/catalog-locale.json",
  "docs/software-completion/C-01-human-label-review.json",
  "server/lib/workforce/records/eight-day/plan.json",
];
const before = Object.fromEntries(protectedFiles.map((file) => [file, hash(file)]));

function hash(relative) {
  return createHash("sha256").update(readFileSync(path.join(root, relative))).digest("hex");
}

function writeHome(home, { defect = false } = {}) {
  writeFileSync(path.join(home, "plan.json"), `${JSON.stringify({
    maxConcurrent: 6,
    tasks: [{
      planId: "classify",
      department: "category",
      dependsOn: [],
      payload: { categoryId: "cat-05-02", sourceText: "Ölfilter", active: true },
    }],
  })}\n`);
  writeFileSync(path.join(home, "autonomy.json"), `${JSON.stringify({ enabled: true })}\n`);
  const tasks = [
    { id: "t1", title: "İlk iş", kind: "work", dependsOn: [] },
    { id: "t2", title: "İkinci iş", kind: "work", dependsOn: ["t1"] },
    { id: "t3", title: "Üçüncü iş", kind: "work", dependsOn: ["t2"] },
  ];
  if (defect) tasks.push({ id: "defect-1", title: "Bozuk kontrol", kind: "defect", dependsOn: ["t3"] });
  writeFileSync(path.join(home, "seed.json"), `${JSON.stringify({ tasks })}\n`);
  const project = path.join(home, "project");
  mkdirSync(project, { recursive: true });
  writeFileSync(path.join(project, "gaps.json"), `${JSON.stringify([
    { id: "gap-coverage", title: "Eksik kayıt", kind: "work", priority: 5 },
    { id: "install-weights", title: "Model ağırlığı", human: true, code: "MODEL_NOT_INSTALLED" },
  ])}\n`);
}

function journal(home) {
  return readFileSync(path.join(home, "journal.jsonl"), "utf8").trim().split("\n").map((line) => JSON.parse(line));
}

describe("runner autonomy bridge", () => {
  it("keeps the live eight-day home locked even when autonomy is requested", () => {
    expect(autonomyAllowed(LIVE_HOME, true).code).toBe("LIVE_HOME_LOCKED");
    expect(readFileSync(cliPath, "utf8").includes('autonomy: process.env.BUZZARD_AUTONOMY === "1"')).toBe(true);
    expect(readFileSync(path.join(root, "server/lib/workforce/runtime/cli.js"), "utf8").includes("BUZZARD_AUTONOMY")).toBe(true);
    const superviseBlock = readFileSync(cliPath, "utf8").split('command === "supervise"')[1].split("} else if")[0];
    expect(superviseBlock.includes("BUZZARD_AUTONOMY")).toBe(false);
  });

  it("does not scan when the runner is not opted in", () => {
    const home = mkdtempSync(path.join(tmpdir(), "buzzard-bridge-off-"));
    try {
      writeHome(home);
      const result = createRunner({ home, autonomy: false }).run();
      expect(result.code).toBe("PLAN_DONE");
      expect(existsSync(path.join(home, "autonomy-store.json"))).toBe(false);
      expect(journal(home).some((row) => row.event === "AUTONOMY_STEP")).toBe(false);
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });

  it("completes the plan, scans a gap, and stops a failing task", () => {
    const home = mkdtempSync(path.join(tmpdir(), "buzzard-bridge-"));
    try {
      writeHome(home, { defect: true });
      const first = createRunner({ home, autonomy: true }).run();
      expect(first.code).toBe("PLAN_DONE");
      const rows = journal(home);
      expect(rows.filter((row) => row.event === "TASK_COMPLETED" && row.planId === "classify")).toHaveLength(1);
      const steps = rows.filter((row) => row.event === "AUTONOMY_STEP");
      expect(steps.map((row) => row.taskId)).toEqual(["t1", "t2", "t3", "defect-1", "defect-1", "defect-1", "gap-coverage"]);
      expect(steps.filter((row) => row.taskId === "defect-1" && row.stopped === true)).toHaveLength(1);
      expect(steps.find((row) => row.taskId === "gap-coverage").qa).toBe("PASS");
      const log = readFileSync(path.join(home, "work.log"), "utf8").trim().split("\n");
      expect(log).toEqual(["t1", "t2", "t3", "gap-coverage"]);
      expect(existsSync(path.join(home, "src", "gap-coverage.js"))).toBe(true);
      const store = JSON.parse(readFileSync(path.join(home, "autonomy-store.json"), "utf8"));
      expect(store.human.map((task) => task.id).sort()).toEqual(["defect-1", "install-weights"]);
      expect(store.human.find((task) => task.id === "install-weights").code).toBe("MODEL_NOT_INSTALLED");
      expect(store.human.find((task) => task.id === "defect-1").attempts).toBe(3);
      const second = createRunner({ home, autonomy: true }).run();
      expect(second.code).toBe("PLAN_DONE");
      expect(readFileSync(path.join(home, "work.log"), "utf8").trim().split("\n")).toEqual(log);
      expect(journal(home).filter((row) => row.event === "TASK_COMPLETED" && row.planId === "classify")).toHaveLength(1);
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });

  it("restarts through the watchdog without repeating a completed task", async () => {
    const home = mkdtempSync(path.join(tmpdir(), "buzzard-bridge-watch-"));
    try {
      writeHome(home);
      const watched = await supervise({
        home,
        cliPath,
        env: { BUZZARD_AUTONOMY: "1", CRASH_AFTER_COMPLETIONS: "1" },
      });
      expect(watched.ok).toBe(true);
      expect(watched.generations.map((item) => item.code)).toEqual([86, 0]);
      const rows = journal(home);
      expect(rows.filter((row) => row.event === "TASK_COMPLETED" && row.planId === "classify")).toHaveLength(1);
      const counts = {};
      for (const id of readFileSync(path.join(home, "work.log"), "utf8").trim().split("\n")) counts[id] = (counts[id] || 0) + 1;
      expect(counts).toEqual({ t1: 1, t2: 1, t3: 1, "gap-coverage": 1 });
      expect(rows.some((row) => row.event === "PLAN_DONE")).toBe(true);
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  }, 20_000);

  it("does not change the catalog, C-01, or the live plan", () => {
    expect(path.basename(REAL_CATALOG)).toBe("catalog-locale.json");
    for (const file of protectedFiles) expect(hash(file)).toBe(before[file]);
  });
});
