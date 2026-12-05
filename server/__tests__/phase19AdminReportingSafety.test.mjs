import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createSyntheticCatalog, productionCatalogPath } from "./support/syntheticCatalog.mjs";

const require = createRequire(import.meta.url);
const catalogPath = productionCatalogPath();
const synthetic = createSyntheticCatalog();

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

describe("Phase 19.1 admin snapshot proof", () => {
  it("reports locked admin snapshots from the isolated test database", () => {
    const before = synthetic.hash;
    const previousDb = process.env.BUZZARD_DB_PATH;
    const previousSales = process.env.BUZZARD_SALES_ENABLED;
    delete process.env.BUZZARD_DB_PATH;
    process.env.BUZZARD_SALES_ENABLED = "0";
    try {
      const { resolveDbPath, defaultDbPath } = require("../lib/dbPaths.js");
      const isolated = path.resolve(resolveDbPath());
      expect(isolated).not.toBe(path.resolve(defaultDbPath));
      expect(isolated).not.toBe(catalogPath);
      expect(isolated.startsWith(path.join(os.tmpdir(), "buzzard-test-sqlite") + path.sep)).toBe(true);
      expect(path.basename(isolated).startsWith("buzzard-test-")).toBe(true);

      const guarded = withFetchGuard(() => {
        const { evaluatePhase19AdminReporting } = require("../lib/platform/phase19AdminReporting.js");
        return evaluatePhase19AdminReporting();
      });
      const report = guarded.value;
      const check = (id) => report.checks.find((row) => row.id === id);

      expect(check("ADM_INTEGRATION_STATUS").ok).toBe(true);
      expect(check("ADM_OPERATIONAL").ok).toBe(true);
      expect(check("ADM_SNAPSHOTS").ok).toBe(true);
      expect(check("ADM_LIVE_BI")).toMatchObject({ ok: false, status: "BLOCKED_EXTERNAL" });
      expect(report.blockedExternal).toContain("ADM_LIVE_BI");
      expect(report.completeClaim).toBe(false);
      expect(report.live).toBe(false);
      expect(report.evidence.live).toBe(false);
      expect(report.evidence.salesEnabled).toBe(false);
      expect(report.evidence.filingLive).toBe(false);
      expect(report.title).toBe("Yönetim ve raporlama");
      expect(guarded.calls).toEqual([]);
      expect(synthetic.assertUnchanged()).toBe(true);
      expect(synthetic.hash).toBe(before);
    } finally {
      if (previousDb == null) delete process.env.BUZZARD_DB_PATH;
      else process.env.BUZZARD_DB_PATH = previousDb;
      if (previousSales == null) delete process.env.BUZZARD_SALES_ENABLED;
      else process.env.BUZZARD_SALES_ENABLED = previousSales;
    }
  });
});
