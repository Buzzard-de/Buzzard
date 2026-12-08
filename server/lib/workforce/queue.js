"use strict";

const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { assertTestPath } = require("./catalogWriter");

function createQueue({ maxConcurrent = 6, storePath = null } = {}) {
  const tasks = new Map();
  const byKey = new Map();
  const messages = [];
  let persistence = { enabled: false, path: null, code: null };
  if (storePath) {
    const gate = assertTestPath(storePath);
    if (!gate.ok) persistence = { enabled: false, path: null, code: gate.code };
    else persistence = { enabled: true, path: gate.path, code: null };
  }

  function persist() {
    if (!persistence.enabled) return { ok: false, code: persistence.code || "PERSISTENCE_OFF" };
    fs.mkdirSync(path.dirname(persistence.path), { recursive: true });
    fs.writeFileSync(persistence.path, `${JSON.stringify({
      tasks: [...tasks.values()],
      messages,
    }, null, 2)}\n`);
    return { ok: true, path: persistence.path };
  }

  if (persistence.enabled && fs.existsSync(persistence.path)) {
    const saved = JSON.parse(fs.readFileSync(persistence.path, "utf8"));
    for (const task of saved.tasks || []) {
      tasks.set(task.id, task);
      if (task.idempotencyKey) byKey.set(task.idempotencyKey, task.id);
    }
    for (const message of saved.messages || []) messages.push(message);
  }

  function runningCount() {
    return [...tasks.values()].filter((task) => task.state === "LEASED").length;
  }

  function fileConflict(task) {
    const files = task.ownedFiles || [];
    if (!files.length) return false;
    for (const other of tasks.values()) {
      if (other.id === task.id || other.state !== "LEASED") continue;
      if ((other.ownedFiles || []).some((file) => files.includes(file))) return true;
    }
    return false;
  }

  function dependenciesReady(task) {
    return (task.dependsOn || []).every((id) => tasks.get(id)?.state === "COMPLETED");
  }

  function enqueue(input) {
    if (input.idempotencyKey && byKey.has(input.idempotencyKey)) {
      return { ok: true, duplicate: true, task: tasks.get(byKey.get(input.idempotencyKey)) };
    }
    const task = {
      id: input.id || `task_${crypto.randomBytes(4).toString("hex")}`,
      kind: input.kind,
      department: input.department || null,
      specialty: input.specialty || null,
      assignee: input.assignee || null,
      state: "QUEUED",
      payload: input.payload || {},
      ownedFiles: input.ownedFiles || [],
      dependsOn: input.dependsOn || [],
      idempotencyKey: input.idempotencyKey || null,
      attempts: 0,
      maxAttempts: input.maxAttempts || 3,
      leaseOwner: null,
      leaseUntil: 0,
      output: null,
      producerId: null,
    };
    tasks.set(task.id, task);
    if (task.idempotencyKey) byKey.set(task.idempotencyKey, task.id);
    persist();
    return { ok: true, duplicate: false, task };
  }

  function lease({ agentId, taskId = null, now = Date.now(), ttlMs = 30_000 } = {}) {
    if (runningCount() >= maxConcurrent) return { ok: false, code: "CAPACITY" };
    const next = [...tasks.values()].find((task) => {
      if (taskId && task.id !== taskId) return false;
      if (task.state !== "QUEUED") return false;
      if (task.assignee && task.assignee !== agentId) return false;
      if (!dependenciesReady(task)) return false;
      if (fileConflict(task)) return false;
      return true;
    });
    if (!next) {
      const waiting = [...tasks.values()].find((task) => task.state === "QUEUED" && !dependenciesReady(task));
      return { ok: false, code: waiting ? "WAITING_DEPENDENCY" : "EMPTY" };
    }
    next.state = "LEASED";
    next.leaseOwner = agentId;
    next.leaseUntil = now + ttlMs;
    next.attempts += 1;
    next.producerId = next.producerId || agentId;
    persist();
    return { ok: true, task: next };
  }

  function complete(agentId, taskId, output) {
    const task = tasks.get(taskId);
    if (!task) return { ok: false, code: "UNKNOWN_TASK" };
    if (task.state !== "LEASED" || task.leaseOwner !== agentId) return { ok: false, code: "LOCK_MISMATCH" };
    task.state = "COMPLETED";
    task.output = output;
    task.leaseOwner = null;
    persist();
    return { ok: true, task };
  }

  function fail(agentId, taskId, reason) {
    const task = tasks.get(taskId);
    if (!task) return { ok: false, code: "UNKNOWN_TASK" };
    if (task.state !== "LEASED" || task.leaseOwner !== agentId) return { ok: false, code: "LOCK_MISMATCH" };
    task.state = task.attempts >= task.maxAttempts ? "FAILED" : "QUEUED";
    task.lastError = reason || "FAILED";
    task.leaseOwner = null;
    task.assignee = null;
    persist();
    return { ok: true, task };
  }

  function recover(now = Date.now(), options = {}) {
    const force = Boolean(options && options.force);
    let recovered = 0;
    for (const task of tasks.values()) {
      if (task.state === "LEASED" && (force || task.leaseUntil <= now)) {
        task.state = task.attempts >= task.maxAttempts ? "FAILED" : "QUEUED";
        task.leaseOwner = null;
        task.assignee = null;
        recovered += 1;
      }
    }
    if (recovered) persist();
    return { recovered };
  }

  function reassign(taskId, agentId) {
    const task = tasks.get(taskId);
    if (!task) return { ok: false, code: "UNKNOWN_TASK" };
    if (task.state === "COMPLETED") return { ok: false, code: "ALREADY_COMPLETE" };
    task.assignee = agentId;
    task.state = "QUEUED";
    task.leaseOwner = null;
    persist();
    return { ok: true, task };
  }

  function postMessage({ from, to, taskId, body }) {
    const message = {
      id: `msg_${messages.length + 1}`,
      from,
      to,
      taskId: taskId || null,
      body,
      at: new Date().toISOString(),
    };
    messages.push(message);
    persist();
    return message;
  }

  function list({ state } = {}) {
    return [...tasks.values()].filter((task) => !state || task.state === state);
  }

  return {
    enqueue,
    lease,
    complete,
    fail,
    recover,
    reassign,
    postMessage,
    list,
    messages,
    runningCount,
    get: (id) => tasks.get(id) || null,
    maxConcurrent,
    persistence,
  };
}

module.exports = { createQueue };
