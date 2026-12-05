import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const catalogPath = path.resolve(import.meta.dirname, "../data/buzzard.db");
const expectedHash = "111b338cbdf7b95b0fc388e34d477ec1fe98dc0e72fb09900c14228b2e6a05c8";
const queueDir = path.join(os.tmpdir(), "buzzard-phase20");

function catalogHash() {
  return createHash("sha256").update(readFileSync(catalogPath)).digest("hex");
}

function queueFiles() {
  if (!existsSync(queueDir)) return [];
  return readdirSync(queueDir).map((name) => path.join(queueDir, name));
}

function withFetchGuard(run) {
  const calls = [];
  const original = globalThis.fetch;
  globalThis.fetch = (...args) => {
    calls.push(args);
    throw new Error("network");
  };
  try {
    return { calls, value: run() };
  } finally {
    globalThis.fetch = original;
  }
}

describe("Phase 20.1 isolated synthetic performance proof", () => {
  it("measures the local checks on the temporary test database", () => {
    const before = catalogHash();
    if (before !== expectedHash) {
      throw new Error(`catalog hash mismatch before evaluator import: ${before}`);
    }

    const previousDb = process.env.BUZZARD_DB_PATH;
    const previousSales = process.env.BUZZARD_SALES_ENABLED;
    delete process.env.BUZZARD_DB_PATH;
    process.env.BUZZARD_SALES_ENABLED = "0";
    const seenIndexes = [];
    const seenPriceWrites = [];
    const filesBefore = new Set(queueFiles());
    try {
      const { resolveDbPath, defaultDbPath } = require("../lib/dbPaths.js");
      const isolated = path.resolve(resolveDbPath());
      const tempRoot = path.join(os.tmpdir(), "buzzard-test-sqlite") + path.sep;
      if (isolated === path.resolve(defaultDbPath) || isolated === catalogPath || !isolated.startsWith(tempRoot)) {
        throw new Error(`refusing evaluator import; database path is ${isolated}`);
      }
      expect(path.basename(isolated).startsWith("buzzard-test-")).toBe(true);
      expect(process.env.BUZZARD_SALES_ENABLED).toBe("0");

      const guarded = withFetchGuard(() => {
        const searchModule = require("../lib/pim/catalogSearchSort.js");
        const originalSearch = searchModule.searchAndSort;
        searchModule.searchAndSort = function observeSearch(...args) {
          const result = originalSearch.apply(this, args);
          seenIndexes.push(result?.liveIndex);
          return result;
        };
        const pricingModule = require("../lib/pricing/pricingAutomationService.js");
        const originalQuote = pricingModule.autoQuoteFromSupplierRecord;
        pricingModule.autoQuoteFromSupplierRecord = function observeQuote(...args) {
          const result = originalQuote.apply(this, args);
          seenPriceWrites.push(result?.livePriceWrite);
          return result;
        };
        const { evaluatePhase20Performance } = require("../lib/platform/phase20Performance.js");
        return evaluatePhase20Performance();
      });
      const report = guarded.value;
      const check = (id) => report.checks.find((row) => row.id === id);
      const created = queueFiles().filter((file) => !filesBefore.has(file));

      expect(check("PERF_SEARCH_SORT").ok).toBe(true);
      expect(check("PERF_QUOTE").ok).toBe(true);
      expect(check("PERF_QUERY").ok).toBe(true);
      expect(check("PERF_QUEUE").ok).toBe(true);
      expect(check("PERF_MEMORY").ok).toBe(true);
      expect(check("PERF_CACHE").ok).toBe(true);
      expect(check("PERF_NO_LIVE_INDEX").ok).toBe(true);
      expect(check("PERF_LOAD_TEST")).toMatchObject({ ok: false, status: "BLOCKED_EXTERNAL" });
      expect(report.blockedExternal).toContain("PERF_LOAD_TEST");
      expect(report.completeClaim).toBe(false);
      expect(report.live).toBe(false);
      expect(report.measurement.productionVerification).toBe(false);
      expect(report.measurement.concurrency).toBe(1);
      expect(report.measurement.failures).toBe(0);
      expect(report.measurement.search.samples).toBe(20);
      expect(report.measurement.search.p95Ms).toBeLessThan(500);
      expect(report.measurement.quote.samples).toBe(20);
      expect(report.measurement.quote.p95Ms).toBeLessThan(500);
      expect(report.measurement.query.samples).toBe(20);
      expect(report.measurement.query.p95Ms).toBeLessThan(100);
      expect(seenIndexes.length).toBeGreaterThan(0);
      expect(seenIndexes.every((value) => value === false)).toBe(true);
      expect(seenPriceWrites).toHaveLength(20);
      expect(seenPriceWrites.every((value) => value === false)).toBe(true);
      expect(process.env.BUZZARD_SALES_ENABLED).toBe("0");
      expect(guarded.calls).toEqual([]);
      expect(created.length).toBeGreaterThan(0);
      for (const file of created) {
        expect(file.startsWith(queueDir + path.sep)).toBe(true);
        expect(path.basename(file).startsWith("buzzard_guardian")).toBe(false);
        expect(file).not.toBe(catalogPath);
        expect(file).not.toBe(path.resolve(defaultDbPath));
      }
      expect(created.some((file) => path.basename(file).startsWith(`perf-${process.pid}-`) && file.endsWith(".sqlite"))).toBe(true);
      expect(path.resolve(resolveDbPath())).toBe(isolated);
      expect(catalogHash()).toBe(before);
      console.log(JSON.stringify({
        dbPath: isolated,
        queueFiles: created,
        search: report.measurement.search,
        quote: report.measurement.quote,
        query: report.measurement.query,
        fetchCalls: guarded.calls.length,
        catalogHash: catalogHash(),
      }));
    } finally {
      if (previousDb == null) delete process.env.BUZZARD_DB_PATH;
      else process.env.BUZZARD_DB_PATH = previousDb;
      if (previousSales == null) delete process.env.BUZZARD_SALES_ENABLED;
      else process.env.BUZZARD_SALES_ENABLED = previousSales;
    }
  });
});
