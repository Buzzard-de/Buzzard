"use strict";

const crypto = require("crypto");
const { spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const { isLiveHome, isLivePid, LIVE_PIDS } = require("./homeLock");
const { verifySnapshot } = require("./rollback");

const PIDFD_HELPER = path.join(__dirname, "native", "pidfd-signal");
const PERMIT_NAME = "live-cutover-permit.json";
const GRANT_NAME = "live-cutover-grant.json";
const RUNNER_NAME = "live-cutover-runner.json";

function outsideHome(dir, home) {
  const root = path.resolve(home || "");
  const target = path.resolve(dir || "");
  return target !== root && !target.startsWith(`${root}${path.sep}`);
}

function helperReady(helperPath) {
  try {
    const stat = fs.statSync(helperPath || PIDFD_HELPER);
    return stat.isFile() && (stat.mode & 0o111) !== 0;
  } catch (error) {
    return false;
  }
}

function readIdentity(pid) {
  const { readProcIdentity } = require("./runnerSlot");
  return readProcIdentity(pid);
}

function readJson(file) {
  try {
    return { ok: true, value: JSON.parse(fs.readFileSync(file, "utf8")) };
  } catch (error) {
    return { ok: false, code: "PERMIT_UNREADABLE" };
  }
}

function issueLiveCutoverPermit({ home, snapshotDir, now = Date.now(), ttlMs = 15 * 60 * 1000, helperPath = null } = {}) {
  const root = path.resolve(home || "");
  const shot = path.resolve(snapshotDir || "");
  if (!home || !snapshotDir) return { ok: false, code: "PERMIT_INCOMPLETE", backupVerified: false, cutoverAllowed: false };
  if (!outsideHome(shot, root)) return { ok: false, code: "SNAPSHOT_INSIDE_HOME", backupVerified: false, cutoverAllowed: false };
  if (!Number.isFinite(ttlMs) || ttlMs <= 0 || ttlMs > 15 * 60 * 1000) return { ok: false, code: "PERMIT_WINDOW_INVALID", backupVerified: false, cutoverAllowed: false };
  if (!helperReady(helperPath)) return { ok: false, code: "PIDFD_UNAVAILABLE", backupVerified: false, cutoverAllowed: false };
  const verified = verifySnapshot(shot);
  if (!verified.ok) return { ok: false, code: verified.code || "BACKUP_REQUIRED", backupVerified: false, cutoverAllowed: false };
  if (path.resolve(verified.manifest.source || "") !== root) return { ok: false, code: "PERMIT_HOME_MISMATCH", backupVerified: false, cutoverAllowed: false };
  if (!verified.manifest.files["plan.json"] || !verified.manifest.files["queue.json"]) {
    return { ok: false, code: "BACKUP_INCOMPLETE", backupVerified: false, cutoverAllowed: false };
  }
  const permit = {
    kind: "LIVE_CUTOVER",
    singleUse: true,
    protectHome: true,
    home: root,
    snapshotDir: shot,
    snapshotDigest: verified.manifest.digest,
    nonce: crypto.randomBytes(16).toString("hex"),
    issuedAt: new Date(now).toISOString(),
    expiresAt: new Date(now + ttlMs).toISOString(),
  };
  const permitPath = path.join(shot, PERMIT_NAME);
  try {
    fs.writeFileSync(permitPath, `${JSON.stringify(permit)}\n`, { flag: "wx" });
  } catch (error) {
    return { ok: false, code: error.code === "EEXIST" ? "PERMIT_ALREADY_ISSUED" : "PERMIT_UNREADABLE", backupVerified: true, cutoverAllowed: false };
  }
  return { ok: true, code: "LIVE_CUTOVER_ISSUED", permitPath, permit, backupVerified: true, cutoverAllowed: false };
}

function matchingGrant(grantPath, home) {
  if (!grantPath || !home) return null;
  const read = readJson(grantPath);
  if (!read.ok || !read.value || read.value.kind !== "LIVE_CUTOVER_GRANT") return null;
  if (path.resolve(read.value.home || "") !== path.resolve(home)) return null;
  return read.value;
}

function liveStackRunning() {
  return LIVE_PIDS.some((pid) => {
    try {
      return fs.existsSync(`/proc/${pid}`);
    } catch (error) {
      return true;
    }
  });
}

function consumeLiveCutoverPermit({ permitPath, home, now = Date.now(), helperPath = null } = {}) {
  const root = path.resolve(home || "");
  if (!permitPath || !home) return { ok: false, code: "LIVE_HOME_LOCKED", backupVerified: false, cutoverAllowed: false };
  if (isLiveHome(root) && liveStackRunning()) return { ok: false, code: "RUNNER_STILL_ALIVE", backupVerified: false, cutoverAllowed: false };
  if (!outsideHome(permitPath, root)) return { ok: false, code: "SNAPSHOT_INSIDE_HOME", backupVerified: false, cutoverAllowed: false };
  if (!helperReady(helperPath)) return { ok: false, code: "PIDFD_UNAVAILABLE", backupVerified: false, cutoverAllowed: false };
  const self = readIdentity(process.pid);
  if (!self.alive || self.uncertain || self.startTicks == null || isLivePid(self.pid)) {
    return { ok: false, code: self.live || isLivePid(self.pid) ? "LIVE_PID_FORBIDDEN" : "IDENTITY_UNCERTAIN", backupVerified: false, cutoverAllowed: false };
  }
  const read = readJson(permitPath);
  if (!read.ok) return { ok: false, code: "PERMIT_CONSUMED", backupVerified: false, cutoverAllowed: false };
  const permit = read.value;
  if (!permit || permit.kind !== "LIVE_CUTOVER" || permit.singleUse !== true || permit.protectHome !== true) {
    return { ok: false, code: "LIVE_HOME_LOCKED", backupVerified: false, cutoverAllowed: false };
  }
  if (path.resolve(permit.home || "") !== root) return { ok: false, code: "PERMIT_HOME_MISMATCH", backupVerified: false, cutoverAllowed: false };
  const issued = Date.parse(permit.issuedAt);
  const expires = Date.parse(permit.expiresAt);
  if (!Number.isFinite(issued) || !Number.isFinite(expires) || now < issued || now >= expires || expires - issued > 15 * 60 * 1000) {
    return { ok: false, code: "PERMIT_EXPIRED", backupVerified: false, cutoverAllowed: false };
  }
  const verified = verifySnapshot(permit.snapshotDir);
  if (!verified.ok || verified.manifest.digest !== permit.snapshotDigest || path.resolve(verified.manifest.source || "") !== root) {
    return { ok: false, code: verified.ok ? "SNAPSHOT_MISMATCH" : (verified.code || "BACKUP_REQUIRED"), backupVerified: false, cutoverAllowed: false };
  }
  const consumedPath = `${permitPath}.consumed`;
  try {
    fs.renameSync(permitPath, consumedPath);
  } catch (error) {
    return { ok: false, code: "PERMIT_CONSUMED", backupVerified: true, cutoverAllowed: false };
  }
  const grant = {
    kind: "LIVE_CUTOVER_GRANT",
    protectHome: true,
    home: root,
    snapshotDir: permit.snapshotDir,
    snapshotDigest: permit.snapshotDigest,
    nonce: permit.nonce,
    supervisorPid: self.pid,
    supervisorStartTicks: String(self.startTicks),
    issuedAt: permit.issuedAt,
    expiresAt: permit.expiresAt,
  };
  const grantPath = path.join(permit.snapshotDir, GRANT_NAME);
  grant.grantPath = grantPath;
  grant.consumedPath = consumedPath;
  try {
    fs.writeFileSync(grantPath, `${JSON.stringify(grant)}\n`, { flag: "wx" });
  } catch (error) {
    return { ok: false, code: "PERMIT_CONSUMED", backupVerified: true, cutoverAllowed: false };
  }
  return { ok: true, code: "LIVE_CUTOVER_CONSUMED", grant, grantPath, backupVerified: true, cutoverAllowed: false };
}

function slotGrantAllows(home, grant) {
  if (!grant || grant.kind !== "LIVE_CUTOVER_GRANT" || grant.protectHome !== true || !grant.grantPath || !grant.consumedPath) return false;
  if (path.resolve(grant.home || "") !== path.resolve(home || "")) return false;
  const self = readIdentity(process.pid);
  if (!self.alive || self.uncertain || Number(grant.supervisorPid) !== self.pid || String(grant.supervisorStartTicks) !== String(self.startTicks)) return false;
  const onDisk = readJson(grant.grantPath);
  const consumed = readJson(grant.consumedPath);
  if (!onDisk.ok || !consumed.ok) return false;
  if (onDisk.value.nonce !== grant.nonce || consumed.value.nonce !== grant.nonce || consumed.value.snapshotDigest !== grant.snapshotDigest) return false;
  const verified = verifySnapshot(grant.snapshotDir);
  return Boolean(verified.ok && verified.manifest.digest === grant.snapshotDigest && path.resolve(verified.manifest.source || "") === path.resolve(home || ""));
}

function claimDelegatedRunner({ grantPath, home } = {}) {
  const root = path.resolve(home || "");
  const grant = matchingGrant(grantPath, root);
  if (!grant || grant.protectHome !== true) return { ok: false, code: "LIVE_HOME_LOCKED", backupVerified: false, cutoverAllowed: false };
  if (!helperReady()) return { ok: false, code: "PIDFD_UNAVAILABLE", backupVerified: true, cutoverAllowed: false };
  const parent = readIdentity(process.ppid);
  const self = readIdentity(process.pid);
  if (!parent.alive || parent.uncertain || !self.alive || self.uncertain || self.startTicks == null) {
    return { ok: false, code: "IDENTITY_UNCERTAIN", backupVerified: true, cutoverAllowed: false };
  }
  if (isLivePid(self.pid) || isLivePid(parent.pid)) return { ok: false, code: "LIVE_PID_FORBIDDEN", backupVerified: true, cutoverAllowed: false };
  if (Number(parent.pid) !== Number(grant.supervisorPid) || String(parent.startTicks) !== String(grant.supervisorStartTicks)) {
    return { ok: false, code: "LIVE_HOME_LOCKED", backupVerified: true, cutoverAllowed: false };
  }
  const claimPath = path.join(path.dirname(grantPath), RUNNER_NAME);
  const body = `${JSON.stringify({ pid: self.pid, startTicks: String(self.startTicks), ppid: parent.pid })}\n`;
  try {
    fs.writeFileSync(claimPath, body, { flag: "wx" });
  } catch (error) {
    if (error.code !== "EEXIST") return { ok: false, code: "IDENTITY_UNCERTAIN", backupVerified: true, cutoverAllowed: false };
    const existing = readJson(claimPath);
    if (existing.ok && Number(existing.value.pid) === self.pid && String(existing.value.startTicks) === String(self.startTicks)) {
      return { ok: true, code: "LIVE_RUNNER_ADMITTED", grant, backupVerified: true, cutoverAllowed: false };
    }
    return { ok: false, code: "RUNNER_STILL_ALIVE", backupVerified: true, cutoverAllowed: false };
  }
  return { ok: true, code: "LIVE_RUNNER_ADMITTED", grant, backupVerified: true, cutoverAllowed: false };
}

function issueStopGrant({ pid, startTicks, signal = "SIGTERM", dir, confirmLive = false } = {}) {
  const numeric = Number(pid);
  if (!Number.isInteger(numeric) || numeric <= 1) return { ok: false, code: "LIVE_PID_FORBIDDEN", signal: null, issued: false };
  if (isLivePid(numeric) && confirmLive !== true) return { ok: false, code: "LIVE_PID_FORBIDDEN", signal: null, issued: false };
  if (signal !== "SIGTERM" && signal !== "SIGKILL") return { ok: false, code: "SIGNAL_REFUSED", signal: null, issued: false };
  if (!dir || !startTicks || !outsideHome(dir, require("./autonomyBridge").LIVE_HOME)) {
    return { ok: false, code: "LIVE_HOME_LOCKED", signal: null, issued: false };
  }
  const identity = readIdentity(numeric);
  if (!identity.alive || identity.uncertain || identity.startTicks == null) {
    return { ok: false, code: identity.uncertain || identity.alive !== false ? "IDENTITY_UNCERTAIN" : "PID_REUSED", signal: null, issued: false };
  }
  if (String(identity.startTicks) !== String(startTicks)) return { ok: false, code: "PID_REUSED", signal: null, issued: false };
  const grantPath = path.join(path.resolve(dir), `pidfd-stop-${crypto.randomBytes(8).toString("hex")}.grant`);
  const body = `PIDFD_STOP_GRANT\n${numeric}\n${identity.startTicks}\n${signal}\n1\n`;
  try {
    fs.writeFileSync(grantPath, body, { flag: "wx" });
  } catch (error) {
    return { ok: false, code: "PERMIT_UNREADABLE", signal: null, issued: false };
  }
  return { ok: true, code: "STOP_GRANT_ISSUED", grantPath, signal: null, issued: true };
}

function signalGrantedStop(grantPath, { dry = false } = {}) {
  if (!helperReady()) return { ok: false, code: "PIDFD_UNAVAILABLE", signal: null };
  if (!grantPath || isLiveHome(grantPath) || isLiveHome(path.dirname(grantPath))) {
    return { ok: false, code: "LIVE_HOME_LOCKED", signal: null };
  }
  let result;
  try {
    result = spawnSync(PIDFD_HELPER, [dry ? "check-granted" : "send-granted", grantPath], { encoding: "utf8", timeout: 3000 });
  } catch (error) {
    return { ok: false, code: "PIDFD_UNAVAILABLE", signal: null };
  }
  let parsed = null;
  try {
    const lines = String(result.stdout || "").trim().split("\n").filter(Boolean);
    parsed = lines.length ? JSON.parse(lines[lines.length - 1]) : null;
  } catch (error) {
    parsed = null;
  }
  if (!parsed || parsed.ok !== true) return { ok: false, code: (parsed && parsed.code) || "PIDFD_UNAVAILABLE", signal: null };
  return { ok: true, code: parsed.code, signal: parsed.signal || null };
}

function restoreProvenFile(source, dest, expectedSha256) {
  if (isLiveHome(dest) || isLiveHome(path.dirname(dest || ""))) return { ok: false, code: "LIVE_HOME_LOCKED", restored: false };
  let bytes;
  try {
    bytes = fs.readFileSync(source);
  } catch (error) {
    return { ok: false, code: "ROLLBACK_SOURCE_MISSING", restored: false };
  }
  const sha256 = crypto.createHash("sha256").update(bytes).digest("hex");
  if (!expectedSha256 || sha256 !== expectedSha256) return { ok: false, code: "ROLLBACK_UNPROVEN", restored: false, sha256 };
  const parent = path.dirname(path.resolve(dest));
  if (isLiveHome(parent) || path.resolve(dest).startsWith(`${path.resolve(require("./autonomyBridge").LIVE_HOME)}${path.sep}`)) {
    return { ok: false, code: "LIVE_HOME_LOCKED", restored: false };
  }
  fs.mkdirSync(parent, { recursive: true });
  fs.writeFileSync(dest, bytes);
  const written = crypto.createHash("sha256").update(fs.readFileSync(dest)).digest("hex");
  if (written !== expectedSha256) return { ok: false, code: "ROLLBACK_MISMATCH", restored: false };
  return { ok: true, code: "ROLLBACK_RESTORED", restored: true, sha256 };
}

module.exports = {
  issueLiveCutoverPermit,
  consumeLiveCutoverPermit,
  claimDelegatedRunner,
  matchingGrant,
  slotGrantAllows,
  restoreProvenFile,
  issueStopGrant,
  signalGrantedStop,
  helperReady,
};
