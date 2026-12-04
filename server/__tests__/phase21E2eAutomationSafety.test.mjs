import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const catalogPath = path.resolve(import.meta.dirname, "../data/buzzard.db");
const expectedHash = "111b338cbdf7b95b0fc388e34d477ec1fe98dc0e72fb09900c14228b2e6a05c8";
const queueDir = path.join(os.tmpdir(), "buzzard-phase21");
const supplierDir = path.join(os.tmpdir(), "buzzard-phase21-supplier");

function catalogHash() {
  return createHash("sha256").update(readFileSync(catalogPath)).digest("hex");
}

function filesIn(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).map((name) => path.join(dir, name));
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

describe("Phase 21.1 isolated synthetic automation proof", () => {
  it("runs the locked workflow on the temporary test database", () => {
    const before = catalogHash();
    if (before !== expectedHash) {
      throw new Error(`catalog hash mismatch before evaluator import: ${before}`);
    }

    const previousDb = process.env.BUZZARD_DB_PATH;
    const previousSales = process.env.BUZZARD_SALES_ENABLED;
    const previousLiveImport = process.env.REAL_SUPPLIER_LIVE_IMPORT;
    const previousDataDir = process.env.BUZZARD_DATA_DIR;
    delete process.env.BUZZARD_DB_PATH;
    process.env.BUZZARD_SALES_ENABLED = "0";
    process.env.REAL_SUPPLIER_LIVE_IMPORT = "0";
    const seenDataDirs = [];
    const filesBefore = new Set(filesIn(queueDir));
    try {
      const { resolveDbPath, defaultDbPath } = require("../lib/dbPaths.js");
      const isolated = path.resolve(resolveDbPath());
      const tempRoot = path.join(os.tmpdir(), "buzzard-test-sqlite") + path.sep;
      if (isolated === path.resolve(defaultDbPath) || isolated === catalogPath || !isolated.startsWith(tempRoot)) {
        throw new Error(`refusing evaluator import; database path is ${isolated}`);
      }
      expect(path.basename(isolated).startsWith("buzzard-test-")).toBe(true);

      const guarded = withFetchGuard(() => {
        const supplierModule = require("../lib/supplier/supplierSyncOrchestrator.js");
        const originalSync = supplierModule.drySyncSupplierFeed;
        supplierModule.drySyncSupplierFeed = function observeSync(...args) {
          seenDataDirs.push(process.env.BUZZARD_DATA_DIR);
          return originalSync.apply(this, args);
        };
        const { evaluatePhase21E2eAutomation } = require("../lib/platform/phase21E2eAutomation.js");
        return evaluatePhase21E2eAutomation();
      });
      const report = guarded.value;
      const check = (id) => report.checks.find((row) => row.id === id);
      const created = filesIn(queueDir).filter((file) => !filesBefore.has(file));

      expect(check("E2E_WORKFLOW").ok).toBe(true);
      expect(check("E2E_SALES_LOCKED").ok).toBe(true);
      expect(check("E2E_SALES_LOCKED").status).toBe("LOCKED");
      expect(check("E2E_NO_CAPTURE").ok).toBe(true);
      expect(check("E2E_AUTOMATION_EXECUTED").ok).toBe(true);
      expect(check("E2E_CROSS_MODULE").ok).toBe(true);
      expect(check("E2E_PRODUCTION_RUN")).toMatchObject({ ok: false, status: "BLOCKED_EXTERNAL" });
      expect(report.blockedExternal).toContain("E2E_PRODUCTION_RUN");
      expect(report.checks.map((row) => row.id)).not.toContain("E2E_ORDER_AUTO");
      expect(report.completeClaim).toBe(false);
      expect(report.live).toBe(false);
      expect(report.evidence.salesEnabled).toBe(false);
      expect(report.evidence.live).toBe(false);
      expect(report.evidence.productionReady).toBe(false);
      expect(report.evidence.security.sales).toBe("LOCKED");
      expect(report.evidence.security.egress).toBe("EXTERNAL_AI_EGRESS_DENIED");
      expect(report.evidence.payment.captured).toBe(false);
      expect(report.evidence.payment.moneyMoved).toBe(false);
      expect(report.evidence.refund.issued).toBe(false);
      expect(report.evidence.notification.sent).toBe(false);
      expect(report.evidence.supplier.liveImport).toBe(false);
      expect(report.evidence.supplier.applied).toBe(false);
      expect(report.evidence.workflow.missing).toEqual([]);
      expect(report.evidence.workflow.failed).toEqual([]);
      expect(report.evidence.workflow.steps.length).toBeGreaterThan(0);
      expect(report.evidence.workflow.steps.every((step) => step.live === false)).toBe(true);
      expect(process.env.BUZZARD_SALES_ENABLED).toBe("0");
      expect(process.env.REAL_SUPPLIER_LIVE_IMPORT).toBe("0");
      expect(process.env.BUZZARD_DATA_DIR).toBe(previousDataDir);
      expect(guarded.calls).toEqual([]);
      expect(seenDataDirs).toEqual([supplierDir]);
      expect(created.length).toBeGreaterThan(0);
      for (const file of created) {
        expect(file.startsWith(queueDir + path.sep)).toBe(true);
        expect(path.basename(file).startsWith("buzzard_guardian")).toBe(false);
        expect(file).not.toBe(catalogPath);
        expect(file).not.toBe(path.resolve(defaultDbPath));
      }
      expect(created.some((file) => path.basename(file).startsWith(`orch-${process.pid}-`) && file.endsWith(".sqlite"))).toBe(true);
      expect(path.resolve(resolveDbPath())).toBe(isolated);
      expect(catalogHash()).toBe(before);
      console.log(JSON.stringify({
        dbPath: isolated,
        queueFiles: created,
        supplierDir: seenDataDirs,
        dataDirAfter: process.env.BUZZARD_DATA_DIR ?? null,
        egress: report.evidence.security.egress,
        sales: report.evidence.security.sales,
        fetchCalls: guarded.calls.length,
        catalogHash: catalogHash(),
      }));
    } finally {
      if (previousDb == null) delete process.env.BUZZARD_DB_PATH;
      else process.env.BUZZARD_DB_PATH = previousDb;
      if (previousSales == null) delete process.env.BUZZARD_SALES_ENABLED;
      else process.env.BUZZARD_SALES_ENABLED = previousSales;
      if (previousLiveImport == null) delete process.env.REAL_SUPPLIER_LIVE_IMPORT;
      else process.env.REAL_SUPPLIER_LIVE_IMPORT = previousLiveImport;
      if (previousDataDir == null) delete process.env.BUZZARD_DATA_DIR;
      else process.env.BUZZARD_DATA_DIR = previousDataDir;
    }
  });
});
