"use strict";

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

function workLog(home) {
  return path.join(home, "work.log");
}

function verifyLine(home, taskId) {
  const log = workLog(home);
  const child = spawnSync(process.execPath, [
    "-e",
    "const fs=require('fs'); const text=fs.readFileSync(process.argv[1],'utf8'); process.exit(text.split(/\\n/).includes(process.argv[2])?0:1);",
    log,
    taskId,
  ], { encoding: "utf8" });
  return { name: `unit:side-effect:${taskId}`, passed: child.status === 0 };
}

function work(task, { home }) {
  fs.appendFileSync(workLog(home), `${task.id}\n`);
  return {
    ok: true,
    files: ["work.log"],
    tests: [verifyLine(home, task.id)],
  };
}

function defect() {
  return {
    ok: false,
    files: [],
    tests: [{ name: "unit:defect", passed: false, detail: "bilinçli başarısız kontrol" }],
  };
}

const HANDLERS = { work, defect };

module.exports = { HANDLERS, verifyLine };
