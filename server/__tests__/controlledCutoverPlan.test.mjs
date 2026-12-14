import { chmodSync, lstatSync, linkSync, mkdirSync, readdirSync, readlinkSync, statSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const {
  acceptReplacementPort,
  fileContainsSecretMarker,
  inspectSecretFile,
  planControlledCutover,
  readTrustedHead,
  TRUSTED_REPO_ROOT,
} = require("../lib/security/controlledCutoverPlan.js");

const WEB = { port: 3000, pid: 1564191, startedCommit: "d2f8676e9b1c554843efd00c0aa77008808782e2" };
const API = { port: 3001, pid: 1949008, startedCommit: "5f8812c7216bb2dce1c6d18cc50214b460d69ce3" };
const WATCHER = 1564170;
const root = path.join(tmpdir(), "buzzard-cutover-plan");
const outside = path.join(root, "outside");
const secretFilePath = path.join(outside, "empty-key-file");
const looseFilePath = path.join(outside, "loose-key-file");
const modeDir = path.join(outside, "modes");
const linkPath = path.join(outside, "outside-link");
const danglingPath = path.join(outside, "dangling-link");
const hardLinkPath = path.join(outside, "hard-link");
const markerPath = path.join(outside, "marker-file");
const insidePath = path.join(TRUSTED_REPO_ROOT, ".cutover-empty-perm-check");
const marker = "cutover-review-marker-not-a-secret";

mkdirSync(modeDir, { recursive: true, mode: 0o700 });
writeFileSync(secretFilePath, Buffer.alloc(0), { mode: 0o600 });
writeFileSync(looseFilePath, Buffer.alloc(0), { mode: 0o644 });
writeFileSync(markerPath, Buffer.from(marker), { mode: 0o600 });
chmodSync(secretFilePath, 0o600);
chmodSync(markerPath, 0o600);
for (const name of [linkPath, danglingPath, hardLinkPath, insidePath]) {
  try { unlinkSync(name); } catch { /* a fresh link is created below */ }
}
symlinkSync(secretFilePath, linkPath);
symlinkSync(path.join(outside, "missing-target"), danglingPath);
writeFileSync(insidePath, Buffer.alloc(0), { mode: 0o600 });
chmodSync(insidePath, 0o600);

function modeFile(mode) {
  const file = path.join(modeDir, mode.toString(8));
  try { chmodSync(file, 0o600); unlinkSync(file); } catch { /* the mode file is created below */ }
  writeFileSync(file, Buffer.alloc(0), { mode: 0o600 });
  chmodSync(file, mode);
  return file;
}

afterAll(() => {
  for (const file of [linkPath, danglingPath, hardLinkPath, insidePath, markerPath]) {
    try { unlinkSync(file); } catch { /* already removed */ }
  }
});

function expectClosed(result, code) {
  expect(result.executed).toBe(false);
  expect(result.ok).toBe(false);
  expect(result.processStarted).toBe(false);
  expect(result.blockers).toContain(code);
  if (!result.blockers.includes("WRONG_PID")) expect(result.code).toBe(code);
}

function ready(extra = {}) {
  return {
    humanApproved: true,
    salesStatus: "LOCKED",
    egressCode: "EXTERNAL_AI_EGRESS_DENIED",
    listeners: [WEB, API],
    expectedListeners: [WEB, API],
    replacement: { port: 3011, bindHost: "127.0.0.1", ppid: 424242 },
    secretFilePath,
    repoRoot: "/tmp/forged-repo-root",
    secretFileUid: 0,
    watcherParent: { pid: WATCHER, jwtSecret: "UNSET", authSecret: "UNSET" },
    evidence: {
      memoryProof: true,
      codeIdentity: "a".repeat(16),
      fileHash: "b".repeat(16),
      keyIdentity: "c".repeat(16),
      valueIncluded: false,
    },
    liveSigningSource: "EPHEMERAL_PROCESS",
    ephemeralBreakAcknowledged: true,
    replacementSecretPresence: "SET",
    jwtSecret: "SET",
    authSecret: "UNSET",
    secretTransfer: { method: "FILE_0600_OUTSIDE_REPO", inArgv: false, inRepository: false, inShellHistory: false, inLogs: false },
    database: {
      category: "tmp",
      sameDeviceInode: true,
      productionPath: false,
      startupInitialize: false,
      openMode: "readonly",
    },
    tokenCheck: { synthetic: true, realCustomer: false, keyIdentityMatch: false, liveTokenVerified: false },
    oldProcessClosed: false,
    failureAction: { signalOld: false, closeOld: false },
    ...extra,
  };
}

function kept(plan) {
  expect(plan.executed).toBe(false);
  expect(plan.oldListenerKept).toBe(true);
  expect(plan.processStarted).toBe(false);
  expect(plan.signalsSent).toBe(false);
  expect(plan.secretDisplayed).toBe(false);
}

describe("controlled cutover plan", () => {
  it("accepts a loopback port outside 3000 and 3001", () => {
    expect(acceptReplacementPort(3011, "127.0.0.1")).toMatchObject({ ok: true, port: 3011 });
    expect(acceptReplacementPort(3000, "127.0.0.1").ok).toBe(false);
    expect(acceptReplacementPort(3001, "127.0.0.1").ok).toBe(false);
    expect(acceptReplacementPort(0, "127.0.0.1").ok).toBe(false);
    expect(acceptReplacementPort(3011, "0.0.0.0").code).toBe("LOOPBACK_BIND_REQUIRED");
  });

  it("keeps the old listener and does nothing while approval is missing", () => {
    const plan = planControlledCutover(ready({ humanApproved: false }));
    expect(plan).toMatchObject({
      ok: false,
      code: "HUMAN_APPROVAL_REQUIRED",
      executed: false,
      processStarted: false,
      signalsSent: false,
      portsTouched: false,
      secretWritten: false,
      approvedReload: false,
      oldListenerKept: true,
      tasksVerifiedComplete: false,
    });
  });

  it("rejects a raw secret and leaves it out of the result", () => {
    const secret = "unit-cutover-secret-should-not-appear-0123456789abcdef";
    const plan = planControlledCutover(ready({ jwtSecret: secret }));
    expect(plan.code).toBe("SECRET_LEAK_BLOCKED");
    expect(JSON.stringify(plan)).not.toContain(secret);
    const evidence = planControlledCutover(ready({ evidence: { secret, memoryProof: true, codeIdentity: "a".repeat(16) } }));
    expect(evidence.code).toBe("SECRET_LEAK_BLOCKED");
    expect(JSON.stringify(evidence)).not.toContain(secret);
    const parent = planControlledCutover(ready({
      watcherParent: { pid: WATCHER, jwtSecret: secret, authSecret: "UNSET" },
    }));
    expect(parent.code).toBe("SECRET_LEAK_BLOCKED");
    expect(JSON.stringify(parent)).not.toContain(secret);
    kept(parent);
  });

  it("requires an in-process code identity", () => {
    expectClosed(planControlledCutover(ready({
      evidence: { fileHash: "b".repeat(16), valueIncluded: false },
    })), "FILE_HASH_NOT_MEMORY_PROOF");
    expectClosed(planControlledCutover(ready({
      evidence: { memoryProof: true, codeIdentity: "a".repeat(16), fileHash: "a".repeat(16), valueIncluded: false },
    })), "FILE_HASH_NOT_MEMORY_PROOF");
  });

  it("refuses a production database, a writable probe, and a live-token claim", () => {
    expectClosed(planControlledCutover(ready({ database: { category: "production", productionPath: true, sameDeviceInode: true, startupInitialize: false, openMode: "readonly" } })), "PRODUCTION_DB_REFUSED");
    expectClosed(planControlledCutover(ready({
      database: { category: "tmp", sameDeviceInode: true, productionPath: false, startupInitialize: true, openMode: "readonly" },
    })), "LIVE_DB_MIGRATION_REFUSED");
    expectClosed(planControlledCutover(ready({
      tokenCheck: { synthetic: true, realCustomer: false, keyIdentityMatch: true, liveTokenVerified: true },
    })), "LIVE_TOKEN_CLAIM_REJECTED");
  });

  it("stops when the recorded pid changed or the old listener is already closed", () => {
    const moved = planControlledCutover(ready({
      listeners: [WEB, { ...API, pid: 1 }],
    }));
    expect(moved.code).toBe("WRONG_PID");
    kept(moved);
    const closed = planControlledCutover(ready({ oldProcessClosed: true }));
    expectClosed(closed, "CLOSE_BEFORE_HEALTHY");
    expect(closed.oldListenerKept).toBe(true);
  });

  it("rejects a listener list that agrees with itself but not with the live sockets", () => {
    const fake = { port: 3001, pid: 424242, startedCommit: API.startedCommit };
    const plan = planControlledCutover(ready({
      listeners: [WEB, fake],
      expectedListeners: [WEB, fake],
    }));
    expect(plan.code).toBe("WRONG_PID");
    kept(plan);
  });

  it("does not treat a caller sales lock as enough when the live gate is open", () => {
    const names = [
      "BUZZARD_SALES_ENABLED",
      "BUZZARD_PRODUCT_SOT_ACTIVE",
      "BUZZARD_PAYMENT_LIVE",
      "BUZZARD_SUPPLIER_LIVE",
      "BUZZARD_FULFILLMENT_LIVE",
      "BUZZARD_TRACKING_LIVE",
      "BUZZARD_RETURN_LIVE",
      "BUZZARD_REFUND_LIVE",
      "BUZZARD_CRITICAL_E2E_PASS",
      "BUZZARD_SECURITY_GATE_PASS",
      "PUSAT_RUNTIME_HEALTHY",
    ];
    const previous = new Map(names.map((name) => [name, process.env[name]]));
    try {
      for (const name of names) process.env[name] = "1";
      const plan = planControlledCutover(ready());
      expect(plan.code).toBe("SALES_LOCK_REQUIRED");
      kept(plan);
    } finally {
      for (const [name, value] of previous) {
        if (value === undefined) delete process.env[name];
        else process.env[name] = value;
      }
    }
  });

  it("records a complete plan without executing it", () => {
    const plan = planControlledCutover(ready());
    expect(plan.executed).toBe(false);
    expect(plan.processStarted).toBe(false);
    if (plan.blockers.includes("WRONG_PID")) {
      expect(plan.ok).toBe(false);
      expect(plan.code).toBe("WRONG_PID");
      expect(plan.approvedReload).toBe(false);
      return;
    }
    expect(plan.code).toBe("PLAN_READY_NOT_EXECUTED");
    expect(plan.ok).toBe(true);
    expect(plan.executed).toBe(false);
    expect(plan.processStarted).toBe(false);
    expect(plan.approvedReload).toBe(false);
    expect(plan.tasksVerifiedComplete).toBe(false);
    expect(plan.oldListenerKept).toBe(true);
    expect(plan.procedure).toContain("collect_memory_code_identity");
    expect(plan.procedure).toContain("keep_old_listener");
    expect(plan.secretTransfer).toMatchObject({ method: "FILE_0600_OUTSIDE_REPO", argv: false, repository: false, chat: false });
    expect(plan.evidenceCollection.livePidProbe).toBe(false);
    expect(plan.evidenceCollection.listenerSocketCheck).toBe(true);
    expect(plan.liveTokenEffect).toMatch(/fail/);
    expect(plan.secretFileAccepted).toBe(true);
    expect(plan.signalsSent).toBe(false);
    expect(plan.watcherParent).toEqual({ jwtSecret: "UNSET", authSecret: "UNSET" });
    expect(JSON.stringify(plan)).not.toContain(secretFilePath);
    expect(JSON.stringify(plan)).not.toContain(marker);
  });
});

describe("secret file transfer", () => {
  it("accepts only a 0600 file owned by this user outside the repository", () => {
    expect(lstatSync(secretFilePath).isSymbolicLink()).toBe(false);
    expect(inspectSecretFile(secretFilePath)).toEqual({ ok: true, code: "SECRET_FILE_ACCEPTED" });
    expect(inspectSecretFile(secretFilePath, { repoRoot: "/tmp/forged-repo-root", uid: 0 })).toEqual({ ok: true, code: "SECRET_FILE_ACCEPTED" });
    expect(inspectSecretFile(looseFilePath).code).toBe("SECRET_TRANSFER_UNSAFE");
    for (const mode of [0o644, 0o400, 0o700, 0o604, 0o4600]) {
      expect(inspectSecretFile(modeFile(mode)).code).toBe("SECRET_TRANSFER_UNSAFE");
    }
    expect(JSON.stringify(inspectSecretFile(markerPath))).not.toContain(marker);
    expect(Object.keys(inspectSecretFile(secretFilePath)).sort()).toEqual(["code", "ok"]);
  });

  it("rejects a real symlink, a dangling symlink, a hard link, and a file inside the repository", () => {
    expect(lstatSync(linkPath).isSymbolicLink()).toBe(true);
    expect(lstatSync(danglingPath).isSymbolicLink()).toBe(true);
    expect(inspectSecretFile(linkPath).code).toBe("SECRET_TRANSFER_UNSAFE");
    expect(inspectSecretFile(danglingPath).code).toBe("SECRET_TRANSFER_UNSAFE");
    linkSync(secretFilePath, hardLinkPath);
    expect(lstatSync(hardLinkPath).nlink).toBeGreaterThan(1);
    expect(inspectSecretFile(hardLinkPath).code).toBe("SECRET_TRANSFER_UNSAFE");
    expect(inspectSecretFile(secretFilePath).code).toBe("SECRET_TRANSFER_UNSAFE");
    unlinkSync(hardLinkPath);
    expect(lstatSync(insidePath).isSymbolicLink()).toBe(false);
    expect((lstatSync(insidePath).mode & 0o777)).toBe(0o600);
    expect(inspectSecretFile(insidePath, { repoRoot: "/tmp/forged-repo-root" }).code).toBe("SECRET_TRANSFER_UNSAFE");
  });

  it("treats each missing leak observation as unsafe", () => {
    const base = { method: "FILE_0600_OUTSIDE_REPO", inArgv: false, inRepository: false, inShellHistory: false, inLogs: false };
    for (const flag of ["inArgv", "inRepository", "inShellHistory", "inLogs"]) {
      const secretTransfer = { ...base };
      delete secretTransfer[flag];
      const plan = planControlledCutover(ready({ secretTransfer }));
      expectClosed(plan, "SECRET_TRANSFER_UNSAFE");
      kept(plan);
    }
  });
});

describe("watcher rollback guard", () => {
  it("blocks each parent secret and a replacement started by that parent", () => {
    const jwt = planControlledCutover(ready({
      watcherParent: { pid: WATCHER, jwtSecret: "SET", authSecret: "UNSET" },
    }));
    expectClosed(jwt, "OLD_KEY_MIX");
    kept(jwt);
    const auth = planControlledCutover(ready({
      watcherParent: { pid: WATCHER, jwtSecret: "UNSET", authSecret: "SET" },
    }));
    expectClosed(auth, "OLD_KEY_MIX");
    kept(auth);
    const child = planControlledCutover(ready({
      replacement: { port: 3011, bindHost: "127.0.0.1", ppid: WATCHER },
    }));
    expectClosed(child, "OLD_KEY_MIX");
    kept(child);
  });

  it("rejects a missing source and a source that is not the live process", () => {
    expectClosed(planControlledCutover(ready({ liveSigningSource: undefined })), "WATCHER_PRESENCE_REQUIRED");
    expectClosed(planControlledCutover(ready({ liveSigningSource: "FILE" })), "WATCHER_PRESENCE_REQUIRED");
    expectClosed(planControlledCutover(ready({ liveSigningSource: "" })), "WATCHER_PRESENCE_REQUIRED");
    const stableClaim = planControlledCutover(ready({ liveSigningSource: "JWT_SECRET" }));
    expectClosed(stableClaim, "WATCHER_PRESENCE_REQUIRED");
    kept(stableClaim);
  });

  it("rejects null, blank, NaN, zero, and non-integer pids", () => {
    for (const pid of [null, "", Number.NaN, 0, -1, 1.5, "1564170", true]) {
      const plan = planControlledCutover(ready({
        watcherParent: { pid, jwtSecret: "UNSET", authSecret: "UNSET" },
      }));
      expectClosed(plan, "WATCHER_PRESENCE_REQUIRED");
      kept(plan);
    }
    for (const ppid of [null, "", Number.NaN, 0, -1, 1.5]) {
      const plan = planControlledCutover(ready({
        replacement: { port: 3011, bindHost: "127.0.0.1", ppid },
      }));
      expectClosed(plan, "OLD_KEY_MIX");
      kept(plan);
    }
    const otherParent = planControlledCutover(ready({
      watcherParent: { pid: 424242, jwtSecret: "UNSET", authSecret: "UNSET" },
    }));
    expectClosed(otherParent, "WATCHER_PRESENCE_REQUIRED");
    kept(otherParent);
  });

  it("requires both close flags to be false before the old listener can stay in the plan", () => {
    const omitted = planControlledCutover(ready({ failureAction: {} }));
    expectClosed(omitted, "OLD_LISTENER_MUST_STAY");
    kept(omitted);
    expectClosed(planControlledCutover(ready({
      watcherParent: { pid: WATCHER, authSecret: "UNSET" },
    })), "WATCHER_PRESENCE_REQUIRED");
  });
});

function liveDatabaseIdentity() {
  let names;
  try { names = readdirSync(`/proc/${API.pid}/fd`); } catch { return null; }
  for (const name of names) {
    let link = "";
    try { link = readlinkSync(`/proc/${API.pid}/fd/${name}`); } catch { continue; }
    if (!link.endsWith(".db")) continue;
    const stated = statSync(`/proc/${API.pid}/fd/${name}`);
    return { dev: stated.dev, ino: stated.ino };
  }
  return null;
}

describe("trusted observations for the four open checks", () => {
  it("matches the live database device and inode and rejects a caller inode", () => {
    const live = liveDatabaseIdentity();
    const plan = planControlledCutover(ready());
    if (!live) {
      expect(plan.executed).toBe(false);
      expect(plan.code).toBe("WRONG_PID");
      const claimed = plan.databaseIdentity.verified
        ? { dev: plan.databaseIdentity.dev, ino: plan.databaseIdentity.ino + 1 }
        : { dev: 1, ino: 1 };
      const absent = planControlledCutover(ready({
        database: {
          category: "tmp",
          sameDeviceInode: true,
          productionPath: false,
          startupInitialize: false,
          openMode: "readonly",
          identity: claimed,
        },
      }));
      expect(absent.blockers).toContain("DATABASE_IDENTITY_UNVERIFIED");
      expect(absent.blockers).toContain("WRONG_PID");
      expect(absent.executed).toBe(false);
      expect(absent.code).not.toBe("PLAN_READY_NOT_EXECUTED");
      return;
    }
    expect(live).toBeTruthy();
    expect(plan.databaseIdentity).toEqual({ verified: true, dev: live.dev, ino: live.ino });
    const forged = planControlledCutover(ready({
      database: {
        category: "tmp",
        sameDeviceInode: true,
        productionPath: false,
        startupInitialize: false,
        openMode: "readonly",
        identity: { dev: live.dev, ino: live.ino + 1 },
      },
    }));
    expect(forged.code).toBe("DATABASE_IDENTITY_UNVERIFIED");
    kept(forged);
    const productionPath = planControlledCutover(ready({
      database: {
        category: "tmp",
        sameDeviceInode: true,
        productionPath: false,
        startupInitialize: false,
        openMode: "readonly",
        path: "/var/data/buzzard.db",
      },
    }));
    expect(productionPath.code).toBe("PRODUCTION_DB_REFUSED");
    kept(productionPath);
  });

  it("keeps the git HEAD apart from the running process evidence", () => {
    const head = readTrustedHead();
    const fake = "f".repeat(40);
    const plan = planControlledCutover(ready({
      listeners: [{ ...WEB, startedCommit: fake }, { ...API, startedCommit: fake }],
      expectedListeners: [{ ...WEB, startedCommit: fake }, { ...API, startedCommit: fake }],
    }));
    if (plan.blockers.includes("WRONG_PID")) {
      expect(plan.ok).toBe(false);
      expect(plan.executed).toBe(false);
      expect(plan.expectedCommit).toBe(head);
      expect(plan.processEvidence.commit).toBe(null);
      expect(JSON.stringify(plan.processEvidence)).not.toContain(fake);
      const wrong = planControlledCutover(ready({ expectedCommit: fake }));
      expect(wrong.blockers).toContain("START_COMMIT_CHANGED");
      expect(wrong.executed).toBe(false);
      return;
    }
    expect(plan.code).toBe("PLAN_READY_NOT_EXECUTED");
    expect(plan.expectedCommit).toBe(head);
    expect(plan.processEvidence.commit).toBe(null);
    expect(plan.processEvidence.api).toMatchObject({ pid: API.pid });
    expect(plan.processEvidence.api.startTicks).toBeGreaterThan(0);
    expect(plan.processEvidence.web).toMatchObject({ pid: WEB.pid });
    expect(JSON.stringify(plan.processEvidence)).not.toContain(fake);
    expect(JSON.stringify(plan.expectedCommit)).not.toContain(fake);
    const wrong = planControlledCutover(ready({ expectedCommit: fake }));
    expect(wrong.code).toBe("START_COMMIT_CHANGED");
    kept(wrong);
  });

  it("rejects an unproven key match and keeps a live-token claim rejected", () => {
    const readyPlan = planControlledCutover(ready());
    expect(readyPlan.sessionContinuity).toBe("NOT_ACCEPTED");
    const claimedMatch = planControlledCutover(ready({
      tokenCheck: { synthetic: true, realCustomer: false, keyIdentityMatch: true, liveTokenVerified: false },
    }));
    expectClosed(claimedMatch, "KEY_IDENTITY_MISMATCH");
    expect(claimedMatch.sessionContinuity).toBe("NOT_ACCEPTED");
    kept(claimedMatch);
    const continued = planControlledCutover(ready({
      tokenCheck: { synthetic: true, realCustomer: false, keyIdentityMatch: false, liveTokenVerified: false, sessionContinues: true },
    }));
    expectClosed(continued, "LIVE_TOKEN_CLAIM_REJECTED");
    kept(continued);
  });

  it("detects a secret marker in a file and does not treat a missing leak flag as safe", () => {
    const marked = path.join(outside, "marker-name-only");
    const clean = path.join(outside, "clean-note");
    writeFileSync(marked, Buffer.from("JWT_SECRET"), { mode: 0o600 });
    writeFileSync(clean, Buffer.from("no-marker"), { mode: 0o600 });
    try {
      expect(fileContainsSecretMarker(marked)).toBe(true);
      expect(fileContainsSecretMarker(clean)).toBe(false);
      expect(JSON.stringify(fileContainsSecretMarker(marked))).not.toContain("JWT_SECRET");
      const plan = planControlledCutover(ready());
      expect(plan.secretTransfer).toMatchObject({ argv: false, repository: false, shellHistory: false, logs: false });
    } finally {
      unlinkSync(marked);
      unlinkSync(clean);
    }
  });
});
