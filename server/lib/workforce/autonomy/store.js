"use strict";

const fs = require("fs");
const path = require("path");
const { assertTestPath } = require("../catalogWriter");

function createStore(home, { maxEvents = 500 } = {}) {
  const gate = assertTestPath(path.join(home || "", "autonomy-store.json"));
  if (!gate.ok) return { ok: false, code: gate.code, catalogWrite: false };
  fs.mkdirSync(home, { recursive: true });
  const file = gate.path;
  const state = fs.existsSync(file)
    ? JSON.parse(fs.readFileSync(file, "utf8"))
    : { tasks: [], human: [], events: [], scans: 0 };
  state.tasks ||= [];
  state.human ||= [];
  state.events ||= [];
  state.scans ||= 0;
  let recovered = 0;
  for (const task of state.tasks) {
    if (task.status === "RUNNING") {
      task.status = "READY";
      task.recovered = true;
      recovered += 1;
    }
  }
  if (recovered) flush();

  function flush() {
    fs.writeFileSync(file, `${JSON.stringify(state, null, 2)}\n`);
  }

  function event(row) {
    state.events.push({ at: new Date().toISOString(), ...row });
    if (state.events.length > maxEvents) state.events.splice(0, state.events.length - maxEvents);
  }

  function hasId(id) {
    return state.tasks.some((task) => task.id === id) || state.human.some((task) => task.id === id);
  }

  function add(task) {
    if (hasId(task.id)) return { ok: false, code: "DUPLICATE_TASK" };
    state.tasks.push(task);
    event({ type: "TASK_CREATED", taskId: task.id, status: task.status });
    flush();
    return { ok: true };
  }

  function addHuman(task) {
    if (hasId(task.id)) return { ok: false, code: "DUPLICATE_TASK" };
    state.human.push({ ...task, catalogWrite: false, commercialStarted: false });
    event({ type: "HUMAN_QUEUED", taskId: task.id, code: task.code || null });
    flush();
    return { ok: true };
  }

  function depsDone(task) {
    return (task.dependsOn || []).every((id) => state.tasks.some((item) => item.id === id && item.status === "COMPLETED"));
  }

  function runnable() {
    return state.tasks.filter((task) => task.status === "READY" && depsDone(task));
  }

  function running() {
    return state.tasks.filter((task) => task.status === "RUNNING");
  }

  function get(id) {
    return state.tasks.find((task) => task.id === id) || null;
  }

  function update(id, patch) {
    const task = get(id);
    if (!task) return null;
    Object.assign(task, patch);
    flush();
    return task;
  }

  function noteScan() {
    state.scans += 1;
    event({ type: "SCAN" });
    return state.scans;
  }

  function moveToHuman(id, patch) {
    const index = state.tasks.findIndex((task) => task.id === id);
    if (index < 0) return null;
    const [task] = state.tasks.splice(index, 1);
    const stored = { ...task, ...patch, status: "NEEDS_HUMAN_REVIEW", catalogWrite: false, commercialStarted: false };
    state.human.push(stored);
    event({ type: "HUMAN_QUEUED", taskId: id, code: stored.code || null, attempts: stored.attempts || 0 });
    flush();
    return stored;
  }

  return {
    ok: true,
    file,
    recovered,
    flush,
    event,
    hasId,
    add,
    addHuman,
    runnable,
    running,
    get,
    update,
    noteScan,
    moveToHuman,
    snapshot: () => JSON.parse(JSON.stringify(state)),
  };
}

module.exports = { createStore };
