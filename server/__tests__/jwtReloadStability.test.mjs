import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { afterEach, describe, expect, it } from "vitest";
import { freshServerLib, tempDataDir } from "./support/freshServerLib.mjs";

const require = createRequire(import.meta.url);
const {
  describeSigningKeySource,
  planSafeReload,
  prepareLiveReload,
  requestLiveApiReload,
  signingKeyIdentity,
  clearLiveApiReloadState,
  getLiveApiReloadAudit,
} = require("../lib/security/liveApiReloadGate.js");

const TEST_SECRET = "unit-test-secret-0123456789abcdef0123456789abcdef";
const OTHER_SECRET = "unit-test-secret-fedcba9876543210fedcba9876543210";

let lib;

afterEach(() => {
  lib?.restore();
  lib = null;
  clearLiveApiReloadState();
});

function identity(value) {
  return createHash("sha256").update(value).digest("hex").slice(0, 16);
}

describe("JWT reload stability", () => {
  it("refuses a production start when no signing secret is configured", () => {
    const described = describeSigningKeySource({ jwtSecret: "UNSET", authSecret: "UNSET", production: true });
    expect(described).toMatchObject({
      source: "NONE",
      behavior: "REFUSE_START",
      stable: false,
      valueIncluded: false,
      reloadBlockedUntilStable: true,
    });
    lib = freshServerLib({
      NODE_ENV: "production",
      JWT_SECRET: undefined,
      AUTH_SECRET: undefined,
      RENDER: undefined,
      BUZZARD_ENV: undefined,
      BUZZARD_DATA_DIR: tempDataDir("jwt-missing"),
      BUZZARD_DB_PATH: "/tmp/buzzard-test-sqlite/jwt-reload.sqlite",
      ADMIN_EMAIL: undefined,
      ADMIN_PASSWORD: undefined,
    });
    const result = lib.load("environmentValidation.js").validateEnvironment();
    expect(result.ok).toBe(false);
    expect(result.errors.map((error) => error.code)).toContain("jwt_secret_missing");
    expect(JSON.stringify(result)).not.toContain(TEST_SECRET);
  });

  it("changes the random key when a process with no secret starts again", () => {
    lib = freshServerLib({
      JWT_SECRET: undefined,
      AUTH_SECRET: undefined,
      BUZZARD_DB_PATH: "/tmp/buzzard-test-sqlite/jwt-reload.sqlite",
    });
    const first = identity(lib.load("jwtSecret.js").secret);
    lib.restore();
    lib = freshServerLib({
      JWT_SECRET: undefined,
      AUTH_SECRET: undefined,
      BUZZARD_DB_PATH: "/tmp/buzzard-test-sqlite/jwt-reload.sqlite",
    });
    expect(identity(lib.load("jwtSecret.js").secret)).not.toBe(first);
    expect(describeSigningKeySource({ jwtSecret: "UNSET", authSecret: "UNSET", production: false }).behavior).toBe("RANDOM_PER_PROCESS");
  });

  it("treats one configured source as the same key for both servers", () => {
    const fingerprint = signingKeyIdentity(TEST_SECRET);
    expect(fingerprint).toBe(identity(TEST_SECRET));
    expect(fingerprint).not.toBe(TEST_SECRET);
    const shared = describeSigningKeySource({
      jwtSecret: "SET",
      authSecret: "UNSET",
      fingerprintA: fingerprint,
      fingerprintB: fingerprint,
    });
    expect(shared).toMatchObject({
      source: "JWT_SECRET",
      behavior: "STABLE_ENV",
      sharedAcrossServers: true,
      secretIdentityMatch: true,
      valueIncluded: false,
    });
    const authFallback = describeSigningKeySource({
      jwtSecret: "UNSET",
      authSecret: "SET",
      fingerprintA: fingerprint,
      fingerprintB: fingerprint,
    });
    expect(authFallback.source).toBe("AUTH_SECRET");
    expect(authFallback.sharedAcrossServers).toBe(true);
    const split = describeSigningKeySource({
      jwtSecret: "SET",
      fingerprintA: fingerprint,
      fingerprintB: signingKeyIdentity(OTHER_SECRET),
    });
    expect(split.sharedAcrossServers).toBe(false);
    expect(split.secretIdentityMatch).toBe(false);
  });

  it("keeps a test secret out of the reload plan and the audit", () => {
    const plan = planSafeReload({
      jwtSecret: TEST_SECRET,
      authSecret: OTHER_SECRET,
      humanApproved: false,
      health: { ok: false },
    });
    const encoded = JSON.stringify({ plan, audit: getLiveApiReloadAudit() });
    expect(encoded).not.toContain(TEST_SECRET);
    expect(encoded).not.toContain(OTHER_SECRET);
    expect(plan.jwtSecret).toBe("SET");
    expect(plan.authSecret).toBe("SET");
    expect(plan.reloadExecuted).toBe(false);
  });

  it("does not promote a reload when the signing key cannot be loaded", () => {
    const plan = planSafeReload({
      jwtSecret: "UNSET",
      authSecret: "UNSET",
      humanApproved: true,
      health: { ok: true },
      secretIdentityMatch: false,
    });
    expect(plan).toMatchObject({
      code: "RELOAD_BLOCKED_UNSTABLE_SECRET",
      reloadExecuted: false,
      oldProcessKept: true,
      newProcessPromoted: false,
      closeOldBeforeHealthy: false,
      portsTouched: false,
      signalsSent: false,
    });
    expect(plan.ports.map((row) => row.code)).toEqual([
      "RELOAD_BLOCKED_UNSTABLE_SECRET",
      "RELOAD_BLOCKED_UNSTABLE_SECRET",
    ]);
  });

  it("accepts a token in a second process only when the signing key is the same", () => {
    lib = freshServerLib({
      JWT_SECRET: TEST_SECRET,
      AUTH_SECRET: undefined,
      BUZZARD_DB_PATH: "/tmp/buzzard-test-sqlite/jwt-reload.sqlite",
      BUZZARD_DATA_DIR: tempDataDir("jwt-token"),
    });
    const token = lib.load("dbAuth.js").signUser({
      id: 7,
      email: "customer@unit.buzzard.test",
      role: "customer",
      name: "Synthetic",
    });
    lib.restore();
    lib = freshServerLib({
      JWT_SECRET: TEST_SECRET,
      AUTH_SECRET: undefined,
      BUZZARD_DB_PATH: "/tmp/buzzard-test-sqlite/jwt-reload.sqlite",
      BUZZARD_DATA_DIR: tempDataDir("jwt-token-2"),
    });
    expect(lib.load("dbAuth.js").verifyToken(token).email).toBe("customer@unit.buzzard.test");
    lib.restore();
    lib = freshServerLib({
      JWT_SECRET: OTHER_SECRET,
      AUTH_SECRET: undefined,
      BUZZARD_DB_PATH: "/tmp/buzzard-test-sqlite/jwt-reload.sqlite",
      BUZZARD_DATA_DIR: tempDataDir("jwt-token-3"),
    });
    expect(() => lib.load("dbAuth.js").verifyToken(token)).toThrow();
  });

  it("does not reload ports without a human approval", async () => {
    const plan = planSafeReload({ jwtSecret: "SET", authSecret: "UNSET", humanApproved: false, health: { ok: true } });
    expect(plan).toMatchObject({
      code: "HUMAN_APPROVAL_REQUIRED",
      reloadAllowed: false,
      reloadExecuted: false,
      oldProcessKept: true,
      portsTouched: false,
      signalsSent: false,
    });
    const prepared = prepareLiveReload({ jwtSecret: "SET", authSecret: "UNSET" });
    expect(prepared.reloadAllowed).toBe(false);
    expect(prepared.reloadExecuted).toBe(false);
    const requested = await requestLiveApiReload({ ports: [3001], actorId: "esat_bey", approved: true });
    expect(requested.restarted).toBe(false);
    expect(requested.reloaded).toBe(false);
    expect(requested.portsTouched).toBe(false);
    expect(requested.processSpawned).toBe(false);
    expect(requested.code).not.toBe("READY_FOR_HUMAN_SWITCH");
  });

  it("keeps the old process when the replacement health check fails", () => {
    const plan = planSafeReload({
      jwtSecret: "SET",
      authSecret: "UNSET",
      humanApproved: true,
      health: { ok: false },
      secretIdentityMatch: true,
    });
    expect(plan).toMatchObject({
      code: "HEALTH_CHECK_FAILED",
      reloadExecuted: false,
      oldProcessKept: true,
      newProcessPromoted: false,
      closeOldBeforeHealthy: false,
      portsTouched: false,
      signalsSent: false,
    });
    expect(plan.ports.every((row) => row.rollback === true && row.listensUntilReplacementHealthy === true)).toBe(true);
    const ready = planSafeReload({
      jwtSecret: "SET",
      authSecret: "UNSET",
      humanApproved: true,
      health: { ok: true },
      secretIdentityMatch: true,
    });
    expect(ready.code).toBe("READY_FOR_HUMAN_SWITCH");
    expect(ready.reloadExecuted).toBe(false);
    expect(ready.newProcessPromoted).toBe(false);
    expect(ready.oldProcessKept).toBe(true);
  });

  it("rejects a secret file that is not private to the service account", () => {
    const rejected = describeSigningKeySource({
      jwtSecret: "UNSET",
      authSecret: "UNSET",
      production: true,
      file: { approved: true, mode: "0644", worldReadable: true, inRepository: true },
    });
    expect(rejected).toMatchObject({ source: "FILE_REJECTED", behavior: "REFUSE_START", stable: false });
    const accepted = describeSigningKeySource({
      jwtSecret: "UNSET",
      authSecret: "UNSET",
      file: {
        approved: true,
        mode: "0600",
        ownerMatchesServiceUser: true,
        samePathForBothServers: true,
        worldReadable: false,
        inRepository: false,
      },
      fingerprintA: "same",
      fingerprintB: "same",
    });
    expect(accepted).toMatchObject({
      source: "APPROVED_FILE",
      behavior: "STABLE_FILE",
      sharedAcrossServers: true,
    });
    expect(accepted.fileRequirements).toMatchObject({ createNow: false, mode: "0600", logContents: false });
  });
});
