"use strict";

const path = require("path");
const { LIVE_HOME } = require("./autonomyBridge");

const REQUIRED = [
  "task_id",
  "army",
  "file_path",
  "problem",
  "required_change",
  "acceptance_criteria",
  "test_command",
  "dependencies",
  "risk_level",
  "status",
];

function developmentBacklog() {
  const tasks = [
    {
      task_id: "runner-plan-settled",
      army: "runner",
      file_path: "server/lib/workforce/runtime/runner.js",
      problem: "A plan whose tasks were COMPLETED or FAILED returned ok true and PLAN_DONE.",
      required_change: "Return PLAN_SETTLED and ok false when any task is FAILED or BLOCKED. Keep PLAN_DONE only when every task is COMPLETED.",
      acceptance_criteria: "A failed model task stays FAILED. An independent stock task still COMPLETED. runnerExitCode of PLAN_SETTLED is 0 so a future supervisor does not crash-loop.",
      test_command: "npx vitest run server/__tests__/workforce-eight-day.test.mjs server/__tests__/localeBoard.test.mjs",
      dependencies: ["cli.js must exit 0 for PLAN_SETTLED"],
      risk_level: "high-if-restarted",
      status: "ISOLATED_TESTED",
    },
    {
      task_id: "runner-blocked-commerce",
      army: "runner",
      file_path: "server/lib/workforce/runtime/runner.js",
      problem: "A screened commercial payload was stored as FAILED, the same state as a model failure.",
      required_change: "Store that stop as BLOCKED and keep the screen code.",
      acceptance_criteria: "Purchase wording is BLOCKED with COMMERCIAL_BLOCKED. The independent task still completes. No order is sent.",
      test_command: "npx vitest run server/__tests__/workforce-eight-day.test.mjs",
      dependencies: [],
      risk_level: "low",
      status: "ISOLATED_TESTED",
    },
    {
      task_id: "runner-live-cutover-plan",
      army: "runner",
      file_path: "server/lib/workforce/runtime/cutoverPlan.js",
      problem: "The isolated runner fix had no nine-section live cutover checklist that refuses to signal the running process.",
      required_change: "Record backup, load, supervisor spawn, pid, queue, heartbeat, rollback, safe replacement, and acceptance checks with execute false.",
      acceptance_criteria: "liveCutoverPlan returns nine sections, applyCutover stays APPROVAL_REQUIRED, and no section executes.",
      test_command: "npx vitest run server/__tests__/cutoverPlan.test.mjs",
      dependencies: ["user approval before any live process exit"],
      risk_level: "high-if-applied",
      status: "PLAN_READY_NOT_APPLIED",
    },
    {
      task_id: "runner-duplicate-plan-id",
      army: "runner",
      file_path: "server/lib/workforce/runtime/runner.js",
      problem: "Two plan rows with the same planId both entered the queue.",
      required_change: "Keep the first planId and drop the later copy.",
      acceptance_criteria: "A duplicated planId produces one item and one completion.",
      test_command: "npx vitest run server/__tests__/cutoverPlan.test.mjs",
      dependencies: [],
      risk_level: "low",
      status: "ISOLATED_TESTED",
    },
  ];
  return {
    ok: tasks.every((task) => REQUIRED.every((field) => task[field] !== undefined)),
    code: "REAL_BACKLOG",
    tasks,
    omitted: [
      "product", "supplier", "price", "stock", "order", "finance", "logistics",
      "customs", "customer", "marketing", "seo", "security", "analytics", "website", "translation",
    ].map((army) => ({ army, status: "NO_OPEN_GAP", reason: "The three waves and the isolated lane locks are already tested. No new task was invented." })),
    livePlanTouched: false,
  };
}

function reviewCutover({ pid, supervisorPid, cwd, startedAtMs, fileMtimes = {} } = {}) {
  const files = Object.entries(fileMtimes).map(([file, mtimeMs]) => ({
    file,
    view: Number(mtimeMs) > Number(startedAtMs) ? "ON_DISK_NOT_IN_PROCESS" : "NOT_EDITED_AFTER_START",
  }));
  return {
    ok: true,
    code: "CUTOVER_PLAN_ONLY",
    applied: false,
    processTouched: false,
    planJsonTouched: false,
    serviceConfigTouched: false,
    pid: pid || null,
    supervisorPid: supervisorPid || null,
    cwd: cwd || null,
    liveHome: LIVE_HOME,
    files,
    steps: [
      "Copy eight-day records to a directory that is not the live home. Do not edit plan.json.",
      "Run the snapshot with node cli.js run on that copy and expect PLAN_SETTLED, exit 0, translation FAILED, stock COMPLETED.",
      "Only after approval, let the existing supervisor spawn a new child. This module does not signal PID 2186306.",
      "Expect a new runner pid, the same plan states, and heartbeat IDLE. The child loads the modules on disk.",
    ],
    rollback: [
      "Leave journal, queue, heartbeat, and plan.json in place.",
      "restoreHome refuses the live home.",
      "If the new child throws on load, the supervisor already restarts it. Restoring the runtime files from commit 59e146d0 is the code rollback and still requires approval.",
    ],
    commands: [
      { execute: false, cwd: "/home/ubuntu/buzzard-worktrees/save-full-worktree-c293", text: "node server/lib/workforce/runtime/cli.js run <snapshot-copy-not-eight-day>" },
      { execute: false, text: "Do not run: kill 2186306 or kill 2113730." },
    ],
  };
}

const PLAN_SECTION_IDS = Object.freeze([
  "backup",
  "loadMethod",
  "supervisorStart",
  "pidCheck",
  "planQueueIntegrity",
  "heartbeatCheck",
  "rollback",
  "safeReplacement",
  "acceptanceTests",
]);

const LIVE_READINESS_GATES = Object.freeze([
  "newCodeInLiveProcess",
  "modelWeights",
  "whatsappSession",
  "pusatDevices",
  "characterAssets",
  "filmComposite",
  "vatVerified",
  "catalogWriteArmed",
  "paymentArmed",
  "cutoverExecuted",
]);

function liveCutoverPlan() {
  const section = (id, summary) => ({ id, summary, execute: false, applied: false });
  const sections = [
    section("backup", "Copy plan.json, queue.json, journal.jsonl, clock.json, plan-state.json, errors.jsonl, heartbeat.json, and service.json to a directory that is not the live home. Hash plan.json before and after."),
    section("loadMethod", "Node reads runner.js and cli.js when a new process starts. PID 2186306 keeps the modules it loaded at 07:18 Europe/Berlin. This plan does not inject code into that process."),
    section("supervisorStart", "PID 2113730 already runs superviseUntil. It spawns node cli.js run on the eight-day home only after its current child exits. The spawn env keeps IDLE_POLLS and IDLE_POLL_MS from plan.json so a settled plan stays in IDLE instead of exiting every 30 seconds."),
    section("pidCheck", "After an approved replacement, the new runner pid must differ from 2186306, its parent must be 2113730, and its cwd and cli.js run argument must be the eight-day home."),
    section("planQueueIntegrity", "plan.json hash stays 1ac5728b74cb4b3b4d84687faac2d6005525b4dd723cfc13067bbf0736628871. The queue keeps 12 tasks: 11 COMPLETED and d8-translation-gate FAILED."),
    section("heartbeatCheck", "heartbeat.json then shows the new pid and moves from STARTED to IDLE. A STALLED phase means the new process is not the expected settled plan."),
    section("rollback", "Do not delete the journal, queue, or plan.json. restoreHome refuses the live home. If the new child throws while loading, restore the runtime files from commit 59e146d0 only with a separate approval."),
    section("safeReplacement", "This module sends no signal. The current child is replaced only if it exits and the existing supervisor spawns the next child. A second runner is not started beside PID 2186306."),
    section("acceptanceTests", "On the new process, confirm exit handling stays 0 for PLAN_SETTLED, translation stays FAILED, stock stays COMPLETED, commercialStarted stays false, and no second planId completion is appended."),
  ];
  return {
    ok: sections.length === PLAN_SECTION_IDS.length && sections.every((item, index) => item.id === PLAN_SECTION_IDS[index] && item.execute === false),
    code: "CUTOVER_PLAN_ONLY",
    applied: false,
    processTouched: false,
    planJsonTouched: false,
    weightPerSection: 1 / PLAN_SECTION_IDS.length,
    sections,
    acceptanceTests: sections.find((item) => item.id === "acceptanceTests").summary,
    liveHome: LIVE_HOME,
  };
}

function continuousRollout() {
  return {
    ok: true,
    code: "CONTINUOUS_ROLLOUT_NOT_APPLIED",
    applied: false,
    processTouched: false,
    signal: false,
    restart: false,
    livePids: [2186306, 2113730, 2113478],
    load: "keepWorking is on disk for a future process. This function does not spawn a runner and does not signal the live process.",
    rollback: "Leave the live eight-day home untouched. A later approved child loads the new module only after the current child exits on its own.",
    catalogWrite: false,
    commercialStarted: false,
  };
}

function applyCutover() {
  return { ok: false, code: "APPROVAL_REQUIRED", applied: false, processTouched: false, planJsonTouched: false, liveHome: path.resolve(LIVE_HOME) };
}

function liveReadiness(evidence = {}) {
  const gates = LIVE_READINESS_GATES.map((id) => ({ id, met: evidence[id] === true }));
  const met = gates.filter((gate) => gate.met).length;
  return {
    ok: true,
    code: "LIVE_READINESS",
    met,
    total: gates.length,
    percent: Number(((met / gates.length) * 100).toFixed(1)),
    gates,
    weightPerGate: 1 / gates.length,
  };
}

function softwareCompletion(evidence = {}) {
  const parts = [
    { id: "armyLockTests", met: Number(evidence.armyLockTestsMet) || 0, total: 12 },
    { id: "translationBoard", met: Number(evidence.translationBoardMet) || 0, total: 1 },
    { id: "runnerCriteria", met: Number(evidence.runnerCriteriaMet) || 0, total: 9 },
    { id: "externalSoftwareTests", met: Number(evidence.externalSoftwareMet) || 0, total: 5 },
    { id: "cutoverPlanSections", met: Number(evidence.planSectionsMet) || 0, total: PLAN_SECTION_IDS.length },
  ];
  const met = parts.reduce((sum, part) => sum + part.met, 0);
  const total = parts.reduce((sum, part) => sum + part.total, 0);
  return {
    ok: parts.every((part) => part.met <= part.total),
    code: "SOFTWARE_SCOPE",
    met,
    total,
    percent: Number(((met / total) * 100).toFixed(1)),
    parts,
    excludesLiveOperations: true,
  };
}

module.exports = {
  developmentBacklog,
  reviewCutover,
  applyCutover,
  continuousRollout,
  liveCutoverPlan,
  liveReadiness,
  softwareCompletion,
  REQUIRED,
  PLAN_SECTION_IDS,
  LIVE_READINESS_GATES,
};
