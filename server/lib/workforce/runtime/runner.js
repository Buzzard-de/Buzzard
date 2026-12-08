"use strict";

const fs = require("fs");
const path = require("path");
const { createWorkforce } = require("../index");
const { assertTestPath } = require("../catalogWriter");
const { attachAutonomy } = require("./autonomyBridge");

function readJson(file, fallback) {
  if (!fs.existsSync(file)) return fallback;
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function sleep(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

function createRunner({
  home,
  crashAfterCompletions = 0,
  holdMs = 0,
  idlePolls = 0,
  idlePollMs = 0,
  deadlineAt = null,
  autonomy = false,
} = {}) {
  const root = path.resolve(home || "");
  const queuePath = path.join(root, "queue.json");
  const gate = assertTestPath(queuePath);
  if (!gate.ok) return { ok: false, code: gate.code, catalogWrite: false };

  const plan = readJson(path.join(root, "plan.json"), null);
  if (!plan || !Array.isArray(plan.tasks) || plan.tasks.length === 0) {
    return { ok: false, code: "PLAN_REQUIRED", catalogWrite: false };
  }

  const stateFile = path.join(root, "plan-state.json");
  const heartFile = path.join(root, "heartbeat.json");
  const journalFile = path.join(root, "journal.jsonl");
  const heldFlag = path.join(root, "held.flag");
  const crashFlag = path.join(root, "crashed.flag");
  const workforce = createWorkforce({
    queueStore: gate.path,
    maxConcurrent: plan.maxConcurrent || 6,
  });
  const items = plan.tasks.map((task) => ({
    planId: task.planId,
    department: task.department,
    payload: task.payload || {},
    dependsOn: task.dependsOn || [],
    taskId: null,
    state: "PENDING",
    code: null,
  }));
  const autonomyBridge = attachAutonomy(root, autonomy === true);
  const events = [];

  function journal(event) {
    const row = { at: new Date().toISOString(), pid: process.pid, ...event };
    events.push(row);
    fs.appendFileSync(journalFile, `${JSON.stringify(row)}\n`);
    return row;
  }

  function heartbeat(phase) {
    const body = {
      pid: process.pid,
      at: Date.now(),
      phase,
      states: Object.fromEntries(items.map((item) => [item.planId, item.state])),
    };
    fs.writeFileSync(heartFile, `${JSON.stringify(body)}\n`);
    return body;
  }

  function persistState() {
    fs.writeFileSync(stateFile, `${JSON.stringify({ pid: process.pid, items }, null, 2)}\n`);
  }

  function refresh() {
    for (const item of items) {
      if (!item.taskId) continue;
      const task = workforce.queue.get(item.taskId);
      if (!task) continue;
      item.state = task.state;
      item.code = task.output?.code || task.lastError || item.code;
    }
  }

  function loadNewTasks() {
    const fresh = readJson(path.join(root, "plan.json"), null);
    let added = 0;
    for (const task of fresh?.tasks || []) {
      if (items.some((item) => item.planId === task.planId)) continue;
      items.push({
        planId: task.planId,
        department: task.department,
        payload: task.payload || {},
        dependsOn: task.dependsOn || [],
        taskId: null,
        state: "PENDING",
        code: null,
      });
      added += 1;
      journal({ event: "PLAN_EXTENDED", planId: task.planId, department: task.department });
    }
    if (added) bindExisting();
    return added;
  }

  function bindExisting() {
    const known = new Map(workforce.queue.list().map((task) => [task.idempotencyKey, task]));
    for (const item of items) {
      const task = known.get(item.planId);
      if (!task) continue;
      item.taskId = task.id;
      item.state = task.state;
      item.code = task.output?.code || task.lastError || null;
    }
  }

  function dependenciesComplete(item) {
    return item.dependsOn.every((id) => items.find((candidate) => candidate.planId === id)?.state === "COMPLETED");
  }

  function submitReady() {
    let submitted = 0;
    for (const item of items) {
      if (item.taskId) continue;
      const dependencies = item.dependsOn.map((id) => items.find((candidate) => candidate.planId === id));
      if (dependencies.some((dependency) => !dependency?.taskId)) continue;
      const payloadText = JSON.stringify(item.payload);
      const screen = workforce.security.screen(payloadText, workforce.human);
      const intent = workforce.security.intent(payloadText);
      if (!screen.safe || !intent.ok) {
        item.state = "FAILED";
        item.code = screen.code || intent.code;
        journal({
          event: "TASK_BLOCKED",
          planId: item.planId,
          code: item.code,
          catalogWrite: false,
          commercialStarted: false,
        });
        persistState();
        continue;
      }
      const queued = workforce.command.submit(workforce.human, {
        department: item.department,
        payload: item.payload,
        dependsOn: dependencies.map((dependency) => dependency.taskId),
        idempotencyKey: item.planId,
      });
      if (!queued.task) return { ok: false, code: queued.code || "SUBMIT_FAILED", catalogWrite: false };
      item.taskId = queued.task.id;
      item.state = queued.task.state;
      submitted += 1;
      journal({ event: "TASK_QUEUED", planId: item.planId, taskId: item.taskId, department: item.department });
    }
    if (submitted) persistState();
    return { ok: true, submitted };
  }

  function workOne() {
    const next = items.find((item) => item.state === "QUEUED" && dependenciesComplete(item));
    if (!next) return { ok: false, code: "IDLE" };
    const task = workforce.queue.get(next.taskId);
    const agent = workforce.factory.list().find((candidate) => candidate.id === task.assignee)
      || workforce.factory.pick(task.specialty);
    if (!agent) return { ok: false, code: "NO_AGENT" };
    journal({
      event: "TASK_STARTED",
      planId: next.planId,
      taskId: next.taskId,
      agent: agent.id,
      department: next.department,
    });
    const outcome = workforce.command.work(agent);
    refresh();
    persistState();
    if (!outcome.result || outcome.task?.id !== next.taskId) {
      journal({ event: "TASK_NOT_LEASED", planId: next.planId, code: outcome.code || outcome.result?.code || "NOT_LEASED" });
      return { ok: false, code: outcome.code || "NOT_LEASED" };
    }
    journal({
      event: next.state === "COMPLETED" ? "TASK_COMPLETED" : "TASK_SETTLED",
      planId: next.planId,
      taskId: next.taskId,
      state: next.state,
      code: outcome.result.code,
      catalogWrite: false,
    });
    return { ok: next.state === "COMPLETED" || next.state === "FAILED", item: next, outcome };
  }

  function finished() {
    return items.every((item) => item.state === "COMPLETED" || item.state === "FAILED");
  }

  function pastDeadline() {
    return Number.isFinite(deadlineAt) && Date.now() >= deadlineAt;
  }

  function progressKey() {
    return items.map((item) => {
      const task = item.taskId ? workforce.queue.get(item.taskId) : null;
      return `${item.planId}:${item.state}:${task?.attempts || 0}:${task?.lastError || ""}`;
    }).join("|");
  }

  function stopForDeadline() {
    journal({ event: "DEADLINE_REACHED", catalogWrite: false, commercialStarted: false });
    heartbeat("DEADLINE_REACHED");
    return { ok: true, code: "DEADLINE_REACHED", items, events, pid: process.pid, catalogWrite: false };
  }

  function run() {
    fs.mkdirSync(root, { recursive: true });
    const recovered = workforce.queue.recover(Date.now(), { force: true });
    bindExisting();
    refresh();
    journal({ event: "RUNNER_STARTED", recovered: recovered.recovered, catalogWrite: false, commercialStarted: false });
    heartbeat("STARTED");
    if (holdMs > 0 && !fs.existsSync(heldFlag)) {
      fs.writeFileSync(heldFlag, `${process.pid}\n`);
      heartbeat("HOLD");
      sleep(holdMs);
    }
    let finishedThisProcess = 0;
    let ticks = 0;
    while (ticks < 40) {
      ticks += 1;
      if (pastDeadline()) return stopForDeadline();
      loadNewTasks();
      if (finished()) {
        const bridged = autonomyBridge.tick();
        if (bridged.code === "TICK") {
          journal({
            event: "AUTONOMY_STEP",
            taskId: bridged.taskId,
            qa: bridged.qa?.status || null,
            code: bridged.qa?.code || null,
            stopped: bridged.stopped === true,
            catalogWrite: false,
            commercialStarted: false,
          });
          heartbeat("AUTONOMY");
          continue;
        }
        if (bridged.code === "RESOURCE_WAIT" || bridged.code === "CAPACITY") {
          journal({ event: bridged.code, catalogWrite: false, commercialStarted: false });
          heartbeat(bridged.code);
          break;
        }
        let extended = false;
        for (let poll = 0; poll < idlePolls; poll += 1) {
          if (pastDeadline()) return stopForDeadline();
          heartbeat("IDLE");
          sleep(idlePollMs);
          if (loadNewTasks() > 0) {
            extended = true;
            break;
          }
        }
        if (!extended) break;
      }
      if (pastDeadline()) return stopForDeadline();
      heartbeat("TICK");
      const submitted = submitReady();
      if (submitted.ok === false) return { ...submitted, items, events };
      const before = progressKey();
      const step = workOne();
      refresh();
      if (step.item && step.item.state === "COMPLETED") finishedThisProcess += 1;
      const after = progressKey();
      if (before === after && !submitted.submitted) {
        return { ok: false, code: step.code || "STALLED", items, events, catalogWrite: false };
      }
      if (crashAfterCompletions > 0 && !fs.existsSync(crashFlag) && finishedThisProcess >= crashAfterCompletions) {
        fs.writeFileSync(crashFlag, `${process.pid}\n`);
        persistState();
        journal({ event: "RUNNER_CRASH", finishedThisProcess });
        heartbeat("CRASH");
        process.exit(86);
      }
    }
    const code = finished() ? "PLAN_DONE" : "TICK_LIMIT";
    heartbeat(code);
    journal({ event: code });
    return { ok: finished(), code, items, events, pid: process.pid, catalogWrite: false };
  }

  return { ok: true, run, items, events, workforce, catalogWrite: false };
}

module.exports = { createRunner };
