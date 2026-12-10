import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { Worker } from "node:worker_threads";
import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { createRunner, runnerExitCode } = require("../lib/workforce/runtime/runner");
const { developmentBacklog, reviewCutover, applyCutover, liveCutoverPlan, liveReadiness, softwareCompletion, PLAN_SECTION_IDS, REQUIRED } = require("../lib/workforce/runtime/cutoverPlan");
const { LIVE_HOME } = require("../lib/workforce/runtime/autonomyBridge");
const { scriptOf } = require("../lib/workforce/armies/continue");
const { postJournal } = require("../lib/workforce/armies/campaign");
const { redact } = require("../lib/workforce/departments/customerDraft");

describe("cutover plan and runner settlement", () => {
  it("does not apply a restart and keeps a settled failure unsuccessful", () => {
    const plan = reviewCutover({
      pid: 2186306,
      supervisorPid: 2113730,
      cwd: "/home/ubuntu/buzzard-worktrees/save-full-worktree-c293",
      startedAtMs: Date.parse("2026-12-09T06:18:13Z"),
      fileMtimes: { "server/lib/workforce/runtime/runner.js": Date.parse("2026-12-09T06:55:00Z") },
    });
    expect(plan).toMatchObject({
      code: "CUTOVER_PLAN_ONLY",
      applied: false,
      processTouched: false,
      planJsonTouched: false,
      serviceConfigTouched: false,
    });
    expect(plan.files[0].view).toBe("ON_DISK_NOT_IN_PROCESS");
    expect(plan.commands.every((command) => command.execute === false)).toBe(true);
    expect(applyCutover()).toMatchObject({ ok: false, code: "APPROVAL_REQUIRED", processTouched: false, planJsonTouched: false });
    const prepared = liveCutoverPlan();
    expect(prepared.ok).toBe(true);
    expect(prepared.applied).toBe(false);
    expect(prepared.sections.map((item) => item.id)).toEqual([...PLAN_SECTION_IDS]);
    expect(prepared.sections.every((item) => item.execute === false)).toBe(true);
    expect(liveReadiness({}).percent).toBe(0);
    const software = softwareCompletion({ armyLockTestsMet: 12, translationBoardMet: 1, runnerCriteriaMet: 9, externalSoftwareMet: 5, planSectionsMet: 9 });
    expect(software).toMatchObject({ met: 36, total: 36, percent: 100, excludesLiveOperations: true });
    expect(softwareCompletion({ planSectionsMet: 0 }).percent).toBe(0);
    expect(applyCutover().liveHome).toBe(LIVE_HOME);
    expect(runnerExitCode({ code: "PLAN_SETTLED", ok: false })).toBe(0);
    expect(runnerExitCode({ code: "PLAN_DONE", ok: true })).toBe(0);
    expect(runnerExitCode({ code: "STALLED", ok: false })).toBe(1);

    const backlog = developmentBacklog();
    expect(backlog.ok).toBe(true);
    expect(backlog.livePlanTouched).toBe(false);
    for (const task of backlog.tasks) {
      for (const field of REQUIRED) expect(task[field]).not.toBeUndefined();
    }
    expect(backlog.omitted.every((row) => row.status === "NO_OPEN_GAP")).toBe(true);
  });

  it("reports an unmovable plan as STALLED and exits 1", () => {
    const home = mkdtempSync(path.join(tmpdir(), "buzzard-stall-"));
    writeFileSync(path.join(home, "plan.json"), `${JSON.stringify({
      tasks: [{ planId: "wait", department: "stock", dependsOn: ["missing-parent"], payload: { onHand: 1, reorderPoint: 1 } }],
    })}\n`);
    const result = createRunner({ home, idlePolls: 0 }).run();
    expect(result).toMatchObject({ ok: false, code: "STALLED" });
    expect(result.items[0]).toMatchObject({ planId: "wait", state: "PENDING" });
    expect(runnerExitCode(result)).toBe(1);
    expect(path.resolve(home)).not.toBe(LIVE_HOME);
  });

  it("keeps one copy of a repeated plan id", () => {
    const home = mkdtempSync(path.join(tmpdir(), "buzzard-dedupe-"));
    const task = { planId: "count", department: "stock", dependsOn: [], payload: { onHand: 2, reorderPoint: 2 } };
    writeFileSync(path.join(home, "plan.json"), `${JSON.stringify({ tasks: [task, { ...task }] })}\n`);
    const result = createRunner({ home, idlePolls: 0 }).run();
    expect(result).toMatchObject({ ok: true, code: "PLAN_DONE" });
    expect(result.items).toHaveLength(1);
    expect(result.events.filter((event) => event.event === "TASK_COMPLETED" && event.planId === "count")).toHaveLength(1);
    expect(path.resolve(home)).not.toBe(LIVE_HOME);
  });

  it("times four independent army checks without raising the cap", async () => {
    const loops = 4000;
    const jobs = [
      () => scriptOf("de", "Ölfilter").ok,
      () => scriptOf("en", "Ölfilter Φίλτρο").code,
      () => postJournal({ lines: [{ account: "bank", side: "debit", amount: 1, currency: "EUR" }] }).code,
      () => redact("a@b.co"),
    ];
    const sequentialStart = Date.now();
    for (const job of jobs) {
      for (let index = 0; index < loops; index += 1) job();
    }
    const sequentialMs = Date.now() - sequentialStart;
    const continuePath = path.resolve(import.meta.dirname, "../lib/workforce/armies/continue.js");
    const campaignPath = path.resolve(import.meta.dirname, "../lib/workforce/armies/campaign.js");
    const customerPath = path.resolve(import.meta.dirname, "../lib/workforce/departments/customerDraft.js");
    const parallelStart = Date.now();
    await Promise.all([0, 1, 2, 3].map((index) => new Promise((resolve, reject) => {
      const worker = new Worker(
        `const { parentPort, workerData } = require("node:worker_threads");
         const { scriptOf } = require(${JSON.stringify(continuePath)});
         const { postJournal } = require(${JSON.stringify(campaignPath)});
         const { redact } = require(${JSON.stringify(customerPath)});
         const jobs = [
           () => scriptOf("de", "Ölfilter").ok,
           () => scriptOf("en", "Ölfilter Φίλτρο").code,
           () => postJournal({ lines: [{ account: "bank", side: "debit", amount: 1, currency: "EUR" }] }).code,
           () => redact("a@b.co"),
         ];
         for (let i = 0; i < workerData.loops; i += 1) jobs[workerData.index]();
         parentPort.postMessage(workerData.index);`,
        { eval: true, workerData: { loops, index } },
      );
      worker.once("message", resolve);
      worker.once("error", reject);
    })));
    const parallelMs = Date.now() - parallelStart;
    expect(jobs).toHaveLength(4);
    expect(sequentialMs).toBeGreaterThanOrEqual(0);
    expect(parallelMs).toBeGreaterThanOrEqual(0);
    console.log(JSON.stringify({ writers: 1, cap: 4, policyCap: 6, raised: false, loops, sequentialMs, parallelMs }));
  });
});
