import { createHash } from "node:crypto";
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { createWorkforce } = require("../lib/workforce");
const { createQueue } = require("../lib/workforce/queue");
const { REAL_CATALOG } = require("../lib/workforce/catalogWriter");
const { createRunner } = require("../lib/workforce/runtime/runner");
const { supervise } = require("../lib/workforce/runtime/watchdog");

const root = path.resolve(import.meta.dirname, "../..");
const cliPath = path.join(root, "server/lib/workforce/runtime/cli.js");
const protectedFiles = [
  "lib/categories/translations/catalog-locale.json",
  "docs/software-completion/C-01-human-label-review.json",
];
const before = Object.fromEntries(protectedFiles.map((file) => [file, hash(file)]));

function hash(relative) {
  return createHash("sha256").update(readFileSync(path.join(root, relative))).digest("hex");
}

function plan() {
  return {
    maxConcurrent: 6,
    tasks: [
      {
        planId: "classify",
        department: "category",
        dependsOn: [],
        payload: { categoryId: "cat-05-02", sourceText: "Ölfilter", active: true },
      },
      {
        planId: "draft",
        department: "product",
        dependsOn: ["classify"],
        payload: { sku: "OF-1", title: "Ölfilter", categoryId: "cat-05-02" },
      },
      {
        planId: "count",
        department: "stock",
        dependsOn: ["draft"],
        payload: { onHand: 2, reorderPoint: 5 },
      },
    ],
  };
}

function writePlan(home) {
  writeFileSync(path.join(home, "plan.json"), `${JSON.stringify(plan(), null, 2)}\n`);
}

function journal(home) {
  return readFileSync(path.join(home, "journal.jsonl"), "utf8")
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line));
}

describe("workforce runtime", () => {
  it("leaves a submitted task queued until a runner takes it", async () => {
    const workforce = createWorkforce();
    const submitted = workforce.command.submit(workforce.human, {
      department: "stock",
      payload: { onHand: 2, reorderPoint: 5 },
    });
    await new Promise((resolve) => setTimeout(resolve, 80));
    expect(workforce.queue.get(submitted.task.id).state).toBe("QUEUED");
    expect(workforce.command.log.some((entry) => entry.type === "TASK_FINISHED")).toBe(false);
  });

  it("starts the next dependent task after the previous one completes", () => {
    const home = mkdtempSync(path.join(tmpdir(), "buzzard-runner-"));
    try {
      writePlan(home);
      const runner = createRunner({ home });
      const result = runner.run();
      expect(result.code).toBe("PLAN_DONE");
      const chain = result.events
        .filter((event) => event.event === "TASK_STARTED" || event.event === "TASK_COMPLETED")
        .map((event) => `${event.event}:${event.planId}`);
      expect(chain).toEqual([
        "TASK_STARTED:classify",
        "TASK_COMPLETED:classify",
        "TASK_STARTED:draft",
        "TASK_COMPLETED:draft",
        "TASK_STARTED:count",
        "TASK_COMPLETED:count",
      ]);
      expect(result.events.every((event) => event.catalogWrite !== true)).toBe(true);
      const draft = result.items.find((item) => item.planId === "draft");
      expect(runner.workforce.queue.get(draft.taskId).dependsOn).toEqual([
        result.items.find((item) => item.planId === "classify").taskId,
      ]);
      expect(result.items.map((item) => item.code)).toEqual([
        "CATEGORY_CLASSIFIED",
        "PRODUCT_DRAFT_READY",
        "STOCK_SUGGESTION_READY",
      ]);
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });

  it("resumes a leased task after the owning process is gone", () => {
    const home = mkdtempSync(path.join(tmpdir(), "buzzard-resume-"));
    try {
      const count = { ...plan().tasks[2], dependsOn: [] };
      writeFileSync(path.join(home, "plan.json"), `${JSON.stringify({ tasks: [count] })}\n`);
      const queue = createQueue({ maxConcurrent: 6, storePath: path.join(home, "queue.json") });
      const queued = queue.enqueue({
        id: "task_count",
        kind: "stock",
        department: "stock",
        specialty: "stock",
        assignee: "stock_profile",
        idempotencyKey: "count",
        payload: { onHand: 2, reorderPoint: 5 },
      });
      expect(queue.lease({ agentId: "stock_profile", now: Date.now(), ttlMs: 120_000 }).ok).toBe(true);
      expect(queue.get(queued.task.id).state).toBe("LEASED");
      const resumed = createQueue({ maxConcurrent: 6, storePath: path.join(home, "queue.json") });
      expect(resumed.recover(Date.now()).recovered).toBe(0);
      const runner = createRunner({ home });
      const result = runner.run();
      expect(result.code).toBe("PLAN_DONE");
      expect(result.items[0]).toMatchObject({ planId: "count", state: "COMPLETED", code: "STOCK_SUGGESTION_READY" });
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });

  it("picks up a task written to the plan after the runner has started", async () => {
    const home = mkdtempSync(path.join(tmpdir(), "buzzard-follow-"));
    let child = null;
    try {
      writeFileSync(path.join(home, "plan.json"), `${JSON.stringify({
        tasks: [plan().tasks[0]],
      })}\n`);
      child = spawn(process.execPath, [cliPath, "run", home], {
        env: { ...process.env, IDLE_POLLS: "20", IDLE_POLL_MS: "40" },
        stdio: ["ignore", "pipe", "pipe"],
      });
      const exitCode = new Promise((resolve) => child.once("exit", resolve));
      const seen = await new Promise((resolve, reject) => {
        const timer = setInterval(() => {
          try {
            const rows = journal(home);
            if (rows.some((row) => row.event === "TASK_COMPLETED" && row.planId === "classify")) {
              clearInterval(timer);
              resolve(rows);
            }
          } catch {
            // Journal appears when the child starts.
          }
        }, 20);
        child.once("exit", (code) => {
          clearInterval(timer);
          reject(new Error(`runner exited ${code} before the first task completed`));
        });
      });
      const nextPlan = JSON.parse(readFileSync(path.join(home, "plan.json"), "utf8"));
      nextPlan.tasks.push({
        planId: "label",
        department: "seo",
        dependsOn: ["classify"],
        payload: { title: "Ölfilter" },
      });
      writeFileSync(path.join(home, "plan.json"), `${JSON.stringify(nextPlan, null, 2)}\n`);
      expect(await exitCode).toBe(0);
      const rows = journal(home);
      expect(seen.some((row) => row.planId === "classify")).toBe(true);
      expect(rows.filter((row) => row.event === "TASK_COMPLETED").map((row) => row.planId)).toEqual(["classify", "label"]);
      expect(rows.some((row) => row.event === "PLAN_EXTENDED" && row.planId === "label")).toBe(true);
      expect(rows.find((row) => row.event === "TASK_COMPLETED" && row.planId === "label").code).toBe("SEO_DRAFT_READY");
    } finally {
      if (child && child.exitCode == null) child.kill("SIGKILL");
      rmSync(home, { recursive: true, force: true });
    }
  }, 20_000);

  it("restarts a crashed runner and continues from the completed task", async () => {
    const home = mkdtempSync(path.join(tmpdir(), "buzzard-crash-"));
    try {
      writePlan(home);
      const supervised = await supervise({
        home,
        cliPath,
        staleMs: 10_000,
        env: { CRASH_AFTER_COMPLETIONS: "1", HOLD_MS: "0" },
      });
      expect(supervised.ok).toBe(true);
      expect(supervised.generations).toHaveLength(2);
      expect(supervised.generations[0].code).toBe(86);
      expect(supervised.generations[1].code).toBe(0);
      const rows = journal(home);
      const firstPid = supervised.generations[0].pid;
      const secondPid = supervised.generations[1].pid;
      expect(firstPid).not.toBe(secondPid);
      const completedBy = (planId) => rows.find((row) => row.event === "TASK_COMPLETED" && row.planId === planId).pid;
      expect(completedBy("classify")).toBe(firstPid);
      expect(completedBy("draft")).toBe(secondPid);
      expect(completedBy("count")).toBe(secondPid);
      const order = rows
        .filter((row) => row.event === "TASK_COMPLETED")
        .map((row) => row.planId);
      expect(order).toEqual(["classify", "draft", "count"]);
      writeFileSync(path.join(root, "server/lib/workforce/records/runtime-diagnosis.json"), `${JSON.stringify({
        measuredAt: new Date().toISOString(),
        selfStart: false,
        crashResume: true,
        generations: supervised.generations.map((generation) => ({
          generation: generation.generation,
          pid: generation.pid,
          code: generation.code,
          signal: generation.signal,
        })),
        completionOrder: order,
        completionPids: {
          classify: completedBy("classify"),
          draft: completedBy("draft"),
          count: completedBy("count"),
        },
        catalogWrite: false,
      }, null, 2)}\n`);
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  }, 20_000);

  it("kills a frozen runner and lets the next process finish the plan", async () => {
    const home = mkdtempSync(path.join(tmpdir(), "buzzard-freeze-"));
    try {
      writePlan(home);
      const supervised = await supervise({
        home,
        cliPath,
        staleMs: 400,
        env: { HOLD_MS: "4000", CRASH_AFTER_COMPLETIONS: "0" },
      });
      expect(supervised.ok).toBe(true);
      expect(supervised.generations[0].signal).toBe("SIGKILL");
      expect(supervised.generations[1].code).toBe(0);
      const rows = journal(home);
      const frozenPid = supervised.generations[0].pid;
      expect(rows.some((row) => row.pid === frozenPid && row.event === "TASK_COMPLETED")).toBe(false);
      expect(rows.filter((row) => row.event === "TASK_COMPLETED").map((row) => row.planId)).toEqual([
        "classify",
        "draft",
        "count",
      ]);
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  }, 20_000);

  it("refuses a runtime directory inside the production catalog", () => {
    const runner = createRunner({ home: path.dirname(REAL_CATALOG) });
    expect(runner).toMatchObject({ ok: false, code: "CATALOG_WRITE_NOT_ARMED", catalogWrite: false });
  });

  it("does not change the approved catalog or C-01 file", () => {
    for (const file of protectedFiles) expect(hash(file)).toBe(before[file]);
  });
});
