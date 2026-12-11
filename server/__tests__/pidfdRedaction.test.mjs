import { spawn, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { createQueue } = require("../lib/workforce/queue");
const { createRunner } = require("../lib/workforce/runtime/runner");
const { appendSecure, verifyAudit } = require("../lib/workforce/runtime/auditLog");
const { readProcIdentity, signalOwnedProcess, whenReaped } = require("../lib/workforce/runtime/runnerSlot");
const { appendError } = require("../lib/workforce/runtime/watchdog");
const { redactValue } = require("../lib/workforce/runtime/redact");
const { issueStopGrant, signalGrantedStop } = require("../lib/workforce/runtime/liveCutover");

const helper = path.join(import.meta.dirname, "../lib/workforce/runtime/native/pidfd-signal");
const LIVE_PID = 2236690;
const LIVE_TICKS = "60460052";

function startTicks(pid) {
  const stat = readFileSync(`/proc/${pid}/stat`, "utf8");
  const rest = stat.slice(stat.lastIndexOf(")") + 2).trim().split(/\s+/);
  return rest[19];
}

function sleeper() {
  return spawn(process.execPath, ["-e", "setInterval(() => {}, 200);"], { stdio: "ignore" });
}

async function until(predicate, timeoutMs = 4000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (predicate()) return true;
    await new Promise((resolve) => setTimeout(resolve, 15));
  }
  return false;
}

describe("pidfd and record masking", () => {
  it("signals the verified process through pidfd and does not follow a later process", () => {
    const result = spawnSync(helper, ["selftest"], { encoding: "utf8", timeout: 5000 });
    const row = JSON.parse(String(result.stdout).trim());
    expect(result.status).toBe(0);
    expect(row).toMatchObject({ ok: true, code: "PIDFD_SELFTEST", stale: "ESRCH" });
    expect(row.first).toBeGreaterThan(1);
    expect(row.next).not.toBe(row.first);
    expect(row.startTicks).toMatch(/^\d+$/);
    expect(readProcIdentity(row.first).alive).not.toBe(true);
    expect(readProcIdentity(row.next).alive).not.toBe(true);
  });

  it("sends SIGTERM only when the pidfd identity matches", async () => {
    const child = sleeper();
    try {
      expect(await until(() => readProcIdentity(child.pid).alive === true)).toBe(true);
      const identity = readProcIdentity(child.pid);
      const reused = signalOwnedProcess({ pid: identity.pid, startTicks: `${identity.startTicks}9` }, "SIGTERM");
      expect(reused).toMatchObject({ code: "PID_REUSED", signal: null });
      expect(readProcIdentity(identity.pid).alive).toBe(true);
      expect(readProcIdentity(identity.pid).startTicks).toBe(identity.startTicks);
      const stopped = signalOwnedProcess(identity, "SIGTERM");
      expect(stopped).toMatchObject({ ok: true, code: "SIGNAL_SENT", signal: "SIGTERM" });
      expect((await whenReaped(identity.pid, 1500)).reaped).toBe(true);
    } finally {
      if (child.exitCode == null && child.signalCode == null) child.kill("SIGKILL");
    }
  });

  it("does not signal when pidfd is unavailable or the pid is live", async () => {
    const child = sleeper();
    try {
      expect(await until(() => readProcIdentity(child.pid).alive === true)).toBe(true);
      const identity = readProcIdentity(child.pid);
      const closed = signalOwnedProcess(identity, "SIGTERM", { helperPath: path.join(tmpdir(), "missing-pidfd-helper") });
      expect(closed).toMatchObject({ ok: false, code: "PIDFD_UNAVAILABLE", signal: null });
      expect(readProcIdentity(identity.pid).alive).toBe(true);
      expect(readProcIdentity(identity.pid).startTicks).toBe(identity.startTicks);
    } finally {
      if (child.exitCode == null && child.signalCode == null) child.kill("SIGKILL");
    }
    const before = startTicks(LIVE_PID);
    expect(before).toBe(LIVE_TICKS);
    const refused = signalOwnedProcess({ pid: LIVE_PID, startTicks: LIVE_TICKS }, "SIGTERM");
    const helperRefused = spawnSync(helper, ["send", String(LIVE_PID), LIVE_TICKS, "SIGTERM"], { encoding: "utf8", timeout: 3000 });
    expect(refused.code).toBe("LIVE_PID_FORBIDDEN");
    expect(refused.signal).toBe(null);
    expect(helperRefused.stdout).toContain("LIVE_PID_FORBIDDEN");
    expect(startTicks(LIVE_PID)).toBe(before);
    const wrongGrant = path.join(mkdtempSync(path.join(tmpdir(), "buzzard-wrong-grant-")), "wrong.grant");
    writeFileSync(wrongGrant, `PIDFD_STOP_GRANT\n${LIVE_PID}\n0\nSIGTERM\n1\n`);
    const mismatched = signalGrantedStop(wrongGrant, { dry: true });
    expect(mismatched).toMatchObject({ ok: false, code: "PID_REUSED", signal: null });
    expect(startTicks(LIVE_PID)).toBe(before);
    expect(issueStopGrant({ pid: LIVE_PID, startTicks: before, dir: path.dirname(wrongGrant) })).toMatchObject({ ok: false, code: "LIVE_PID_FORBIDDEN", issued: false });
  });

  it("signals only a granted sleeper and refuses a replay", async () => {
    const child = sleeper();
    const other = sleeper();
    const dir = mkdtempSync(path.join(tmpdir(), "buzzard-grant-"));
    try {
      expect(await until(() => readProcIdentity(child.pid).alive === true && readProcIdentity(other.pid).alive === true)).toBe(true);
      const identity = readProcIdentity(child.pid);
      const missing = signalGrantedStop(path.join(dir, "absent.grant"));
      expect(missing).toMatchObject({ ok: false, code: "LIVE_PID_FORBIDDEN", signal: null });
      const wrong = issueStopGrant({ pid: child.pid, startTicks: `${identity.startTicks}9`, signal: "SIGTERM", dir });
      expect(wrong.code).toBe("PID_REUSED");
      expect(readProcIdentity(child.pid).alive).toBe(true);
      const issued = issueStopGrant({ pid: child.pid, startTicks: identity.startTicks, signal: "SIGTERM", dir });
      expect(issued).toMatchObject({ ok: true, code: "STOP_GRANT_ISSUED", issued: true });
      const otherTicks = readProcIdentity(other.pid).startTicks;
      writeFileSync(path.join(dir, "other.grant"), `PIDFD_STOP_GRANT\n${other.pid}\n${otherTicks}9\nSIGTERM\n1\n`);
      const crossed = signalGrantedStop(path.join(dir, "other.grant"));
      expect(crossed).toMatchObject({ ok: false, code: "PID_REUSED", signal: null });
      expect(readProcIdentity(other.pid).alive).toBe(true);
      const stopped = signalGrantedStop(issued.grantPath);
      expect(stopped).toMatchObject({ ok: true, code: "SIGNAL_SENT", signal: "SIGTERM" });
      expect((await whenReaped(identity.pid, 1500)).reaped).toBe(true);
      expect(readProcIdentity(other.pid).alive).toBe(true);
      const replay = signalGrantedStop(issued.grantPath);
      expect(replay).toMatchObject({ ok: false, code: "LIVE_PID_FORBIDDEN", signal: null });
      expect(signalGrantedStop(issued.grantPath + ".consumed").code).not.toBe("SIGNAL_SENT");
    } finally {
      for (const proc of [child, other]) {
        if (proc.exitCode == null && proc.signalCode == null) proc.kill("SIGKILL");
      }
    }
  });

  it("masks customer and payment data before queue, plan, journal, and error records", () => {
    const home = mkdtempSync(path.join(tmpdir(), "buzzard-redact-"));
    try {
      const queue = createQueue({ maxConcurrent: 6, storePath: path.join(home, "queue.json") });
      const queued = queue.enqueue({
        id: "task-private",
        kind: "customer",
        department: "customer",
        specialty: "customer",
        assignee: "customer_profile",
        idempotencyKey: "private",
        payload: {
          text: "Ada Lovelace, ada@example.com, +49 176 12345678, Hauptstraße 12, DE89 3704 0044 0532 0130 00",
          customerId: "CUST-10001",
          customer: { name: "Ada Lovelace" },
          token: "raw-token",
        },
      });
      const disk = readFileSync(path.join(home, "queue.json"), "utf8");
      expect(disk).not.toContain("ada@example.com");
      expect(disk).not.toContain("Ada Lovelace");
      expect(disk).not.toContain("CUST-10001");
      expect(disk).not.toContain("Hauptstraße");
      expect(disk).not.toContain("DE89");
      expect(disk).not.toContain("raw-token");
      expect(disk).toContain("[redacted]");
      expect(disk).toContain("task-private");
      expect(queue.get(queued.task.id).payload.text).toContain("ada@example.com");
      const reloaded = createQueue({ maxConcurrent: 6, storePath: path.join(home, "queue.json") });
      expect(JSON.stringify(reloaded.get(queued.task.id))).not.toContain("ada@example.com");

      writePlan(home);
      const runner = createRunner({ home, idlePolls: 0 });
      expect(runner.run().code).toBe("PLAN_DONE");
      const state = readFileSync(path.join(home, "plan-state.json"), "utf8");
      const journal = readFileSync(path.join(home, "journal.jsonl"), "utf8");
      expect(state).not.toContain("ada@example.com");
      expect(state).toContain("[redacted-email]");
      expect(journal).not.toContain("ada@example.com");
      expect(journal).toContain("TASK_COMPLETED");

      appendError(home, { at: new Date().toISOString(), pid: 42, code: "mail ada@example.com", signal: null, crashNumber: 1, backoffMs: 0 });
      const errors = readFileSync(path.join(home, "errors.jsonl"), "utf8");
      expect(errors).not.toContain("ada@example.com");
      expect(errors).toContain("[redacted-email]");
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });

  it("hashes newly masked audit lines and leaves the chain verifiable", () => {
    const home = mkdtempSync(path.join(tmpdir(), "buzzard-audit-mask-"));
    try {
      const first = appendSecure(home, "cutover-audit.jsonl", {
        operation: "CHECK",
        result: "OK",
        email: "ada@example.com",
        token: "raw-token",
        note: "Hauptstraße 12 order 100245",
      });
      const second = appendSecure(home, "cutover-audit.jsonl", { operation: "CHECK", result: "DONE" });
      const file = path.join(home, "cutover-audit.jsonl");
      const text = readFileSync(file, "utf8");
      expect(first.ok).toBe(true);
      expect(second.ok).toBe(true);
      expect(text).not.toContain("ada@example.com");
      expect(text).not.toContain("raw-token");
      expect(text).not.toContain("Hauptstraße");
      expect(text).not.toContain("100245");
      expect(text).toContain("[redacted]");
      const lines = text.trim().split("\n").map((line) => JSON.parse(line));
      expect(lines[1].prev).toBe(lines[0].hash);
      expect(verifyAudit(file)).toMatchObject({ ok: true, code: "AUDIT_VERIFIED", lines: 2 });
      expect(redactValue({ title: "Ölfilter", pid: 2236690 }).title).toBe("Ölfilter");
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });
});

function writePlan(home) {
  writeFileSync(path.join(home, "plan.json"), `${JSON.stringify({
    maxConcurrent: 6,
    tasks: [{
      planId: "count",
      department: "stock",
      dependsOn: [],
      payload: { onHand: 4, reorderPoint: 2, note: "reply to ada@example.com" },
    }],
  })}\n`);
}
