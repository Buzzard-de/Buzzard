"use strict";

const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { assertTestPath } = require("./catalogWriter");
const { redactValue } = require("./runtime/redact");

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
    const stored = redactValue({
      tasks: [...tasks.values()],
      messages,
    });
    fs.writeFileSync(persistence.path, `${JSON.stringify(stored, null, 2)}\n`);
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
    if (input.id && tasks.has(input.id)) return { ok: false, code: "DUPLICATE_TASK", catalogWrite: false };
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
      discoveredAt: new Date().toISOString(),
      startedAt: null,
      lastRunAt: null,
      progress: 0,
      owner: input.assignee || null,
      result: null,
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
      if (task.leaseOwner) return false;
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
    next.owner = agentId;
    if (!next.startedAt) next.startedAt = new Date(now).toISOString();
    next.lastRunAt = new Date(now).toISOString();
    persist();
    return { ok: true, task: next };
  }

  function complete(agentId, taskId, output) {
    const task = tasks.get(taskId);
    if (!task) return { ok: false, code: "UNKNOWN_TASK" };
    if (task.state !== "LEASED" || task.leaseOwner !== agentId) return { ok: false, code: "LOCK_MISMATCH" };
    if (output && output.translationComplete === true && output.verified !== true) {
      return { ok: false, code: "UNVERIFIED" };
    }
    task.state = "COMPLETED";
    task.output = output;
    task.result = output || null;
    task.leaseOwner = null;
    task.lastRunAt = new Date().toISOString();
    task.progress = output && Number.isFinite(output.progress) ? output.progress : 100;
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
    task.lastRunAt = new Date().toISOString();
    task.result = { code: reason || "FAILED", approved: false };
    persist();
    return { ok: true, task };
  }

  function park(agentId, taskId, status, reason) {
    const task = tasks.get(taskId);
    if (!task) return { ok: false, code: "UNKNOWN_TASK" };
    if (task.state !== "LEASED" || task.leaseOwner !== agentId) return { ok: false, code: "LOCK_MISMATCH" };
    if (status !== "WAITING_APPROVAL" && status !== "BLOCKED") return { ok: false, code: "PARK_STATUS" };
    task.state = status;
    task.lastError = reason || status;
    task.leaseOwner = null;
    task.lastRunAt = new Date().toISOString();
    task.progress = 0;
    task.result = { code: reason || status, approved: false, verified: false, translationComplete: false, catalogWrite: false };
    persist();
    return { ok: true, task };
  }

  function recover(now = Date.now(), options = {}) {
    const force = Boolean(options && options.force);
    const department = options && options.department ? String(options.department) : "";
    let recovered = 0;
    for (const task of tasks.values()) {
      if (department && task.department !== department) continue;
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
    if (task.state === "LEASED" && task.leaseOwner && task.leaseUntil > Date.now()) {
      return { ok: false, code: "LEASE_HELD", catalogWrite: false };
    }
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
    park,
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
