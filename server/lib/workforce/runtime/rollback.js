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

const SNAPSHOT_FILES = ["plan.json", "queue.json", "journal.jsonl", "clock.json", "plan-state.json", "errors.jsonl"];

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

module.exports = { backupHome, restoreHome, snapshotHome };
