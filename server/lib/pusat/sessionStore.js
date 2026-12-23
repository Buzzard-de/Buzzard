/**
 * Isolated local session registry for Pusat dry-run approval.
 * This is not a live identity provider. Live identity stays EXTERNAL ACCESS REQUIRED.
 * Caller-supplied authenticated/signedIn flags are never stored as proof.
 */
const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { openIsolatedStore } = require("../finalWave/isolatedStore");
const { assertIsolatedPath } = require("../finalWave/pathGuard");
const { isAiIdentity } = require("../identity/canonicalRegistry");

const HUMAN_ROLES = Object.freeze(["human", "operator", "admin", "administrator"]);
const DEFAULT_STORE = path.join(os.tmpdir(), "buzzard-g08-session-registry.sqlite");

let db = null;
let openedPath = null;

function storePath() {
  return assertIsolatedPath(process.env.BUZZARD_G08_SESSION_STORE || DEFAULT_STORE);
}

function openSessionStore(explicitPath) {
  const resolved = assertIsolatedPath(explicitPath || storePath());
  if (db && openedPath === resolved) return db;
  closeSessionStore();
  fs.mkdirSync(path.dirname(resolved), { recursive: true });
  db = openIsolatedStore(resolved);
  db.exec(`
    CREATE TABLE IF NOT EXISTS g08_sessions (
      session_id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      role TEXT NOT NULL,
      issued_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      revoked INTEGER NOT NULL DEFAULT 0,
      source TEXT NOT NULL,
      live INTEGER NOT NULL DEFAULT 0
    );
  `);
  openedPath = resolved;
  return db;
}

function closeSessionStore() {
  if (db) {
    try {
      db.close();
    } catch {
      /* already closed */
    }
  }
  db = null;
  openedPath = null;
}

function resetSessionStore(explicitPath) {
  closeSessionStore();
  const resolved = assertIsolatedPath(explicitPath || storePath());
  for (const suffix of ["", "-wal", "-shm"]) {
    const file = `${resolved}${suffix}`;
    if (fs.existsSync(file)) fs.unlinkSync(file);
  }
  return openSessionStore(resolved);
}

function liveIdentityStatus() {
  return {
    live: false,
    liveIdentity: false,
    identityProvider: "NONE",
    accessStatus: "EXTERNAL ACCESS REQUIRED",
    reason: "NO_LIVE_IDENTITY_PROVIDER",
  };
}

function issueLocalDryRunSession({ userId, role = "human", ttlMs = 60 * 60 * 1000 } = {}) {
  const id = String(userId || "").trim();
  const normalizedRole = String(role || "human").trim().toLowerCase();
  if (!id) {
    return { ok: false, code: "SESSION_USER_REQUIRED", live: false, ...liveIdentityStatus() };
  }
  if (isAiIdentity(id) || isAiIdentity(normalizedRole)) {
    return { ok: false, code: "AI_SELF_APPROVAL_DENIED", live: false, ...liveIdentityStatus() };
  }
  if (!HUMAN_ROLES.includes(normalizedRole)) {
    return { ok: false, code: "PERMISSION_DENIED", live: false, ...liveIdentityStatus() };
  }
  const store = openSessionStore();
  const sessionId = `g08sess_${crypto.randomBytes(16).toString("hex")}`;
  const issuedAt = new Date();
  const expiresAt = new Date(issuedAt.getTime() + Number(ttlMs || 0));
  store
    .prepare(
      `INSERT INTO g08_sessions
        (session_id, user_id, role, issued_at, expires_at, revoked, source, live)
       VALUES (?, ?, ?, ?, ?, 0, ?, 0)`
    )
    .run(sessionId, id, normalizedRole, issuedAt.toISOString(), expiresAt.toISOString(), "LOCAL_DRY_RUN_SESSION_STORE");
  return {
    ok: true,
    sessionId,
    userId: id,
    role: normalizedRole,
    live: false,
    dryRun: true,
    source: "LOCAL_DRY_RUN_SESSION_STORE",
    ...liveIdentityStatus(),
  };
}

function lookupSession(sessionId) {
  const id = String(sessionId || "").trim();
  if (!id) return null;
  const store = openSessionStore();
  const row = store.prepare("SELECT * FROM g08_sessions WHERE session_id = ?").get(id);
  if (!row) return null;
  if (row.revoked) return { ...row, valid: false, reason: "SESSION_REVOKED" };
  if (Date.parse(row.expires_at) <= Date.now()) return { ...row, valid: false, reason: "SESSION_EXPIRED" };
  return { ...row, valid: true };
}

function revokeSession(sessionId) {
  const store = openSessionStore();
  store.prepare("UPDATE g08_sessions SET revoked = 1 WHERE session_id = ?").run(String(sessionId || ""));
}

module.exports = {
  HUMAN_ROLES,
  liveIdentityStatus,
  issueLocalDryRunSession,
  lookupSession,
  revokeSession,
  openSessionStore,
  closeSessionStore,
  resetSessionStore,
};
