"use strict";

const fs = require("fs");
const path = require("path");
const { createAutonomy } = require("../autonomy/orchestrator");

const LIVE_HOME = path.resolve(__dirname, "../records/eight-day");

function autonomyAllowed(home, requested) {
  const root = path.resolve(home || "");
  if (root === LIVE_HOME) return { ok: false, code: "LIVE_HOME_LOCKED", catalogWrite: false };
  if (requested !== true) return { ok: false, code: "AUTONOMY_DISABLED", catalogWrite: false };
  const marker = path.join(root, "autonomy.json");
  if (!fs.existsSync(marker)) return { ok: false, code: "AUTONOMY_DISABLED", catalogWrite: false };
  const body = JSON.parse(fs.readFileSync(marker, "utf8"));
  if (body.enabled !== true) return { ok: false, code: "AUTONOMY_DISABLED", catalogWrite: false };
  return { ok: true, catalogWrite: false };
}

function attachAutonomy(home, requested) {
  const gate = autonomyAllowed(home, requested);
  if (!gate.ok) return { enabled: false, code: gate.code, tick() { return { code: "DISABLED" }; } };
  const engine = createAutonomy({ home });
  if (!engine.ok) return { enabled: false, code: engine.code, tick() { return { code: engine.code }; } };
  engine.seed();
  return { enabled: true, code: "ARMED", tick: () => engine.tick(), store: engine.store };
}

module.exports = { LIVE_HOME, autonomyAllowed, attachAutonomy };
