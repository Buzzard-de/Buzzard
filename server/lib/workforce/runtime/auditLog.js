"use strict";

const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { isLiveHome } = require("./homeLock");

const { redactValue } = require("./redact");
const alarms = new Map();

function readStartTicks(pid) {
  try {
    const stat = fs.readFileSync(`/proc/${pid}/stat`, "utf8");
    const end = stat.lastIndexOf(")");
    if (end < 0) return null;
    const rest = stat.slice(end + 2).trim().split(/\s+/);
    return rest[19] || null;
  } catch (error) {
    return null;
  }
}

function canonical(value) {
  if (Array.isArray(value)) return `[${value.map((item) => canonical(item)).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canonical(value[key])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

function hashBody(body) {
  return crypto.createHash("sha256").update(canonical(body)).digest("hex");
}

function redact(value) {
  return redactValue(value);
}

function lastHash(file) {
  if (!fs.existsSync(file)) return null;
  const lines = fs.readFileSync(file, "utf8").trim().split("\n").filter(Boolean);
  if (!lines.length) return null;
  try {
    return JSON.parse(lines[lines.length - 1]).hash || null;
  } catch (error) {
    return null;
  }
}

function allowAlarm(home, operation, limit = 3) {
  const key = `${path.resolve(home || "")}:${operation}`;
  const now = Date.now();
  const current = alarms.get(key) || { count: 0, since: now, suppressed: false };
  if (now - current.since > 60_000) {
    current.count = 0;
    current.since = now;
    current.suppressed = false;
  }
  current.count += 1;
  alarms.set(key, current);
  if (current.count <= limit) return { ok: true, suppressed: false };
  if (!current.suppressed) {
    current.suppressed = true;
    return { ok: true, suppressed: true, count: current.count };
  }
  return { ok: false, suppressed: true, count: current.count };
}

function appendSecure(home, fileName, record, { alarm = false, alarmLimit = 3 } = {}) {
  if (!home || isLiveHome(home)) return { ok: false, code: "LIVE_HOME_LOCKED", processTouched: false, liveProcessTouched: false };
  let operation = record && (record.operation || record.event) ? (record.operation || record.event) : "AUDIT";
  if (alarm) {
    const gate = allowAlarm(home, operation, alarmLimit);
    if (!gate.ok) return { ok: true, code: "ALARM_DROPPED", suppressed: true, processTouched: false, liveProcessTouched: false };
    if (gate.suppressed) {
      record = { ...record, result: operation, suppressedCount: gate.count };
      operation = "ALARM_SUPPRESSED";
    }
  }
  const file = path.join(path.resolve(home), fileName);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const clean = redact(record || {});
  const stored = JSON.parse(JSON.stringify({
    ...clean,
    at: new Date().toISOString(),
    pid: clean.pid != null ? clean.pid : process.pid,
    startTicks: clean.startTicks || readStartTicks(clean.pid || process.pid),
    supervisorPid: process.pid,
    supervisorStartTicks: readStartTicks(process.pid),
    operation,
    result: clean.result || clean.code || clean.event || "RECORDED",
    prev: lastHash(file),
  }));
  const body = { ...stored };
  delete body.hash;
  body.hash = hashBody(body);
  fs.appendFileSync(file, `${JSON.stringify(body)}\n`);
  return { ok: true, code: "AUDIT_WRITTEN", hash: body.hash, processTouched: false, liveProcessTouched: false };
}

function verifyAudit(file) {
  if (!file || !fs.existsSync(file)) return { ok: false, code: "AUDIT_MISSING" };
  const lines = fs.readFileSync(file, "utf8").split("\n").filter((line) => line.trim());
  if (!lines.length) return { ok: false, code: "AUDIT_EMPTY" };
  let prev = null;
  for (const line of lines) {
    let row;
    try {
      row = JSON.parse(line);
    } catch (error) {
      return { ok: false, code: "AUDIT_TAMPERED" };
    }
    if (!row || !row.hash || !row.at || row.pid == null || !row.operation || row.result == null) {
      return { ok: false, code: "AUDIT_INCOMPLETE" };
    }
    const claimed = row.hash;
    const body = { ...row };
    delete body.hash;
    if (hashBody(body) !== claimed || (body.prev || null) !== prev) return { ok: false, code: "AUDIT_TAMPERED" };
    prev = claimed;
  }
  return { ok: true, code: "AUDIT_VERIFIED", lines: lines.length };
}

module.exports = { appendSecure, verifyAudit, redact, allowAlarm };
