import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { auditPlan } = require("../lib/workforce/autonomy/audit");
const { createAutonomy } = require("../lib/workforce/autonomy/orchestrator");
const { review } = require("../lib/workforce/autonomy/qa");
const { grant, MAX_CONCURRENT, ROLES } = require("../lib/workforce/autonomy/roster");
const { writeReport } = require("../lib/workforce/autonomy/report");
const { supervise, backoffMs } = require("../lib/workforce/autonomy/supervisor");
const { REAL_CATALOG } = require("../lib/workforce/catalogWriter");

const root = path.resolve(import.meta.dirname, "../..");
const cliPath = path.join(root, "server/lib/workforce/autonomy/cli.js");
const protectedFiles = [
  "lib/categories/translations/catalog-locale.json",
  "docs/software-completion/C-01-human-label-review.json",
];
const before = Object.fromEntries(protectedFiles.map((file) => [file, hash(file)]));

function hash(relative) {
  return createHash("sha256").update(readFileSync(path.join(root, relative))).digest("hex");
}

function fixture(home, { defect = false } = {}) {
  const tasks = [
    { id: "t1", title: "İlk iş", kind: "work", dependsOn: [] },
    { id: "t2", title: "İkinci iş", kind: "work", dependsOn: ["t1"] },
    { id: "t3", title: "Üçüncü iş", kind: "work", dependsOn: ["t2"] },
  ];
  if (defect) tasks.push({ id: "defect-1", title: "Bozuk kontrol", kind: "defect", dependsOn: ["t3"] });
  writeFileSync(path.join(home, "seed.json"), `${JSON.stringify({ tasks })}\n`);
  const project = path.join(home, "project");
  require("node:fs").mkdirSync(project, { recursive: true });
  writeFileSync(path.join(project, "gaps.json"), `${JSON.stringify([
    { id: "gap-coverage", title: "Eksik kayıt", kind: "work", priority: 5 },
    { id: "install-weights", title: "Model ağırlığı", human: true, code: "MODEL_NOT_INSTALLED" },
  ])}\n`);
}

describe("autonomous development", () => {
  it("phase 1 audits the finite plan and the model gate", () => {
    const home = path.join(root, "server/lib/workforce/records/eight-day");
    const audit = auditPlan({
      journalText: readFileSync(path.join(home, "journal.jsonl"), "utf8"),
      plan: JSON.parse(readFileSync(path.join(home, "plan.json"), "utf8")),
    });
    expect(audit.reason).toBe("FINITE_PLAN_NO_RESCAN");
    expect(audit.queueExhausted).toBe(true);
    expect(audit.completed).toBe(11);
    expect(audit.failed).toEqual([{ id: "d8-translation-gate", code: "MODEL_NOT_INSTALLED" }]);
    expect(audit.modelInstall).toBe("BLOCKED_EXTERNAL_DEPENDENCY");
    expect(audit.repeats).toEqual([]);
    expect(ROLES).toHaveLength(17);
    expect(MAX_CONCURRENT).toBe(6);
    expect(grant("dev_worker", "catalog.write").code).toBe("GRANT_FORBIDDEN");
    expect(grant("dev_worker", "qa.review").code).toBe("SELF_ESCALATION_DENIED");
  });

  it("phases 2 to 5 complete three tasks, scan a new gap, and block the model install", () => {
    const home = mkdtempSync(path.join(tmpdir(), "buzzard-auto-"));
    try {
      fixture(home);
      const first = createAutonomy({ home }).run();
      const completed = first.snapshot.tasks.filter((task) => task.status === "COMPLETED").map((task) => task.id);
      expect(completed).toEqual(["t1", "t2", "t3", "gap-coverage"]);
      expect(first.snapshot.tasks.every((task) => task.qa === "PASS" && task.tests.every((item) => item.passed === true))).toBe(true);
      expect(first.snapshot.human.map((task) => task.id)).toEqual(["install-weights"]);
      expect(first.snapshot.human[0].code).toBe("MODEL_NOT_INSTALLED");
      expect(readFileSync(path.join(home, "work.log"), "utf8").trim().split("\n")).toEqual(completed);
      const second = createAutonomy({ home }).run();
      expect(second.steps.at(-1).code).toBe("IDLE_SCANNED");
      expect(readFileSync(path.join(home, "work.log"), "utf8").trim().split("\n")).toHaveLength(4);
      const report = writeReport(second.snapshot);
      expect(report.completed).toHaveLength(4);
      expect(report.heartbeatEvents).toBe(0);
      expect(report.calendarLimit).toBeNull();
      expect(report.human[0].id).toBe("install-weights");
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });

  it("phase 5 stops a failing task after three QA failures", () => {
    const home = mkdtempSync(path.join(tmpdir(), "buzzard-defect-"));
    try {
      fixture(home, { defect: true });
      const result = createAutonomy({ home }).run();
      const stopped = result.snapshot.human.find((task) => task.id === "defect-1");
      expect(stopped.attempts).toBe(3);
      expect(stopped.qa).toBe("FAIL");
      expect(stopped.rootCause).toContain("TEST_FAILED");
      expect(result.snapshot.tasks.some((task) => task.id === "defect-1")).toBe(false);
      const again = createAutonomy({ home }).run();
      expect(again.snapshot.human.find((task) => task.id === "defect-1").attempts).toBe(3);
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });

  it("phase 6 restarts a crashed runner without repeating a completed task", async () => {
    const home = mkdtempSync(path.join(tmpdir(), "buzzard-crash-"));
    try {
      fixture(home);
      const supervised = await supervise({
        home,
        cliPath,
        env: { CRASH_AFTER_COMPLETIONS: "1" },
        sleepImpl: async () => {},
      });
      expect(backoffMs(1)).toBe(1000);
      expect(supervised.ok).toBe(true);
      expect(supervised.generations.map((item) => item.code)).toEqual([86, 0]);
      const store = JSON.parse(readFileSync(path.join(home, "autonomy-store.json"), "utf8"));
      const completed = store.tasks.filter((task) => task.status === "COMPLETED").map((task) => task.id);
      expect(completed).toEqual(["t1", "t2", "t3", "gap-coverage"]);
      const counts = {};
      for (const id of readFileSync(path.join(home, "work.log"), "utf8").trim().split("\n")) counts[id] = (counts[id] || 0) + 1;
      expect(counts.t1).toBe(1);
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  }, 20_000);

  it("phase 7 waits instead of starting work when memory is over the limit", () => {
    const home = mkdtempSync(path.join(tmpdir(), "buzzard-resource-"));
    try {
      fixture(home);
      const engine = createAutonomy({ home, limits: { rss: 1 } });
      engine.seed();
      expect(engine.tick().code).toBe("RESOURCE_WAIT");
      expect(engine.store.snapshot().tasks.every((task) => task.status === "READY")).toBe(true);
      const heldHome = mkdtempSync(path.join(tmpdir(), "buzzard-cap-"));
      const held = createAutonomy({ home: heldHome });
      for (let index = 0; index < 7; index += 1) {
        held.store.add({ id: `h${index}`, title: `h${index}`, kind: "work", priority: 0, dependsOn: [], status: "READY", attempts: 0, hold: true });
      }
      const codes = [];
      for (let index = 0; index < 7; index += 1) codes.push(held.tick().code);
      expect(codes.filter((code) => code === "HOLD")).toHaveLength(MAX_CONCURRENT);
      expect(codes.at(-1)).toBe("CAPACITY");
      rmSync(heldHome, { recursive: true, force: true });
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });

  it("rejects a developer approving their own untested work", () => {
    expect(review({ producerId: "dev_worker", reviewerId: "dev_worker", result: { tests: [{ passed: true }] } }).code).toBe("SELF_APPROVAL_FORBIDDEN");
    expect(review({ producerId: "dev_worker", reviewerId: "qa_independent", result: { tests: [] } }).code).toBe("UNTESTED");
    expect(createAutonomy({ home: path.dirname(REAL_CATALOG) }).code).toBe("CATALOG_WRITE_NOT_ARMED");
  });

  it("does not change the approved catalog or C-01 file", () => {
    for (const file of protectedFiles) expect(hash(file)).toBe(before[file]);
  });
});
