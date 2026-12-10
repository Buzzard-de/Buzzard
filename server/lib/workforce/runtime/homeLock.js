"use strict";

const path = require("path");
const { LIVE_HOME } = require("./autonomyBridge");
const { verifySnapshot } = require("./rollback");

const PERMIT_MAX_MS = 15 * 60 * 1000;
const LIVE_PIDS = Object.freeze([2113478, 2113730, 2236690, 2186306]);

function isLiveHome(home) {
  return path.resolve(home || "") === LIVE_HOME;
}

function isLivePid(pid) {
  return LIVE_PIDS.includes(Number(pid));
}

function describePermit({ home, snapshotDir, snapshotDigest, now = Date.now(), ttlMs = PERMIT_MAX_MS } = {}) {
  if (!home || !snapshotDir || !snapshotDigest) return { ok: false, code: "PERMIT_INCOMPLETE", permit: null, executable: false, cutoverAllowed: false };
  if (!Number.isFinite(ttlMs) || ttlMs <= 0 || ttlMs > PERMIT_MAX_MS) return { ok: false, code: "PERMIT_WINDOW_INVALID", permit: null, executable: false, cutoverAllowed: false };
  const permit = {
    approved: true,
    home: path.resolve(home),
    snapshotDir: path.resolve(snapshotDir),
    snapshotDigest,
    issuedAt: new Date(now).toISOString(),
    expiresAt: new Date(now + ttlMs).toISOString(),
    executable: !isLiveHome(home),
  };
  return { ok: true, code: "PERMIT_DESCRIBED", permit, executable: permit.executable, cutoverAllowed: false };
}

function evaluatePermit(permit, { now = Date.now() } = {}) {
  if (!permit) return { ok: false, code: "PERMIT_ABSENT", executable: false, cutoverAllowed: false, backupVerified: false };
  if (permit.approved !== true) return { ok: false, code: "LIVE_HOME_LOCKED", executable: false, cutoverAllowed: false };
  const issued = Date.parse(permit.issuedAt);
  const expires = Date.parse(permit.expiresAt);
  if (!Number.isFinite(issued) || !Number.isFinite(expires) || expires <= issued || expires - issued > PERMIT_MAX_MS) {
    return { ok: false, code: "PERMIT_WINDOW_INVALID", executable: false, cutoverAllowed: false };
  }
  if (now < issued || now >= expires) return { ok: false, code: "PERMIT_EXPIRED", executable: false, cutoverAllowed: false };
  const verified = verifySnapshot(permit.snapshotDir);
  if (!verified.ok) return { ok: false, code: verified.code, executable: false, backupVerified: false, cutoverAllowed: false };
  if (verified.manifest.digest !== permit.snapshotDigest) return { ok: false, code: "SNAPSHOT_MISMATCH", executable: false, cutoverAllowed: false };
  if (!isLiveHome(permit.home) && path.resolve(verified.manifest.source || "") !== path.resolve(permit.home)) {
    return { ok: false, code: "PERMIT_HOME_MISMATCH", executable: false, cutoverAllowed: false };
  }
  return {
    ok: true,
    code: "PERMIT_VALID",
    executable: permit.executable === true && !isLiveHome(permit.home),
    backupVerified: true,
    cutoverAllowed: false,
    expiresAt: permit.expiresAt,
  };
}

function decideHome({ home, permit = null, protectedHome = false, now = Date.now() } = {}) {
  const live = isLiveHome(home);
  if (!live && !protectedHome) return { ok: true, code: "ISOLATED_HOME", executable: true, cutoverAllowed: false, processTouched: false };
  if (!permit) return { ok: false, code: "LIVE_HOME_LOCKED", executable: false, cutoverAllowed: false, processTouched: false };
  const gate = evaluatePermit(permit, { now });
  if (!gate.ok) return { ...gate, processTouched: false, cutoverAllowed: false };
  if (path.resolve(permit.home) !== path.resolve(home)) return { ok: false, code: "PERMIT_HOME_MISMATCH", executable: false, cutoverAllowed: false, processTouched: false };
  if (live || gate.executable !== true) {
    return { ok: false, code: "USER_APPROVAL_REQUIRED", permitValid: true, executable: false, cutoverAllowed: false, processTouched: false };
  }
  return { ok: true, code: "PERMIT_VALID", executable: true, cutoverAllowed: false, processTouched: false, expiresAt: gate.expiresAt };
}

module.exports = { PERMIT_MAX_MS, LIVE_PIDS, isLiveHome, isLivePid, describePermit, evaluatePermit, decideHome };
