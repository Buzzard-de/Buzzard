"use strict";

const WINDOW_MS = 15_000;

function parseKernelLine(line) {
  const matched = String(line || "").match(/^\[([A-Za-z]{3} [A-Za-z]{3}\s+\d+ \d{2}:\d{2}:\d{2} \d{4})\]\s+(.*)$/);
  if (!matched) return null;
  const at = Date.parse(`${matched[1].replace(/\s+/g, " ")} UTC`);
  if (!Number.isFinite(at)) return null;
  return { at, text: matched[2] };
}

function kernelNear(killedAt, lines = [], windowMs = WINDOW_MS) {
  const at = Date.parse(killedAt);
  const near = [];
  for (const line of lines) {
    const parsed = parseKernelLine(line);
    if (!parsed || Math.abs(parsed.at - at) > windowMs) continue;
    near.push(parsed.text);
  }
  if (near.some((text) => /Out of memory: Killed process/i.test(text))) return { kernel: "OOM_KILL", near };
  if (near.some((text) => /virtual machine fork/i.test(text))) return { kernel: "HOST_FORK_NEAR", near, balloonIsOom: false };
  if (near.some((text) => /Out of puff/i.test(text))) return { kernel: "BALLOON_PRESSURE", near, balloonIsOom: false };
  return { kernel: "NO_KERNEL_LINE", near };
}

function classifyKill({ startedAt, killedAt, staleMs = 120_000, graceMs = 120_000, kernelLines = [] } = {}) {
  const lifeMs = Date.parse(killedAt) - Date.parse(startedAt);
  if (!Number.isFinite(lifeMs) || lifeMs < 0) return { ok: false, code: "TIMING_INVALID", lifeMs: null };
  const timerMs = staleMs + graceMs;
  const watchdogStalePossible = lifeMs >= timerMs;
  const kernel = kernelNear(killedAt, kernelLines);
  let code = "SENDER_UNKNOWN";
  if (kernel.kernel === "OOM_KILL") code = "OOM_KILL";
  else if (kernel.kernel === "HOST_FORK_NEAR") code = "HOST_FORK_NEAR";
  else if (!watchdogStalePossible) code = "SENDER_UNKNOWN";
  else code = "SIGKILL_UNPROVEN";
  return {
    ok: true,
    code,
    lifeMs,
    timerMs,
    watchdogStalePossible: code === "OOM_KILL" || code === "HOST_FORK_NEAR" ? false : watchdogStalePossible,
    oomEvidenced: code === "OOM_KILL",
    kernel: kernel.kernel,
    processTouched: false,
  };
}

function classifySeries(rows, limits) {
  const classified = rows.map((row) => ({ ...row, ...classifyKill({ ...limits, ...row }) }));
  return {
    ok: classified.every((row) => row.ok),
    code: "KILL_SERIES",
    classified,
    processTouched: false,
  };
}

module.exports = { parseKernelLine, classifyKill, classifySeries };
