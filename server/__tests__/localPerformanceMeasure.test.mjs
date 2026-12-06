import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { measureLocalPerformance } = require("../lib/performance/loadHarnessGate.js");

describe("local performance measurement", () => {
  it("records measured timings for the local surfaces and refuses a production target", () => {
    const result = measureLocalPerformance({ iterations: 4, concurrency: 2 });
    expect(result).toMatchObject({
      ok: true,
      measured: true,
      estimated: false,
      productionCertified: false,
      harnessConnected: false,
      networkAttempted: false,
      scheduling: "single_process_burst",
    });
    expect(result.elapsedMs).toBeGreaterThan(0);
    expect(result.throughputPerSecond).toBeGreaterThan(0);
    expect(result.cpu.userMicros).toEqual(expect.any(Number));
    expect(result.memory.heapUsedAfter).toEqual(expect.any(Number));
    expect(result.memory.rssAfter).toEqual(expect.any(Number));
    for (const name of ["search", "category", "listing", "detail", "price", "stock", "cart", "order", "locale", "media", "queue", "database", "mediaEncode"]) {
      const row = result.surfaces[name];
      expect(row.measured).toBe(true);
      expect(row.estimated).toBe(false);
      expect(row.samples).toBeGreaterThan(0);
      expect(row.failed).toBe(0);
      expect(row.p95Ms).toBeGreaterThanOrEqual(row.p50Ms);
      expect(row.p99Ms).toBeGreaterThanOrEqual(row.p95Ms);
      expect(row.meanMs).toBeGreaterThanOrEqual(0);
    }
    expect(result.recovery).toMatchObject({ failed: 1, recovered: true, measured: true, estimated: false });
    expect(result.recovery.recoveredMs).toBeGreaterThanOrEqual(0);
    expect(measureLocalPerformance({ ports: [3000] }).code).toBe("production_load_forbidden");
    expect(measureLocalPerformance({ iterations: 100 }).code).toBe("local_sample_capped");
    expect(measureLocalPerformance({ concurrency: 8 }).code).toBe("local_sample_capped");
  });
});
