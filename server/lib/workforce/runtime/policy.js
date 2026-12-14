"use strict";

const PROGRAM_START = "2026-12-07T19:58:00.000Z";
const PROGRAM_HOURS = 192;
const PROGRAM_DEADLINE = "2026-12-15T19:58:00.000Z";
const BACKOFF_CAP_MS = 300_000;

function backoffMs(crashNumber) {
  const raw = 1000 * (2 ** Math.max(0, Number(crashNumber) - 1));
  if (!Number.isFinite(raw) || raw < 0) return BACKOFF_CAP_MS;
  return Math.min(BACKOFF_CAP_MS, raw);
}

function deadlineReached(now, deadlineAt) {
  return Number.isFinite(deadlineAt) && now >= deadlineAt;
}

module.exports = {
  PROGRAM_START,
  PROGRAM_HOURS,
  PROGRAM_DEADLINE,
  BACKOFF_CAP_MS,
  backoffMs,
  deadlineReached,
};
