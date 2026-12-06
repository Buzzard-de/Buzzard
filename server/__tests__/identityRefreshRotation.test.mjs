import { createHash, randomBytes } from "node:crypto";
import { mkdirSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { Worker } from "node:worker_threads";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";

const dbPath = path.join(tmpdir(), "buzzard-test-sqlite", `refresh-rotation-${process.pid}.sqlite`);
mkdirSync(path.dirname(dbPath), { recursive: true });
process.env.BUZZARD_DB_PATH = dbPath;
process.env.BUZZARD_SALES_ENABLED = "0";
process.env.NODE_ENV = "test";
delete process.env.ACCESS_TOKEN_MINUTES;
delete process.env.REFRESH_TOKEN_DAYS;
delete process.env.JWT_SECRET;
delete process.env.AUTH_SECRET;

const require = createRequire(import.meta.url);
const dbModule = fileURLToPath(new URL("../lib/db.js", import.meta.url));
const identityModule = fileURLToPath(new URL("../lib/identitySecurity.js", import.meta.url));
const { db, closeDatabaseIfOpen, rotateIdentityRefresh } = require("../lib/db");
const identity = require("../lib/identitySecurity");
const sqliteModule = require.resolve("better-sqlite3", { paths: [path.dirname(dbModule)] });

const rawTokens = [];

function remember(value) {
  if (typeof value === "string" && value) rawTokens.push(value);
  return value;
}

function device(name) {
  return { headers: { "user-agent": name }, socket: { remoteAddress: "127.0.0.1" } };
}

function registerAndLogin(label, agent) {
  const email = `${label}-${randomBytes(4).toString("hex")}@example.test`;
  const password = `Phrase-${randomBytes(6).toString("hex")}-9`;
  const created = identity.registerUser({ email, password, firstName: "Refresh", lastName: label }, device(agent));
  expect(created.userId).toBeTruthy();
  const session = identity.loginUser({ email, password }, device(agent));
  expect(session.refreshToken).toBeTruthy();
  remember(session.refreshToken);
  remember(session.accessToken);
  return { email, password, userId: created.userId, ...session };
}

function activeCount(userId, familyId) {
  const row = db
    .prepare(
      `SELECT COUNT(*) AS n FROM identity_sessions
       WHERE user_id = ? AND family_id = ? AND revoked = 0 AND expires_at > datetime('now')`
    )
    .get(userId, familyId);
  return row.n;
}

function familyOf(refreshToken) {
  const hash = createHash("sha256").update(refreshToken).digest("hex");
  return db.prepare("SELECT family_id, user_id, revoked FROM identity_sessions WHERE refresh_hash = ?").get(hash);
}

function storedText() {
  const sessions = db.prepare("SELECT * FROM identity_sessions").all();
  const audits = db.prepare("SELECT * FROM identity_security_audit").all();
  const attempts = db.prepare("SELECT * FROM identity_login_attempts").all();
  const tokens = db.prepare("SELECT * FROM identity_verification_tokens").all();
  return JSON.stringify({ sessions, audits, attempts, tokens });
}

function runWorker(kind, payload) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(
      `
      const { parentPort, workerData } = require("node:worker_threads");
      process.env.BUZZARD_DB_PATH = workerData.dbPath;
      process.env.BUZZARD_SALES_ENABLED = "0";
      process.env.NODE_ENV = "test";
      delete process.env.JWT_SECRET;
      delete process.env.AUTH_SECRET;
      const crypto = require("crypto");
      if (workerData.kind === "interrupt") {
        const Database = require(workerData.sqliteModule);
        const database = new Database(workerData.dbPath);
        database.pragma("busy_timeout = 1000");
        database.exec("BEGIN IMMEDIATE");
        database.prepare(
          "UPDATE identity_sessions SET revoked = 1 WHERE family_id = ? AND user_id = ? AND revoked = 0"
        ).run(workerData.familyId, workerData.userId);
        database.close();
        parentPort.postMessage({ closed: true });
      } else if (workerData.kind === "primitive") {
        const { rotateIdentityRefresh } = require(workerData.dbModule);
        const nextHash = crypto.randomBytes(32).toString("hex");
        try {
          const result = rotateIdentityRefresh({
            hash: workerData.hash,
            nextHash,
            expiresIn: "+30 days",
          });
          parentPort.postMessage({
            ok: result.ok === true,
            reuse: result.reuse === true,
            revoked: result.revoked === true,
            code: result.code || null,
          });
        } catch (error) {
          parentPort.postMessage({ ok: false, reuse: false, revoked: false, failed: true, code: error && error.code ? error.code : "ERROR" });
        }
      } else {
        const identity = require(workerData.identityModule);
        const result = identity.refreshAccessToken(
          { refreshToken: workerData.token },
          { headers: { "user-agent": "race" }, socket: { remoteAddress: "127.0.0.1" } }
        );
        parentPort.postMessage({ ok: Boolean(result && result.refreshToken), status: result && result.status ? result.status : 200 });
      }
      `,
      { eval: true, workerData: { kind, dbPath, dbModule, identityModule, sqliteModule, ...payload } }
    );
    worker.once("message", (message) => resolve(message));
    worker.once("error", reject);
  });
}

afterAll(() => {
  closeDatabaseIfOpen();
  rmSync(dbPath, { force: true });
  rmSync(`${dbPath}-wal`, { force: true });
  rmSync(`${dbPath}-shm`, { force: true });
});

describe("refresh token rotation", () => {
  it("rotates a refresh token and keeps the 30 minute and 30 day lifetimes", () => {
    const first = registerAndLogin("normal", "device-normal");
    const second = identity.refreshAccessToken({ refreshToken: first.refreshToken }, device("device-normal"));
    expect(second.status).toBeUndefined();
    expect(second.refreshToken).toBeTruthy();
    expect(second.refreshToken).not.toBe(first.refreshToken);
    remember(second.refreshToken);
    remember(second.accessToken);
    const payload = JSON.parse(Buffer.from(second.accessToken.split(".")[1], "base64url").toString("utf8"));
    expect(payload.exp - payload.iat).toBe(30 * 60);
    const stored = familyOf(second.refreshToken);
    expect(stored.revoked).toBe(0);
    const lifetime = db
      .prepare("SELECT expires_at > datetime('now', '+29 days') AS within FROM identity_sessions WHERE refresh_hash = ?")
      .get(createHash("sha256").update(second.refreshToken).digest("hex"));
    expect(lifetime.within).toBe(1);
    const status = identity.getIdentitySecurityStatus();
    expect(status.accessTokenMinutes).toBe(30);
    expect(status.refreshTokenDays).toBe(30);
  });

  it("returns 401 for a reused refresh token and revokes only that family", () => {
    const first = registerAndLogin("reuse", "device-reuse");
    const other = identity.loginUser({ email: first.email, password: first.password }, device("device-other"));
    remember(other.refreshToken);
    const rotated = identity.refreshAccessToken({ refreshToken: first.refreshToken }, device("device-reuse"));
    remember(rotated.refreshToken);
    const originalFamily = familyOf(first.refreshToken).family_id;
    const otherFamily = familyOf(other.refreshToken).family_id;
    expect(originalFamily).not.toBe(otherFamily);
    const replay = identity.refreshAccessToken({ refreshToken: first.refreshToken }, device("device-reuse"));
    expect(replay.status).toBe(401);
    expect(replay.refreshToken).toBeUndefined();
    expect(activeCount(first.userId, originalFamily)).toBe(0);
    const otherRefresh = identity.refreshAccessToken({ refreshToken: other.refreshToken }, device("device-other"));
    expect(otherRefresh.refreshToken).toBeTruthy();
    remember(otherRefresh.refreshToken);
    expect(activeCount(first.userId, otherFamily)).toBe(1);
  });

  it("closes only the logged out family", () => {
    const first = registerAndLogin("logout", "device-logout");
    const other = identity.loginUser({ email: first.email, password: first.password }, device("device-kept"));
    remember(other.refreshToken);
    const rotated = identity.refreshAccessToken({ refreshToken: first.refreshToken }, device("device-logout"));
    remember(rotated.refreshToken);
    const family = familyOf(rotated.refreshToken).family_id;
    const kept = familyOf(other.refreshToken).family_id;
    identity.logoutUser(first.userId, { refreshToken: rotated.refreshToken }, device("device-logout"));
    expect(activeCount(first.userId, family)).toBe(0);
    const keptRefresh = identity.refreshAccessToken({ refreshToken: other.refreshToken }, device("device-kept"));
    expect(keptRefresh.refreshToken).toBeTruthy();
    remember(keptRefresh.refreshToken);
    expect(activeCount(first.userId, kept)).toBe(1);
  });

  it("revokes every refresh session for the user on password reset", () => {
    const first = registerAndLogin("reset", "device-reset-a");
    const second = identity.loginUser({ email: first.email, password: first.password }, device("device-reset-b"));
    remember(second.refreshToken);
    const bystander = registerAndLogin("bystander", "device-bystander");
    const requested = identity.requestPasswordReset({ email: first.email }, device("device-reset-a"));
    remember(requested.resetTokenForDevelopment);
    const done = identity.completePasswordReset(
      { token: requested.resetTokenForDevelopment, password: `Next-${randomBytes(6).toString("hex")}-9` },
      device("device-reset-a")
    );
    expect(done.ok).toBe(true);
    expect(identity.refreshAccessToken({ refreshToken: first.refreshToken }, device("device-reset-a")).status).toBe(401);
    expect(identity.refreshAccessToken({ refreshToken: second.refreshToken }, device("device-reset-b")).status).toBe(401);
    const still = identity.refreshAccessToken({ refreshToken: bystander.refreshToken }, device("device-bystander"));
    expect(still.refreshToken).toBeTruthy();
    remember(still.refreshToken);
  });

  it("lets one connection win a concurrent refresh and leaves the other device intact", async () => {
    const first = registerAndLogin("race", "device-race");
    const other = identity.loginUser({ email: first.email, password: first.password }, device("device-steady"));
    remember(other.refreshToken);
    const hash = createHash("sha256").update(first.refreshToken).digest("hex");
    const family = familyOf(first.refreshToken).family_id;
    const steady = familyOf(other.refreshToken).family_id;
    const results = await Promise.all([
      runWorker("primitive", { hash }),
      runWorker("primitive", { hash }),
    ]);
    expect(results.filter((item) => item.ok).length).toBe(1);
    expect(results.filter((item) => item.reuse && item.revoked).length).toBe(1);
    expect(activeCount(first.userId, family)).toBe(0);
    expect(activeCount(first.userId, steady)).toBe(1);
    const kept = identity.refreshAccessToken({ refreshToken: other.refreshToken }, device("device-steady"));
    expect(kept.refreshToken).toBeTruthy();
    remember(kept.refreshToken);
    const steadyNow = familyOf(kept.refreshToken).family_id;
    expect(activeCount(first.userId, steadyNow)).toBe(1);
    const presented = await Promise.all([
      runWorker("refresh", { token: kept.refreshToken }),
      runWorker("refresh", { token: kept.refreshToken }),
    ]);
    expect(presented.filter((item) => item.ok).length).toBe(1);
    expect(presented.filter((item) => item.status === 401).length).toBe(1);
    expect(activeCount(first.userId, steadyNow)).toBe(0);
    expect(activeCount(first.userId, family)).toBe(0);
  });

  it("rolls back a failed rotation and leaves the current token valid", () => {
    const first = registerAndLogin("rollback", "device-rollback");
    const hash = createHash("sha256").update(first.refreshToken).digest("hex");
    const planted = randomBytes(32).toString("hex");
    db.prepare(
      `INSERT INTO identity_sessions(user_id, refresh_hash, family_id, user_agent, ip_hash, expires_at, revoked)
       VALUES(?,?,?,?,?,datetime('now', '+30 days'),0)`
    ).run(first.userId, planted, "planted-family", "", "", );
    expect(() => rotateIdentityRefresh({ hash, nextHash: planted, expiresIn: "+30 days" })).toThrow();
    const current = db.prepare("SELECT revoked FROM identity_sessions WHERE refresh_hash = ?").get(hash);
    expect(current.revoked).toBe(0);
    const rotated = identity.refreshAccessToken({ refreshToken: first.refreshToken }, device("device-rollback"));
    expect(rotated.refreshToken).toBeTruthy();
    remember(rotated.refreshToken);
  });

  it("rolls back an interrupted family update when the connection closes before commit", async () => {
    const first = registerAndLogin("interrupt", "device-interrupt");
    const current = familyOf(first.refreshToken);
    expect(activeCount(first.userId, current.family_id)).toBe(1);
    const outcome = await runWorker("interrupt", { familyId: current.family_id, userId: first.userId });
    expect(outcome.closed).toBe(true);
    expect(activeCount(first.userId, current.family_id)).toBe(1);
    const rotated = identity.refreshAccessToken({ refreshToken: first.refreshToken }, device("device-interrupt"));
    expect(rotated.refreshToken).toBeTruthy();
    remember(rotated.refreshToken);
  });

  it("refuses revocation when the reused token has an empty family id", () => {
    const first = registerAndLogin("empty-family", "device-empty");
    const other = identity.loginUser({ email: first.email, password: first.password }, device("device-empty-other"));
    remember(other.refreshToken);
    const rotated = identity.refreshAccessToken({ refreshToken: first.refreshToken }, device("device-empty"));
    remember(rotated.refreshToken);
    const oldHash = createHash("sha256").update(first.refreshToken).digest("hex");
    db.prepare("UPDATE identity_sessions SET family_id = '' WHERE refresh_hash = ?").run(oldHash);
    const result = rotateIdentityRefresh({
      hash: oldHash,
      nextHash: randomBytes(32).toString("hex"),
      expiresIn: "+30 days",
    });
    expect(result.ok).toBe(false);
    expect(result.revoked).toBe(false);
    expect(result.code).toBe("FAMILY_ID_MISSING");
    expect(familyOf(rotated.refreshToken).revoked).toBe(0);
    const kept = identity.refreshAccessToken({ refreshToken: other.refreshToken }, device("device-empty-other"));
    expect(kept.refreshToken).toBeTruthy();
    remember(kept.refreshToken);
  });

  it("refuses revocation when the family owner no longer exists", () => {
    const first = registerAndLogin("missing-owner", "device-missing");
    const rotated = identity.refreshAccessToken({ refreshToken: first.refreshToken }, device("device-missing"));
    remember(rotated.refreshToken);
    const successor = familyOf(rotated.refreshToken);
    db.pragma("foreign_keys = OFF");
    try {
      db.prepare("DELETE FROM users WHERE id = ?").run(first.userId);
      const result = rotateIdentityRefresh({
        hash: createHash("sha256").update(first.refreshToken).digest("hex"),
        nextHash: randomBytes(32).toString("hex"),
        expiresIn: "+30 days",
      });
      expect(result.ok).toBe(false);
      expect(result.revoked).toBe(false);
      expect(result.code).toBe("FAMILY_OWNER_MISSING");
    } finally {
      db.pragma("foreign_keys = ON");
    }
    const row = db.prepare("SELECT revoked FROM identity_sessions WHERE family_id = ? AND user_id = ? AND revoked = 0").get(
      successor.family_id,
      successor.user_id
    );
    expect(row.revoked).toBe(0);
  });

  it("does not report revocation success when the family update fails", () => {
    const first = registerAndLogin("write-fail", "device-write");
    const other = identity.loginUser({ email: first.email, password: first.password }, device("device-write-other"));
    remember(other.refreshToken);
    const rotated = identity.refreshAccessToken({ refreshToken: first.refreshToken }, device("device-write"));
    remember(rotated.refreshToken);
    const successor = familyOf(rotated.refreshToken);
    db.exec(`
      CREATE TRIGGER buzzard_refresh_write_fail
      BEFORE UPDATE ON identity_sessions
      WHEN NEW.revoked = 1 AND OLD.revoked = 0 AND OLD.family_id = '${successor.family_id}'
      BEGIN
        SELECT RAISE(ABORT, 'write_failed');
      END
    `);
    try {
      expect(() =>
        rotateIdentityRefresh({
          hash: createHash("sha256").update(first.refreshToken).digest("hex"),
          nextHash: randomBytes(32).toString("hex"),
          expiresIn: "+30 days",
        })
      ).toThrow();
      expect(familyOf(rotated.refreshToken).revoked).toBe(0);
    } finally {
      db.exec("DROP TRIGGER IF EXISTS buzzard_refresh_write_fail");
    }
    const replay = identity.refreshAccessToken({ refreshToken: first.refreshToken }, device("device-write"));
    expect(replay.status).toBe(401);
    expect(replay.refreshToken).toBeUndefined();
    expect(activeCount(first.userId, successor.family_id)).toBe(0);
    const kept = identity.refreshAccessToken({ refreshToken: other.refreshToken }, device("device-write-other"));
    expect(kept.refreshToken).toBeTruthy();
    remember(kept.refreshToken);
  });

  it("stores only hashes and keeps raw tokens out of stored rows and audit reports", () => {
    const local = registerAndLogin("leak", "device-leak");
    const rotated = identity.refreshAccessToken({ refreshToken: local.refreshToken }, device("device-leak"));
    remember(rotated.refreshToken);
    remember(rotated.accessToken);
    identity.logoutUser(local.userId, { refreshToken: rotated.refreshToken }, device("device-leak"));
    const dump = storedText();
    for (const token of rawTokens) {
      expect(token.length).toBeGreaterThan(40);
      expect(dump.includes(token)).toBe(false);
    }
    const rows = db.prepare("SELECT refresh_hash, family_id, revoked FROM identity_sessions").all();
    expect(rows.length).toBeGreaterThan(0);
    const blankFamilies = rows.filter((row) => row.family_id === "");
    expect(blankFamilies.length).toBe(1);
    for (const row of rows) {
      expect(row.refresh_hash).toMatch(/^[a-f0-9]{64}$/);
      expect(rawTokens.includes(row.refresh_hash)).toBe(false);
      if (row.family_id !== "") expect(row.family_id).toBeTruthy();
      expect(row.revoked === 0 || row.revoked === 1).toBe(true);
    }
    const overview = JSON.stringify(identity.getIdentitySecurityStatus());
    for (const token of rawTokens) expect(overview.includes(token)).toBe(false);
  });
});
