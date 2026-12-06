import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const { acceptReplacementPort, planControlledCutover } = require("../lib/security/controlledCutoverPlan.js");

const WEB = { port: 3000, pid: 1564191, startedCommit: "d2f8676e9b1c554843efd00c0aa77008808782e2" };
const API = { port: 3001, pid: 1949008, startedCommit: "5f8812c7216bb2dce1c6d18cc50214b460d69ce3" };

function ready(extra = {}) {
  return {
    humanApproved: true,
    salesStatus: "LOCKED",
    egressCode: "EXTERNAL_AI_EGRESS_DENIED",
    listeners: [WEB, API],
    expectedListeners: [WEB, API],
    replacement: { port: 3011, bindHost: "127.0.0.1" },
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
    secretTransfer: { method: "FILE_0600_OUTSIDE_REPO", inArgv: false, inRepository: false, inShellHistory: false },
    database: {
      category: "tmp",
      sameDeviceInode: true,
      productionPath: false,
      startupInitialize: false,
      openMode: "readonly",
    },
    tokenCheck: { synthetic: true, realCustomer: false, keyIdentityMatch: true, liveTokenVerified: false },
    oldProcessClosed: false,
    failureAction: { signalOld: false, closeOld: false },
    ...extra,
  };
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
  });

  it("requires an in-process code identity", () => {
    expect(planControlledCutover(ready({
      evidence: { fileHash: "b".repeat(16), valueIncluded: false },
    })).code).toBe("FILE_HASH_NOT_MEMORY_PROOF");
    expect(planControlledCutover(ready({
      evidence: { memoryProof: true, codeIdentity: "a".repeat(16), fileHash: "a".repeat(16), valueIncluded: false },
    })).code).toBe("FILE_HASH_NOT_MEMORY_PROOF");
  });

  it("refuses a production database, a writable probe, and a live-token claim", () => {
    expect(planControlledCutover(ready({ database: { category: "production", productionPath: true, sameDeviceInode: true, startupInitialize: false, openMode: "readonly" } })).code).toBe("PRODUCTION_DB_REFUSED");
    expect(planControlledCutover(ready({
      database: { category: "tmp", sameDeviceInode: true, productionPath: false, startupInitialize: true, openMode: "readonly" },
    })).code).toBe("LIVE_DB_MIGRATION_REFUSED");
    expect(planControlledCutover(ready({
      tokenCheck: { synthetic: true, realCustomer: false, keyIdentityMatch: true, liveTokenVerified: true },
    })).code).toBe("LIVE_TOKEN_CLAIM_REJECTED");
  });

  it("stops when the recorded pid changed or the old listener is already closed", () => {
    const moved = planControlledCutover(ready({
      listeners: [WEB, { ...API, pid: 1 }],
    }));
    expect(moved.code).toBe("WRONG_PID");
    expect(moved.oldListenerKept).toBe(true);
    expect(moved.signalsSent).toBe(false);
    const closed = planControlledCutover(ready({ oldProcessClosed: true }));
    expect(closed.code).toBe("CLOSE_BEFORE_HEALTHY");
    expect(closed.oldListenerKept).toBe(true);
  });

  it("records a complete plan without executing it", () => {
    const plan = planControlledCutover(ready());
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
    expect(plan.liveTokenEffect).toMatch(/fail/);
  });
});
