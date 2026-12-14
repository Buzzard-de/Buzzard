"use strict";

const fs = require("fs");
const path = require("path");
const { createAutonomy } = require("./orchestrator");

const home = process.argv[2];
if (!home) {
  process.stderr.write("usage: node cli.js <home>\n");
  process.exit(2);
}

const crashAfter = Number(process.env.CRASH_AFTER_COMPLETIONS || 0);
const crashFlag = path.join(home, "crashed.flag");
const engine = createAutonomy({ home });
if (!engine.ok) {
  process.stderr.write(`${engine.code}\n`);
  process.exit(2);
}
engine.seed();
let finished = 0;
for (let index = 0; index < 30; index += 1) {
  const before = engine.store.snapshot().tasks.filter((task) => task.status === "COMPLETED").length;
  const step = engine.tick();
  const after = engine.store.snapshot().tasks.filter((task) => task.status === "COMPLETED").length;
  if (after > before) finished += 1;
  if (crashAfter > 0 && !fs.existsSync(crashFlag) && finished >= crashAfter) {
    fs.writeFileSync(crashFlag, `${process.pid}\n`);
    process.exit(86);
  }
  if (step.code === "IDLE_SCANNED" || step.code === "RESOURCE_WAIT" || step.code === "HOLD") break;
}
process.exit(0);
