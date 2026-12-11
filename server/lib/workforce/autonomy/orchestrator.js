"use strict";

const fs = require("fs");
const path = require("path");
const { MAX_CONCURRENT } = require("./roster");
const { review } = require("./qa");
const { readGaps, planGaps } = require("./scanner");
const { createStore } = require("./store");
const { HANDLERS } = require("./handlers");
const { sampleResources, resourceBlocked } = require("./resources");

const PRODUCER = "dev_worker";
const REVIEWER = "qa_independent";

function createAutonomy({ home, maxAttempts = 3, limits = {}, now = () => new Date().toISOString() } = {}) {
  const store = createStore(home);
  if (!store.ok) return store;

  function seed() {
    const file = path.join(home, "seed.json");
    if (!fs.existsSync(file)) return { added: 0 };
    const body = JSON.parse(fs.readFileSync(file, "utf8"));
    let added = 0;
    for (const task of body.tasks || []) {
      if (store.hasId(task.id)) continue;
      store.add({
        id: task.id,
        title: task.title || task.id,
        kind: task.kind || "work",
        priority: task.priority || 0,
        dependsOn: task.dependsOn || [],
        status: "READY",
        attempts: 0,
      });
      added += 1;
    }
    return { added };
  }

  function scan() {
    const planned = planGaps(readGaps(home), (id) => store.hasId(id));
    for (const task of planned.created) store.add(task);
    for (const task of planned.human) store.addHuman(task);
    store.noteScan();
    return { created: planned.created.length, human: planned.human.length };
  }

  function finish(task, result) {
    const qa = review({ producerId: PRODUCER, reviewerId: REVIEWER, result });
    const attempts = (task.attempts || 0) + (qa.status === "PASS" ? 0 : 1);
    if (qa.status === "PASS") {
      store.update(task.id, {
        status: "COMPLETED",
        finishedAt: now(),
        tests: result.tests,
        files: result.files || [],
        qa: qa.status,
        attempts: task.attempts || 0,
      });
      store.event({ type: "TASK_COMPLETED", taskId: task.id, qa: qa.status });
      return { qa, done: true };
    }
    if (qa.status === "NEEDS_HUMAN_REVIEW" || qa.status === "BLOCKED_EXTERNAL_DEPENDENCY" || attempts >= maxAttempts) {
      store.moveToHuman(task.id, {
        attempts,
        code: qa.code,
        qa: qa.status,
        rootCause: `${qa.code}: ${(qa.failed || []).join(",") || task.id}`,
        finishedAt: now(),
        tests: result.tests || [],
      });
      return { qa, done: false, stopped: true };
    }
    store.update(task.id, { status: "READY", attempts, qa: qa.status, lastFailure: qa.code });
    store.event({ type: "TASK_RETRY", taskId: task.id, attempts, code: qa.code });
    return { qa, done: false, stopped: false };
  }

  function tick() {
    const sample = sampleResources();
    if (resourceBlocked(sample, limits)) {
      store.event({ type: "RESOURCE_WAIT", rss: sample.rss });
      return { code: "RESOURCE_WAIT", resources: sample };
    }
    if (store.running().length >= MAX_CONCURRENT) return { code: "CAPACITY", maxConcurrent: MAX_CONCURRENT };
    let ready = store.runnable().sort((left, right) => right.priority - left.priority || left.id.localeCompare(right.id));
    let scanned = null;
    if (!ready.length) {
      scanned = scan();
      ready = store.runnable().sort((left, right) => right.priority - left.priority || left.id.localeCompare(right.id));
      if (!ready.length) return { code: "IDLE_SCANNED", scanned };
    }
    const task = ready[0];
    store.update(task.id, { status: "RUNNING", startedAt: task.startedAt || now(), producerId: PRODUCER });
    if (task.hold === true) return { code: "HOLD", taskId: task.id };
    const handler = HANDLERS[task.kind] || HANDLERS.work;
    const result = handler(store.get(task.id), { home });
    const settled = finish(store.get(task.id), result);
    return { code: "TICK", taskId: task.id, scanned, ...settled };
  }

  function run(maxTicks = 30) {
    seed();
    const steps = [];
    for (let index = 0; index < maxTicks; index += 1) {
      const step = tick();
      steps.push(step);
      if (step.code === "IDLE_SCANNED" || step.code === "RESOURCE_WAIT" || step.code === "CAPACITY" || step.code === "HOLD") break;
    }
    return { steps, snapshot: store.snapshot() };
  }

  return { ok: true, store, seed, scan, tick, run, maxConcurrent: MAX_CONCURRENT };
}

module.exports = { createAutonomy, PRODUCER, REVIEWER };
