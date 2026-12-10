"use strict";

const fs = require("fs");
const path = require("path");
const { assertTestPath } = require("../catalogWriter");
const { LIVE_HOME } = require("./autonomyBridge");

const FILES = ["queue.json", "autonomy-store.json", "plan-state.json"];

function refuse(home) {
  if (path.resolve(home || "") === LIVE_HOME) return { ok: false, code: "LIVE_HOME_LOCKED", catalogWrite: false };
  return null;
}

function backupHome(home) {
  const locked = refuse(home);
  if (locked) return locked;
  const saved = [];
  for (const name of FILES) {
    const source = path.join(home, name);
    if (!fs.existsSync(source)) continue;
    const gate = assertTestPath(path.join(home, "rollback", name));
    if (!gate.ok) return { ok: false, code: gate.code, catalogWrite: false };
    fs.mkdirSync(path.dirname(gate.path), { recursive: true });
    fs.copyFileSync(source, gate.path);
    saved.push(name);
  }
  return { ok: true, saved, catalogWrite: false };
}

const SNAPSHOT_FILES = ["plan.json", "queue.json", "journal.jsonl", "clock.json", "plan-state.json", "errors.jsonl", "heartbeat.json", "service.json", "autonomy-store.json", "watchdog-heartbeat.json", "supervisor-events.jsonl"];
const LANGUAGE_FILES = ["lib/i18n/supported-locales.json", "lib/i18n/languages.ts"];
const SNAPSHOT_VERSION = 1;
const RECREATION = Object.freeze({
  memoryRestorableByCopy: false,
  requiredCode: ["server/lib/workforce/runtime/runner.js", "server/lib/workforce/runtime/watchdog.js", "server/lib/workforce/runtime/cli.js", "server/lib/workforce/keepWorking.js", "server/lib/workforce/runtime/rollback.js"],
  requiredConfig: ["plan.json", "IDLE_POLLS", "IDLE_POLL_MS", "DEADLINE_AT", "cli.js supervise <home>"],
  requiredState: ["queue.json", "plan-state.json", "journal.jsonl", "clock.json", "heartbeat.json", "service.json", "autonomy-store.json"],
  processRestart: "File restore does not recreate a PID or the loaded module memory. Starting the recorded code afterwards creates a new process with a new PID and empty module memory. That is a new process running the old code, not a restoration of the old process.",
});

function snapshotDigest(manifest) {
  const crypto = require("crypto");
  const body = { ...manifest };
  delete body.digest;
  return crypto.createHash("sha256").update(Buffer.from(JSON.stringify(body))).digest("hex");
}

function summarizeQueue(source) {
  const file = path.join(source, "queue.json");
  if (!fs.existsSync(file)) return null;
  try {
    const body = JSON.parse(fs.readFileSync(file, "utf8"));
    const tasks = Array.isArray(body.tasks) ? body.tasks : (body.tasks && typeof body.tasks === "object" ? Object.values(body.tasks) : []);
    const objects = tasks.filter((task) => task && typeof task === "object");
    return {
      tasks: tasks.length,
      leased: objects.filter((task) => task.state === "LEASED").length,
      queued: objects.filter((task) => task.state === "QUEUED").length,
    };
  } catch (error) {
    return { tasks: null, parse: false };
  }
}

function codeDigests(repoRoot) {
  if (!repoRoot) return [];
  const digests = [];
  for (const relative of RECREATION.requiredCode) {
    const filePath = path.join(repoRoot, relative);
    if (!fs.existsSync(filePath)) continue;
    digests.push({ file: relative, ...fileDigest(filePath) });
  }
  return digests;
}

function languageDigests(repoRoot) {
  if (!repoRoot) return [];
  const digests = [];
  for (const relative of LANGUAGE_FILES) {
    const filePath = path.join(repoRoot, relative);
    if (!fs.existsSync(filePath)) continue;
    digests.push({ file: relative, ...fileDigest(filePath), copied: false });
  }
  return digests;
}

function fileDigest(filePath) {
  const crypto = require("crypto");
  const bytes = fs.readFileSync(filePath);
  return { bytes: bytes.length, sha256: crypto.createHash("sha256").update(bytes).digest("hex") };
}

function createSnapshot(source, dest, { catalogPath = null, build = null, observation = null, repoRoot = null } = {}) {
  if (path.resolve(dest || "") === LIVE_HOME) return { ok: false, code: "LIVE_HOME_LOCKED", catalogWrite: false, cutoverAllowed: false };
  if (path.resolve(source || "") === path.resolve(dest || "")) return { ok: false, code: "SNAPSHOT_SAME_PATH", catalogWrite: false, cutoverAllowed: false };
  const files = {};
  for (const name of SNAPSHOT_FILES) {
    const from = path.join(source, name);
    if (!fs.existsSync(from)) continue;
    const gate = assertTestPath(path.join(dest, name));
    if (!gate.ok) return { ok: false, code: gate.code, catalogWrite: false, cutoverAllowed: false };
    fs.mkdirSync(path.dirname(gate.path), { recursive: true });
    fs.copyFileSync(from, gate.path);
    files[name] = fileDigest(gate.path);
  }
  if (Object.keys(files).length === 0) return { ok: false, code: "SNAPSHOT_EMPTY", catalogWrite: false, cutoverAllowed: false };
  let catalog = null;
  if (catalogPath && fs.existsSync(catalogPath)) catalog = { path: path.resolve(catalogPath), ...fileDigest(catalogPath), copied: false };
  const manifest = {
    version: SNAPSHOT_VERSION,
    takenAt: new Date().toISOString(),
    source: path.resolve(source),
    build: build || null,
    files,
    catalog,
    languages: languageDigests(repoRoot),
    codeDigests: codeDigests(repoRoot),
    queueSummary: summarizeQueue(source),
    processes: observation || null,
    recreation: RECREATION,
    processRestartSeparate: true,
    memoryRestorableByCopy: false,
    note: "Copying these files does not restore a dead process or its loaded modules. Process restart is a separate approved action.",
  };
  manifest.digest = snapshotDigest(manifest);
  const manifestPath = path.join(dest, "manifest.json");
  const gate = assertTestPath(manifestPath);
  if (!gate.ok) return { ok: false, code: gate.code, catalogWrite: false, cutoverAllowed: false };
  fs.writeFileSync(gate.path, `${JSON.stringify(manifest, null, 2)}\n`);
  const verified = verifySnapshot(dest);
  if (!verified.ok) return { ...verified, cutoverAllowed: false };
  return { ok: true, code: "SNAPSHOT_VERIFIED", manifest, catalogWrite: false, cutoverAllowed: false, processRestarted: false, memoryRestored: false };
}

function verifySnapshot(dest) {
  const manifestPath = path.join(dest || "", "manifest.json");
  if (!fs.existsSync(manifestPath)) return { ok: false, code: "SNAPSHOT_INVALID", catalogWrite: false, cutoverAllowed: false };
  let manifest;
  try {
    manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  } catch (error) {
    return { ok: false, code: "SNAPSHOT_INVALID", catalogWrite: false, cutoverAllowed: false };
  }
  if (!manifest || manifest.version !== SNAPSHOT_VERSION || !manifest.takenAt || manifest.memoryRestorableByCopy !== false || manifest.processRestartSeparate !== true || !manifest.files || manifest.digest !== snapshotDigest(manifest)) {
    return { ok: false, code: "SNAPSHOT_INVALID", catalogWrite: false, cutoverAllowed: false };
  }
  for (const [name, info] of Object.entries(manifest.files)) {
    const filePath = path.join(dest, name);
    if (!fs.existsSync(filePath) || !info || !info.sha256) return { ok: false, code: "SNAPSHOT_MISMATCH", file: name, catalogWrite: false, cutoverAllowed: false };
    const digest = fileDigest(filePath);
    if (digest.sha256 !== info.sha256 || digest.bytes !== info.bytes) return { ok: false, code: "SNAPSHOT_MISMATCH", file: name, catalogWrite: false, cutoverAllowed: false };
  }
  return { ok: true, code: "SNAPSHOT_VERIFIED", manifest, catalogWrite: false, backupVerified: true, cutoverAllowed: false };
}

function restoreSnapshot(snapshotDir, home) {
  const locked = refuse(home);
  if (locked) return { ...locked, cutoverAllowed: false, processRestarted: false, memoryRestored: false };
  if (path.resolve(snapshotDir || "") === path.resolve(home || "")) return { ok: false, code: "SNAPSHOT_SAME_PATH", catalogWrite: false, cutoverAllowed: false };
  const verified = verifySnapshot(snapshotDir);
  if (!verified.ok) return { ...verified, processRestarted: false, memoryRestored: false, cutoverAllowed: false };
  const restored = [];
  for (const name of Object.keys(verified.manifest.files)) {
    const gate = assertTestPath(path.join(home, name));
    if (!gate.ok) return { ok: false, code: gate.code, catalogWrite: false, cutoverAllowed: false, processRestarted: false };
    fs.mkdirSync(path.dirname(gate.path), { recursive: true });
    fs.copyFileSync(path.join(snapshotDir, name), gate.path);
    restored.push(name);
  }
  return {
    ok: true,
    code: "SNAPSHOT_RESTORED",
    restored,
    catalogWrite: false,
    processRestarted: false,
    memoryRestored: false,
    cutoverAllowed: false,
    note: verified.manifest.note,
  };
}

function cutoverGate(snapshotDir) {
  const verified = verifySnapshot(snapshotDir);
  if (!verified.ok) return { ok: false, code: verified.code === "SNAPSHOT_VERIFIED" ? "BACKUP_REQUIRED" : (verified.code || "BACKUP_REQUIRED"), backupVerified: false, cutoverAllowed: false, processRestarted: false };
  return { ok: false, code: "USER_APPROVAL_REQUIRED", backupVerified: true, cutoverAllowed: false, processRestarted: false, memoryRestored: false };
}

function snapshotHome(source, dest) {
  if (path.resolve(dest || "") === LIVE_HOME) return { ok: false, code: "LIVE_HOME_LOCKED", catalogWrite: false };
  if (path.resolve(source || "") === path.resolve(dest || "")) return { ok: false, code: "SNAPSHOT_SAME_PATH", catalogWrite: false };
  const saved = [];
  for (const name of SNAPSHOT_FILES) {
    const from = path.join(source, name);
    if (!fs.existsSync(from)) continue;
    const gate = assertTestPath(path.join(dest, name));
    if (!gate.ok) return { ok: false, code: gate.code, catalogWrite: false };
    fs.mkdirSync(path.dirname(gate.path), { recursive: true });
    fs.copyFileSync(from, gate.path);
    saved.push(name);
  }
  return { ok: true, saved, catalogWrite: false, source: path.resolve(source), dest: path.resolve(dest) };
}

function restoreHome(home) {
  const locked = refuse(home);
  if (locked) return locked;
  const restored = [];
  for (const name of FILES) {
    const source = path.join(home, "rollback", name);
    if (!fs.existsSync(source)) continue;
    const gate = assertTestPath(path.join(home, name));
    if (!gate.ok) return { ok: false, code: gate.code, catalogWrite: false };
    fs.copyFileSync(source, gate.path);
    restored.push(name);
  }
  return { ok: true, restored, catalogWrite: false };
}

module.exports = { backupHome, restoreHome, snapshotHome, createSnapshot, verifySnapshot, restoreSnapshot, cutoverGate, snapshotDigest, codeDigests, SNAPSHOT_VERSION, RECREATION };
