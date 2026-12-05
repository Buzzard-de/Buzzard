import { afterEach, describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";

const require = createRequire(import.meta.url);
const {
  requestLoadHarness,
  evaluateLoadSafety,
  getLoadHarnessAudit,
  clearLoadHarnessState,
  MAX_ROWS,
  MAX_ITERATIONS,
} = require("../lib/performance/loadHarnessGate.js");
const { evaluatePhase20Performance } = require("../lib/platform/phase20Performance.js");
const { createDurableTaskQueue } = require("../lib/pusat/durableTaskQueue.js");
const { resolveDbPath, defaultDbPath } = require("../lib/dbPaths.js");
const { PRODUCTION_SAFETY_LOCK } = require("../lib/commerce/productionSafetyLock.js");
const { evaluateEgress } = require("../lib/security/egressPolicy.js");

const SECRET = "load-harness-secret";
const envBackup = { ...process.env };

afterEach(() => {
  process.env = { ...envBackup };
  clearLoadHarnessState();
});

describe("T-20.2 external load harness gate", () => {
  it("keeps the phase load check blocked and recovers one synthetic queue task", () => {
    const isolated = path.resolve(resolveDbPath());
    expect(isolated.startsWith(path.join(os.tmpdir(), "buzzard-test-sqlite") + path.sep)).toBe(true);
    expect(isolated).not.toBe(path.resolve(defaultDbPath));
    const phase = evaluatePhase20Performance();
    const load = phase.checks.find((check) => check.id === "PERF_LOAD_TEST");
    const queuePath = path.join(os.tmpdir(), `buzzard-load-${process.pid}.sqlite`);
    const queue = createDurableTaskQueue({ dbPath: queuePath });
    try {
      const queued = queue.enqueue({
        title: "load-gate",
        ownerId: "pusat",
        assigneeId: "sinan_bey",
        idempotencyKey: "load-synthetic",
      });
      const again = queue.enqueue({
        title: "load-gate",
        ownerId: "pusat",
        assigneeId: "sinan_bey",
        idempotencyKey: "load-synthetic",
      });
      queue.registerWorker({ workerId: "load-worker", identity: "sinan_bey" });
      const leased = queue.lease({ workerId: "load-worker" });
      const failed = queue.fail(leased.task.id, { reason: "SYNTHETIC_FAULT" });
      expect(queued.ok).toBe(true);
      expect(again.duplicate).toBe(true);
      expect(again.task.id).toBe(queued.task.id);
      expect(failed.task.state).toBe("QUEUED");
    } finally {
      queue.close();
    }
    expect(load.ok).toBe(false);
    expect(load.status).toBe("BLOCKED_EXTERNAL");
    expect(phase.blockedExternal).toContain("PERF_LOAD_TEST");
    expect(phase.completeClaim).toBe(false);
    expect(phase.measurement.productionVerification).toBe(false);
    expect(phase.measurement.concurrency).toBe(1);
    expect(phase.measurement.workload).toEqual({ catalogRows: 2000, iterations: 20, queueTasks: 1 });
    expect(phase.measurement.search.samples).toBe(20);
    expect(phase.measurement.search.p95Ms).toBeLessThan(500);
    expect(phase.measurement.quote.p95Ms).toBeLessThan(500);
    expect(phase.measurement.query.p95Ms).toBeLessThan(100);
    expect(phase.measurement.failures).toBe(0);
    console.log(JSON.stringify({
      environment: phase.measurement.environment,
      searchP95Ms: phase.measurement.search.p95Ms,
      quoteP95Ms: phase.measurement.quote.p95Ms,
      queryP95Ms: phase.measurement.query.p95Ms,
      productionVerification: false,
    }));
  });

  it("labels a capped local sample as uncertified and refuses a production harness", async () => {
    const sample = await requestLoadHarness({
      localSynthetic: true,
      rows: 50,
      iterations: 3,
      concurrency: 1,
      apiKey: SECRET,
      email: "buyer@example.test",
    });
    const again = await requestLoadHarness({
      localSynthetic: true,
      rows: 50,
      iterations: 3,
      concurrency: 1,
      apiKey: SECRET,
    });
    const oversized = await requestLoadHarness({
      localSynthetic: true,
      rows: 5000,
      iterations: 100,
      concurrency: 8,
      idempotencyKey: "oversized",
    });
    const production = await requestLoadHarness({ ports: [3000, 3001], target: "production", idempotencyKey: "prod" });
    const payment = await requestLoadHarness({ operation: "payment", idempotencyKey: "pay" });
    const supplier = await requestLoadHarness({ operation: "supplier", idempotencyKey: "supplier" });
    const database = await requestLoadHarness({ databaseAvailable: false, idempotencyKey: "db" });
    const worker = await requestLoadHarness({ workerState: "timeout", idempotencyKey: "worker" });
    const provider = await requestLoadHarness({ providerStatus: "invalid", idempotencyKey: "provider" });
    const memory = await requestLoadHarness({ memoryPressure: true, idempotencyKey: "memory" });
    expect(MAX_ROWS).toBe(200);
    expect(MAX_ITERATIONS).toBe(5);
    expect(sample.code).toBe("local_sample_not_certification");
    expect(sample.productionCertified).toBe(false);
    expect(sample.harnessConnected).toBe(false);
    expect(sample.sample.rows).toBe(50);
    expect(sample.sample.iterations).toBe(3);
    expect(sample.sample.concurrency).toBe(1);
    expect(sample.sample.p95Ms).toBeLessThan(500);
    expect(again.duplicateOperation).toBe(true);
    expect(again.productionCertified).toBe(false);
    expect(oversized.code).toBe("local_sample_capped");
    expect(production.code).toBe("production_load_forbidden");
    expect(payment.code).toBe("uncertain_operation_not_retried");
    expect(payment.retryAllowed).toBe(false);
    expect(supplier.retryAllowed).toBe(false);
    expect(database.code).toBe("database_unavailable");
    expect(database.completed).toBe(false);
    expect(worker.code).toBe("worker_timeout");
    expect(worker.completed).toBe(false);
    expect(provider.code).toBe("invalid_provider_response");
    expect(provider.completed).toBe(false);
    expect(memory.code).toBe("memory_pressure_not_induced");
    expect(memory.completed).toBe(false);
    expect(JSON.stringify(getLoadHarnessAudit())).not.toContain(SECRET);
    expect(JSON.stringify(getLoadHarnessAudit())).not.toContain("buyer@example.test");
    console.log(JSON.stringify({
      localRows: sample.sample.rows,
      localIterations: sample.sample.iterations,
      localP95Ms: sample.sample.p95Ms,
      productionCertified: false,
    }));
  });

  it("does not connect a harness when a token exists, sales are on, or the host times out", async () => {
    let calls = 0;
    const timeout = await requestLoadHarness({ idempotencyKey: "load-timeout" }, {
      transport: async () => {
        calls += 1;
        const error = new Error("harness timeout");
        error.name = "AbortError";
        error.code = "timeout";
        throw error;
      },
    });
    const again = await requestLoadHarness({ idempotencyKey: "load-timeout" }, {
      transport: async () => {
        calls += 1;
        return { status: 200, productionCertified: true };
      },
    });
    expect(timeout.code).toBe("pending_reconciliation");
    expect(timeout.harnessConnected).toBe(false);
    expect(timeout.productionCertified).toBe(false);
    expect(timeout.retryAllowed).toBe(false);
    expect(again.duplicateOperation).toBe(true);
    expect(calls).toBe(1);

    const accepted = await requestLoadHarness({ idempotencyKey: "load-200" }, {
      transport: async () => ({ status: 200, productionCertified: true, harnessConnected: true }),
    });
    expect(accepted.code).toBe("harness_not_connected");
    expect(accepted.productionCertified).toBe(false);
    expect(accepted.harnessConnected).toBe(false);

    process.env.LOAD_HARNESS_TOKEN = SECRET;
    const unarmed = await requestLoadHarness({ dryRun: false, apiKey: SECRET, idempotencyKey: "unarmed" });
    expect(unarmed.code).toBe("load_harness_not_armed");
    expect(unarmed.harnessConnected).toBe(false);
    expect(unarmed.credentialsAreNotArming).toBe(true);

    process.env.BUZZARD_SALES_ENABLED = "1";
    expect((await requestLoadHarness({ idempotencyKey: "sales" })).code).toBe("sales_locked");
    process.env.BUZZARD_SALES_ENABLED = "0";
    expect(evaluateLoadSafety(false).code).toBe("production_safety_lock");
    expect(PRODUCTION_SAFETY_LOCK).toBe(true);

    clearLoadHarnessState();
    const destination = "https://load.example.test/load";
    expect(evaluateEgress({ destinationUrl: destination, payload: { classification: "public" } }).allowed).toBe(false);
    let armedCalls = 0;
    const armed = await requestLoadHarness({
      dryRun: false,
      loadHarnessArmed: true,
      approvedHost: "load.example.test",
      apiKey: SECRET,
      idempotencyKey: "armed",
    }, {
      transport: async () => {
        armedCalls += 1;
        return { status: 200, productionCertified: true };
      },
    });
    expect(armed.code).toBe("egress_denied");
    expect(armed.harnessConnected).toBe(false);
    expect(armed.productionCertified).toBe(false);
    expect(armed.networkAttempted).toBe(false);
    expect(armedCalls).toBe(0);
    expect(JSON.stringify(getLoadHarnessAudit())).not.toContain(SECRET);
  });
});
