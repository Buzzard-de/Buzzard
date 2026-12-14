"use strict";

const fs = require("fs");
const path = require("path");
const { createWorkforce } = require("../index");
const { assertTestPath } = require("../catalogWriter");
const { attachAutonomy, LIVE_HOME } = require("./autonomyBridge");
const { keepWorking } = require("../keepWorking");
const { loadedBuild, memoryMatchesDisk } = require("./buildInfo");
const { decideHome, isLiveHome } = require("./homeLock");
const { admitRunner, releaseOwnedSlot } = require("./runnerSlot");
const { redactValue } = require("./redact");
const { claimDelegatedRunner, matchingGrant } = require("./liveCutover");

function readJson(file, fallback) {
  if (!fs.existsSync(file)) return fallback;
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function pause(ms) {
  if (!(ms > 0)) return null;
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function createRunner({
  home,
  crashAfterCompletions = 0,
  holdMs = 0,
  idlePolls = 0,
  idlePollMs = 0,
  deadlineAt = null,
  autonomy = false,
  records = [],
  tree = null,
  armyInput = {},
  root: repoRoot = path.resolve(__dirname, "../../../.."),
  protectedHome = false,
  permit = null,
  now = Date.now(),
  releaseSlotOnReturn = true,
} = {}) {
  const root = path.resolve(home || "");
  const grantPath = process.env.BUZZARD_LIVE_CUTOVER_GRANT || null;
  const grant = matchingGrant(grantPath, root);
  const delegatedHome = isLiveHome(root) || Boolean(grant && grant.protectHome === true);
  if (delegatedHome) {
    const claimed = claimDelegatedRunner({ grantPath, home: root });
    if (!claimed.ok) return { ok: false, code: claimed.code || "LIVE_HOME_LOCKED", catalogWrite: false, processTouched: false, cutoverAllowed: false };
  } else {
    const decision = decideHome({ home: root, permit, protectedHome, now });
    if (!decision.ok) return { ok: false, code: decision.code, catalogWrite: false, processTouched: false, cutoverAllowed: false };
  }
  if (fs.existsSync(path.join(root, "dispatch.pause"))) {
    return { ok: false, code: "DISPATCH_PAUSED", catalogWrite: false, processTouched: false, cutoverAllowed: false };
  }
  const queuePath = path.join(root, "queue.json");
  const gate = assertTestPath(queuePath);
  if (!gate.ok) return { ok: false, code: gate.code, catalogWrite: false };
  if (fs.existsSync(queuePath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(queuePath, "utf8"));
      if (!parsed || !Array.isArray(parsed.tasks)) return { ok: false, code: "QUEUE_UNREADABLE", catalogWrite: false, processTouched: false, cutoverAllowed: false };
    } catch (error) {
      return { ok: false, code: "QUEUE_UNREADABLE", catalogWrite: false, processTouched: false, cutoverAllowed: false };
    }
  }

  const plan = readJson(path.join(root, "plan.json"), null);
  if (!plan || !Array.isArray(plan.tasks) || plan.tasks.length === 0) {
    return { ok: false, code: "PLAN_REQUIRED", catalogWrite: false };
  }
  const admission = admitRunner(root, delegatedHome ? { delegated: true } : null);
  if (!admission.ok) {
    return { ok: false, code: admission.code, catalogWrite: false, processTouched: false, cutoverAllowed: false, spawned: false };
  }
  let slotOwned = admission.release === "owned";
  function releaseSlot() {
    if (!slotOwned || releaseSlotOnReturn === false) return;
    slotOwned = false;
    releaseOwnedSlot(root);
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
  const items = [];
  const seenPlan = new Set();
  for (const task of plan.tasks) {
    if (seenPlan.has(task.planId)) continue;
    seenPlan.add(task.planId);
    items.push({
      planId: task.planId,
      department: task.department,
      payload: task.payload || {},
      dependsOn: task.dependsOn || [],
      taskId: null,
      state: "PENDING",
      code: null,
    });
  }
  const autonomyBridge = attachAutonomy(root, autonomy === true);
  const events = [];
  const startedAt = new Date().toISOString();
  let lastScanAt = null;
  let lastTaskAt = null;
  let lastCycle = { called: false, active: false, code: "NOT_SCANNED", invented: false, catalogWrite: false };

  function pidExists(pid) {
    const numeric = Number(pid);
    if (!Number.isInteger(numeric) || numeric <= 0) return false;
    return fs.existsSync(`/proc/${numeric}/status`);
  }

  function takeLock() {
    const lockFile = path.join(root, "runner.lock");
    if (fs.existsSync(lockFile)) {
      const owner = Number(String(fs.readFileSync(lockFile, "utf8")).trim());
      if (pidExists(owner) && owner !== process.pid) return { ok: false, code: "RUNNER_ALREADY_RUNNING", catalogWrite: false };
    }
    fs.writeFileSync(lockFile, `${process.pid}\n`);
    return { ok: true };
  }

  function releaseLock() {
    const lockFile = path.join(root, "runner.lock");
    try {
      if (fs.existsSync(lockFile) && Number(String(fs.readFileSync(lockFile, "utf8")).trim()) === process.pid) fs.unlinkSync(lockFile);
    } catch (error) {
      return;
    }
  }

  function journal(event) {
    const row = redactValue({ at: new Date().toISOString(), pid: process.pid, ...event });
    events.push(row);
    fs.appendFileSync(journalFile, `${JSON.stringify(row)}\n`);
    return row;
  }

  function heartbeat(phase) {
    const tasks = workforce.queue.list();
    const byStatus = {};
    for (const task of tasks) byStatus[task.state] = (byStatus[task.state] || 0) + 1;
    const body = {
      pid: process.pid,
      ppid: process.ppid,
      at: Date.now(),
      startedAt,
      phase,
      states: Object.fromEntries(items.map((item) => [item.planId, item.state])),
      build: loadedBuild(),
      memoryMatchesDisk: memoryMatchesDisk(),
      keepWorking: {
        active: lastCycle.active === true,
        called: lastCycle.called === true,
        code: lastCycle.code || null,
      },
      lastScanAt,
      lastTaskAt,
      queue: byStatus,
      activeArmies: lastCycle.running || 0,
      errors: lastCycle.errors ? lastCycle.errors.length : 0,
      restarts: 0,
    };
    const staged = `${heartFile}.${process.pid}.tmp`;
    fs.writeFileSync(staged, `${JSON.stringify(redactValue(body))}\n`);
    fs.renameSync(staged, heartFile);
    return body;
  }

  function scanContinuous() {
    if (path.resolve(root) === LIVE_HOME) {
      lastCycle = { ok: false, code: "LIVE_HOME_LOCKED", called: false, active: false, invented: false, catalogWrite: false, commercialStarted: false, running: 0 };
      return lastCycle;
    }
    try {
      const cycle = keepWorking(workforce, {
        root: repoRoot,
        records,
        tree,
        armyInput,
        waveCap: 4,
        now: Date.now(),
      });
      lastScanAt = Date.now();
      if (cycle.code && cycle.code !== "IDLE_SCANNED") lastTaskAt = lastScanAt;
      lastCycle = { ...cycle, called: true, active: true };
    } catch (error) {
      lastScanAt = Date.now();
      lastCycle = { ok: false, code: "KEEP_WORKING_ERROR", called: true, active: false, invented: false, catalogWrite: false, commercialStarted: false, running: 0, errors: [{ code: "KEEP_WORKING_ERROR" }] };
    }
    journal({
      event: "KEEP_WORKING",
      code: lastCycle.code,
      called: lastCycle.called === true,
      invented: lastCycle.invented === true,
      catalogWrite: false,
      commercialStarted: false,
    });
    return lastCycle;
  }

  function persistState() {
    fs.writeFileSync(stateFile, `${JSON.stringify(redactValue({ pid: process.pid, items }), null, 2)}\n`);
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
    const lists = [fresh?.tasks || []];
    if (path.resolve(root) !== LIVE_HOME) {
      const backlog = readJson(path.join(root, "backlog.json"), null);
      if (Array.isArray(backlog?.tasks)) lists.push(backlog.tasks);
    }
    let added = 0;
    for (const task of lists.flat()) {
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
        item.state = "BLOCKED";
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
    return items.every((item) => item.state === "COMPLETED" || item.state === "FAILED" || item.state === "BLOCKED");
  }

  function succeeded() {
    return items.length > 0 && items.every((item) => item.state === "COMPLETED");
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
    const held = takeLock();
    if (!held.ok) {
      releaseSlot();
      return held;
    }
    try {
      const outcome = runLocked();
      if (outcome && typeof outcome.then === "function") {
        return outcome.then((value) => {
          releaseLock();
          releaseSlot();
          return value;
        }, (error) => {
          releaseLock();
          releaseSlot();
          throw error;
        });
      }
      releaseLock();
      releaseSlot();
      return outcome;
    } catch (error) {
      releaseLock();
      releaseSlot();
      throw error;
    }
  }

  function runLocked() {
    fs.mkdirSync(root, { recursive: true });
    const recovered = workforce.queue.recover(Date.now(), { force: true });
    bindExisting();
    refresh();
    journal({ event: "RUNNER_STARTED", recovered: recovered.recovered, catalogWrite: false, commercialStarted: false });
    heartbeat("STARTED");
    if (holdMs > 0 && !fs.existsSync(heldFlag)) {
      fs.writeFileSync(heldFlag, `${process.pid}\n`);
      heartbeat("HOLD");
      const waiting = pause(holdMs);
      if (waiting) return waiting.then(() => runAfterHold(0));
    }
    return runAfterHold(0);
  }

  function finishPlan() {
    const code = finished() ? (succeeded() ? "PLAN_DONE" : "PLAN_SETTLED") : "TICK_LIMIT";
    heartbeat(code);
    journal({ event: code });
    return {
      ok: code === "PLAN_DONE",
      code,
      failed: items.filter((item) => item.state === "FAILED").map((item) => item.planId),
      blocked: items.filter((item) => item.state === "BLOCKED").map((item) => item.planId),
      items,
      events,
      pid: process.pid,
      continuous: lastCycle,
      catalogWrite: false,
    };
  }

  function runIdle(poll, finishedThisProcess, ticks) {
    if (poll >= idlePolls) return { extended: false, finishedThisProcess, ticks };
    if (pastDeadline()) return { stop: stopForDeadline() };
    heartbeat("IDLE");
    const step = () => {
      scanContinuous();
      if (loadNewTasks() > 0) return { extended: true, finishedThisProcess, ticks };
      return runIdle(poll + 1, finishedThisProcess, ticks);
    };
    const waiting = pause(idlePollMs);
    if (!waiting) return step();
    return waiting.then(() => {
      const next = step();
      if (next && typeof next.then === "function") return next;
      if (next && next.stop) return next.stop;
      if (next && next.extended) return runAfterHold(finishedThisProcess, ticks);
      return finishPlan();
    });
  }

  function runAfterHold(finishedThisProcess, ticks = 0) {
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
        scanContinuous();
        heartbeat(lastCycle.code === "IDLE_SCANNED" ? "IDLE" : "WORKING");
        const idle = runIdle(0, finishedThisProcess, ticks);
        if (idle && idle.then) return idle;
        if (idle && idle.stop) return idle.stop;
        if (idle && idle.extended) {
          finishedThisProcess = idle.finishedThisProcess;
          ticks = idle.ticks;
          continue;
        }
        if (!idle || idle.extended !== true) break;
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
        if (finished()) break;
        journal({ event: "STALLED", catalogWrite: false, commercialStarted: false });
        scanContinuous();
        heartbeat("STALLED");
        persistState();
        return {
          ok: false,
          code: "STALLED",
          failed: items.filter((item) => item.state === "FAILED").map((item) => item.planId),
          blocked: items.filter((item) => item.state === "BLOCKED").map((item) => item.planId),
          items,
          events,
          pid: process.pid,
          continuous: lastCycle,
          catalogWrite: false,
        };
      }
      if (crashAfterCompletions > 0 && !fs.existsSync(crashFlag) && finishedThisProcess >= crashAfterCompletions) {
        fs.writeFileSync(crashFlag, `${process.pid}\n`);
        persistState();
        journal({ event: "RUNNER_CRASH", finishedThisProcess });
        heartbeat("CRASH");
        process.exit(86);
      }
    }
    const code = finished() ? (succeeded() ? "PLAN_DONE" : "PLAN_SETTLED") : "TICK_LIMIT";
    heartbeat(code);
    journal({ event: code });
    return {
      ok: code === "PLAN_DONE",
      code,
      failed: items.filter((item) => item.state === "FAILED").map((item) => item.planId),
      blocked: items.filter((item) => item.state === "BLOCKED").map((item) => item.planId),
      items,
      events,
      pid: process.pid,
      continuous: lastCycle,
      catalogWrite: false,
    };
  }

  return { ok: true, run, items, events, workforce, catalogWrite: false };
}

function runnerExitCode(result) {
  if (!result) return 1;
  if (result.code === "DEADLINE_REACHED" || result.code === "PLAN_DONE" || result.code === "PLAN_SETTLED") return 0;
  return 1;
}

module.exports = { createRunner, runnerExitCode };
