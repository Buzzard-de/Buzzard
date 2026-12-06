import { createRequire } from "node:module";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const { createDurableTaskQueue } = require("../lib/pusat/durableTaskQueue.js");

const dirs = [];

afterEach(() => {
  while (dirs.length) rmSync(dirs.pop(), { recursive: true, force: true });
});

function tempDb() {
  const dir = mkdtempSync(path.join(os.tmpdir(), "buzzard-a06-queue-"));
  dirs.push(dir);
  const dbPath = path.join(dir, "queue.sqlite");
  expect(dbPath.startsWith(os.tmpdir() + path.sep)).toBe(true);
  expect(dbPath.endsWith(`${path.sep}server${path.sep}data${path.sep}buzzard.db`)).toBe(false);
  return dbPath;
}

describe("scheduler queue high availability", () => {
  it("keeps a failed job, retries it once, then dead-letters without losing the row", () => {
    const dbPath = tempDb();
    const queue = createDurableTaskQueue({ dbPath });
    const queued = queue.enqueue({ title: "retry-me", maxAttempts: 2, idempotencyKey: "job-1" });
    expect(queued.task.state).toBe("QUEUED");
    const again = queue.enqueue({ title: "retry-me", idempotencyKey: "job-1" });
    expect(again.duplicate).toBe(true);
    expect(again.task.id).toBe(queued.task.id);
    expect(queue.list().filter((task) => task.idempotencyKey === "job-1")).toHaveLength(1);

    const first = queue.lease({ workerId: "worker-a" });
    expect(first.task.state).toBe("RUNNING");
    expect(first.task.attempts).toBe(1);
    expect(queue.lease({ workerId: "worker-b" }).code).toBe("EMPTY");
    const retried = queue.fail(first.task.id, { reason: "TRANSIENT" });
    expect(retried.task.state).toBe("QUEUED");
    expect(retried.task.leaseOwner).toBeNull();

    const second = queue.lease({ workerId: "worker-a" });
    expect(second.task.id).toBe(first.task.id);
    expect(second.task.attempts).toBe(2);
    const dead = queue.fail(second.task.id, { reason: "EXHAUSTED" });
    expect(dead.task.state).toBe("DEAD_LETTER");
    expect(queue.health()).toMatchObject({ deadLetter: 1, queued: 0, running: 0, live: false });
    expect(queue.get(first.task.id).state).toBe("DEAD_LETTER");
    queue.close();
  });

  it("requeues a leased job after a worker crash and after the process reopens the file", () => {
    const dbPath = tempDb();
    const queue = createDurableTaskQueue({ dbPath });
    queue.registerWorker({ workerId: "worker-a", identity: "sinan_bey" });
    const queued = queue.enqueue({ title: "survive", maxAttempts: 3, idempotencyKey: "job-2" });
    const leased = queue.lease({ workerId: "worker-a" });
    expect(leased.task.state).toBe("RUNNING");
    const crashed = queue.markCrashed("worker-a");
    expect(crashed.recovered).toBe(1);
    expect(queue.get(queued.task.id)).toMatchObject({ state: "QUEUED", leaseOwner: null });
    queue.close();

    const reopened = createDurableTaskQueue({ dbPath });
    expect(reopened.get(queued.task.id).state).toBe("QUEUED");
    const resumed = reopened.lease({ workerId: "worker-c" });
    expect(resumed.task.id).toBe(queued.task.id);
    reopened.close();

    const afterStop = createDurableTaskQueue({ dbPath });
    expect(afterStop.recoverLeases().recovered).toBe(1);
    expect(afterStop.get(queued.task.id).state).toBe("QUEUED");
    afterStop.close();
  });

  it("gives one queued job to only one of two workers", () => {
    const dbPath = tempDb();
    const left = createDurableTaskQueue({ dbPath });
    const right = createDurableTaskQueue({ dbPath });
    const queued = left.enqueue({ title: "one-owner", maxAttempts: 2 });
    left.registerWorker({ workerId: "left", identity: "left" });
    right.registerWorker({ workerId: "right", identity: "right" });
    const owned = left.lease({ workerId: "left" });
    const missed = right.lease({ workerId: "right" });
    expect(owned.task.id).toBe(queued.task.id);
    expect(missed.code).toBe("EMPTY");
    expect(right.get(queued.task.id)).toMatchObject({ state: "RUNNING", leaseOwner: "left" });
    left.close();
    right.close();
  });
});
