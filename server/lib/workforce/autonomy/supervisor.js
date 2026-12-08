"use strict";

const { spawn } = require("child_process");
const { backoffMs } = require("../runtime/policy");
const { staleAction } = require("../runtime/watchdog");

function supervise({
  home,
  cliPath,
  maxCrashes = 5,
  spawnImpl = spawn,
  sleepImpl = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  env = {},
} = {}) {
  const generations = [];

  function wait(child) {
    return new Promise((resolve) => {
      let stderr = "";
      if (child.stderr) child.stderr.on("data", (chunk) => { stderr += chunk; });
      child.once("exit", (code, signal) => resolve({ code, signal, stderr }));
    });
  }

  async function loop() {
    let crashes = 0;
    while (crashes < maxCrashes) {
      const child = spawnImpl(process.execPath, [cliPath, home], {
        env: { ...process.env, ...env },
        stdio: ["ignore", "pipe", "pipe"],
      });
      const exit = await wait(child);
      generations.push({ pid: child.pid, code: exit.code, signal: exit.signal });
      if (exit.code === 0 && !exit.signal) return { ok: true, crashes, generations, catalogWrite: false };
      crashes += 1;
      if (crashes >= maxCrashes) return { ok: false, code: "RESTART_LIMIT", crashes, generations, catalogWrite: false };
      await sleepImpl(backoffMs(crashes));
    }
    return { ok: false, code: "RESTART_LIMIT", crashes, generations, catalogWrite: false };
  }

  return loop();
}

module.exports = { supervise, staleAction, backoffMs };
