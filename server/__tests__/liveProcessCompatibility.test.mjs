import { createRequire } from "node:module";
import { afterEach, describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const { planSafeReload, clearLiveApiReloadState } = require("../lib/security/liveApiReloadGate.js");

const WEB = {
  port: 3000,
  pid: 1564191,
  ppid: 1564156,
  startedCommit: "d2f8676e9b1c554843efd00c0aa77008808782e2",
  startedAt: "2026-12-05T21:48:18Z",
  command: "next-server",
};
const API = {
  port: 3001,
  pid: 1935133,
  ppid: 1564170,
  startedCommit: "1058f34dce08f08daa737326a41518da3dc4211f",
  startedAt: "2026-12-06T12:17:15Z",
  command: "node server.js",
};

function bound(extra = {}) {
  return {
    jwtSecret: "SET",
    authSecret: "UNSET",
    humanApproved: true,
    health: { ok: true },
    secretIdentityMatch: true,
    processes: [WEB, API],
    expectedProcesses: [WEB, API],
    gracefulShutdownComplete: false,
    ...extra,
  };
}

afterEach(() => {
  clearLiveApiReloadState();
});

describe("live process compatibility", () => {
  it("rejects a plan whose pid does not match the listener", () => {
    const plan = planSafeReload(bound({
      processes: [WEB, { ...API, pid: 1 }],
    }));
    expect(plan).toMatchObject({
      code: "WRONG_PID",
      reloadExecuted: false,
      approvedReload: false,
      oldProcessKept: true,
      portsTouched: false,
      signalsSent: false,
      portHandoverExecuted: false,
    });
    expect(plan.processes.map((row) => row.pid)).toEqual([WEB.pid, 1]);
  });

  it("rejects a plan when the recorded start commit changed", () => {
    const plan = planSafeReload(bound({
      expectedProcesses: [WEB, { ...API, startedCommit: "068ed36a61be40b07e531a5e55584c4170794022" }],
    }));
    expect(plan.code).toBe("START_COMMIT_CHANGED");
    expect(plan.reloadExecuted).toBe(false);
    expect(plan.oldProcessKept).toBe(true);
    expect(plan.processes.find((row) => row.port === 3001).startedCommit).toBe(API.startedCommit);
  });

  it("refuses a port move when the two signing identities differ", () => {
    const plan = planSafeReload(bound({ secretIdentityMatch: false }));
    expect(plan).toMatchObject({
      code: "SECRET_IDENTITY_MISMATCH",
      rollback: true,
      portHandoverExecuted: false,
      oldProcessKept: true,
      approvedReload: false,
    });
  });

  it("refuses a reload without human approval", () => {
    const plan = planSafeReload(bound({ humanApproved: false }));
    expect(plan).toMatchObject({
      code: "HUMAN_APPROVAL_REQUIRED",
      approvedReload: false,
      reloadExecuted: false,
      oldProcessKept: true,
    });
  });

  it("keeps the listening process when the health check fails", () => {
    const plan = planSafeReload(bound({ health: { ok: false } }));
    expect(plan).toMatchObject({
      code: "HEALTH_CHECK_FAILED",
      rollback: true,
      oldProcessKept: true,
      newProcessPromoted: false,
      closeOldBeforeHealthy: false,
      portHandoverExecuted: false,
    });
  });

  it("does not count a watch restart as an approved reload", () => {
    const plan = planSafeReload(bound({
      watchRestart: true,
      restartCause: "watch",
      gracefulShutdownComplete: true,
    }));
    expect(plan).toMatchObject({
      code: "WATCH_RESTART",
      approvedReload: false,
      reloadExecuted: false,
      restarted: false,
      portsTouched: false,
      signalsSent: false,
    });
  });

  it("keeps the old listener until a different port proves health, memory, and the same key", () => {
    const waiting = planSafeReload(bound());
    expect(waiting).toMatchObject({
      code: "REPLACEMENT_PORT_REQUIRED",
      portHandoverSupported: false,
      portHandoverExecuted: false,
      oldProcessKept: true,
      closeOldBeforeHealthy: false,
      rollback: true,
      approvedReload: false,
    });
    const samePort = planSafeReload(bound({
      replacement: { port: 3001, pid: 9, health: { ok: true }, memoryProof: true, codeIdentity: "a".repeat(16), sessionContinuity: "SAME_KEY", startedCommit: "abc" },
    }));
    expect(samePort.code).toBe("REPLACEMENT_PORT_REQUIRED");
    const closedFirst = planSafeReload(bound({ oldProcessClosed: true }));
    expect(closedFirst).toMatchObject({ code: "CLOSE_BEFORE_HEALTHY", oldProcessKept: true, approvedReload: false });
    const fileOnly = planSafeReload(bound({
      replacement: { port: 3011, pid: 9, health: { ok: true }, fileHash: "b".repeat(16), sessionContinuity: "SAME_KEY", startedCommit: "abc" },
    }));
    expect(fileOnly.code).toBe("FILE_HASH_NOT_MEMORY_PROOF");
    const unhealthy = planSafeReload(bound({
      replacement: { port: 3011, pid: 9, health: { ok: false }, memoryProof: true, codeIdentity: "a".repeat(16), sessionContinuity: "SAME_KEY", startedCommit: "abc" },
    }));
    expect(unhealthy).toMatchObject({ code: "REPLACEMENT_HEALTH_FAILED", rollback: true, oldProcessKept: true, newProcessPromoted: false });
    const ready = planSafeReload(bound({
      replacement: {
        port: 3011,
        pid: 9,
        startedCommit: "5f8812c7216bb2dce1c6d18cc50214b460d69ce3",
        health: { ok: true },
        memoryProof: true,
        codeIdentity: "a".repeat(16),
        fileHash: "b".repeat(16),
        keyIdentity: "c".repeat(16),
        sessionContinuity: "SAME_KEY",
      },
    }));
    expect(ready.code).toBe("PLAN_BOUND");
    expect(ready.portHandoverExecuted).toBe(false);
    expect(ready.reloadExecuted).toBe(false);
    expect(ready.approvedReload).toBe(false);
    expect(ready.oldProcessKept).toBe(true);
    expect(ready.closeOldBeforeHealthy).toBe(false);
    expect(ready.sessionContinuity).toBe("SAME_KEY");
    expect(ready.replacement).toMatchObject({ port: 3011, memoryProof: true, codeIdentity: "a".repeat(16), keyIdentity: "c".repeat(16) });
    expect(ready.processes.map((row) => [row.port, row.pid, row.startedCommit])).toEqual([
      [3000, WEB.pid, WEB.startedCommit],
      [3001, API.pid, API.startedCommit],
    ]);
  });
});
