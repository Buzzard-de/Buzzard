"use strict";

const fs = require("fs");
const path = require("path");
const { createRunner } = require("./runner");
const { superviseUntil } = require("./watchdog");
const { PROGRAM_DEADLINE } = require("./policy");

const command = process.argv[2];
const home = process.argv[3];

if (command === "supervise") {
  if (!home) {
    process.stderr.write("usage: node cli.js supervise <home>\n");
    process.exit(2);
  }
  const plan = JSON.parse(fs.readFileSync(path.join(home, "plan.json"), "utf8"));
  const deadlineAt = Date.parse(plan.program?.deadlineAt || PROGRAM_DEADLINE);
  superviseUntil({
    home,
    cliPath: __filename,
    deadlineAt,
    env: {
      DEADLINE_AT: new Date(deadlineAt).toISOString(),
      IDLE_POLLS: String(plan.program?.idlePolls ?? 30000),
      IDLE_POLL_MS: String(plan.program?.idlePollMs ?? 30000),
      CRASH_AFTER_COMPLETIONS: "0",
      HOLD_MS: "0",
    },
  }).then((result) => {
    process.stdout.write(`${JSON.stringify({ code: result.code, generations: result.generations.length, crashes: result.crashes })}\n`);
    process.exit(result.ok ? 0 : 1);
  }).catch((error) => {
    process.stderr.write(`${error && error.stack ? error.stack : String(error)}\n`);
    process.exit(1);
  });
} else if (command !== "run" || !home) {
  process.stderr.write("usage: node cli.js run <home>\n");
  process.exit(2);
} else {
  const deadlineAt = process.env.DEADLINE_AT ? Date.parse(process.env.DEADLINE_AT) : null;
  const runner = createRunner({
    home,
    crashAfterCompletions: Number(process.env.CRASH_AFTER_COMPLETIONS || 0),
    holdMs: Number(process.env.HOLD_MS || 0),
    idlePolls: Number(process.env.IDLE_POLLS || 0),
    idlePollMs: Number(process.env.IDLE_POLL_MS || 0),
    deadlineAt: Number.isFinite(deadlineAt) ? deadlineAt : null,
    autonomy: process.env.BUZZARD_AUTONOMY === "1",
  });

  if (!runner.ok) {
    process.stderr.write(`${runner.code}\n`);
    process.exit(2);
  }

  const result = runner.run();
  if (result.code === "DEADLINE_REACHED") process.exit(0);
  if (!result.ok) {
    process.stderr.write(`${result.code}\n`);
    process.exit(1);
  }
  process.exit(0);
}
