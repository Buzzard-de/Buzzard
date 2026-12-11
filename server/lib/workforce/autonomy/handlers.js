"use strict";

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");
const { runDepartmentChain, sampleChain } = require("../departments/flow");

const LIVE_HOME = path.resolve(__dirname, "../records/eight-day");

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

function moduleFile(home, taskId) {
  const safe = String(taskId).replace(/[^a-z0-9-]/gi, "");
  if (!safe) return null;
  return path.join(home, "src", `${safe}.js`);
}

function verifyModule(file, taskId) {
  const child = spawnSync(process.execPath, [
    "-e",
    "const loaded=require(process.argv[1]); process.exit(loaded.id===process.argv[2]?0:1);",
    file,
    taskId,
  ], { encoding: "utf8" });
  return { name: `unit:module:${taskId}`, passed: child.status === 0 };
}

function work(task, { home }) {
  fs.appendFileSync(workLog(home), `${task.id}\n`);
  const file = moduleFile(home, task.id);
  const files = ["work.log"];
  const tests = [verifyLine(home, task.id)];
  if (file) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, `"use strict";\nmodule.exports = { id: ${JSON.stringify(task.id)} };\n`);
    files.push(path.relative(home, file));
    tests.push(verifyModule(file, task.id));
  }
  return { ok: true, files, tests };
}

function defect() {
  return {
    ok: false,
    files: [],
    tests: [{ name: "unit:defect", passed: false, detail: "bilinçli başarısız kontrol" }],
  };
}

function department(task, { home }) {
  const root = path.resolve(home || "");
  if (root === LIVE_HOME) {
    return {
      ok: false,
      code: "LIVE_HOME_LOCKED",
      files: [],
      tests: [{ name: "unit:live-lock", passed: true }],
      catalogWrite: false,
      commercialStarted: false,
    };
  }
  if (task?.payload?.forceFail === true) {
    return { ok: false, files: [], tests: [{ name: "unit:forced", passed: false }], catalogWrite: false, commercialStarted: false };
  }
  const result = runDepartmentChain(task?.payload?.chain || sampleChain());
  fs.mkdirSync(root, { recursive: true });
  fs.writeFileSync(path.join(root, "department-result.json"), `${JSON.stringify({
    id: task.id,
    code: result.code,
    catalogWrite: false,
    commercialStarted: false,
  }, null, 2)}\n`);
  return {
    ok: result.ok === true,
    code: result.code,
    files: ["department-result.json"],
    tests: result.tests,
    catalogWrite: false,
    commercialStarted: false,
  };
}

const HANDLERS = { work, defect, department };

module.exports = { HANDLERS, verifyLine };
