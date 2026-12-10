"use strict";

const path = require("path");

function moduleView({ startedAtMs, mtimeMs, exists = true } = {}) {
  if (exists !== true) return { view: "ABSENT", editedAfterStart: false };
  if (!Number.isFinite(startedAtMs) || !Number.isFinite(mtimeMs)) return { view: "UNMEASURED", editedAfterStart: false };
  const editedAfterStart = mtimeMs > startedAtMs;
  return {
    view: editedAfterStart ? "ON_DISK_NOT_IN_PROCESS" : "NOT_EDITED_AFTER_START",
    editedAfterStart,
  };
}

function backlogSource(home, liveHome) {
  const live = path.resolve(home || "") === path.resolve(liveHome || "");
  return {
    plan: "plan.json",
    backlog: live ? "IGNORED_ON_LIVE_HOME" : "backlog.json",
    live,
    sameDirectoryCanStillBeUnloaded: true,
    restartRequiredForNewModules: true,
    processTouched: false,
  };
}

module.exports = { moduleView, backlogSource };
