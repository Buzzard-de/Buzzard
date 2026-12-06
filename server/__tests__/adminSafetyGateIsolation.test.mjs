import { execFileSync } from "node:child_process";
import path from "node:path";
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import { createSyntheticCatalog, productionCatalogPath } from "./support/syntheticCatalog.mjs";

const require = createRequire(import.meta.url);
const REPO = path.resolve(new URL("../..", import.meta.url).pathname);
const CATALOG = productionCatalogPath();
const synthetic = createSyntheticCatalog();

function loaded(suffix) {
  return Object.keys(require.cache).some((key) => key.endsWith(suffix));
}

describe("admin safety gate import isolation", () => {
  it("loads safety rules without the database and still denies closed operations", () => {
    process.env.BUZZARD_SALES_ENABLED = "0";
    process.env.REAL_SUPPLIER_LIVE_IMPORT = "0";
    process.env.NEXT_PUBLIC_SALES_ENABLED = "0";
    delete process.env.BUZZARD_DB_PATH;

    const before = synthetic.hash;
    expect(synthetic.assertUnchanged()).toBe(true);
    expect(CATALOG.startsWith("/tmp/")).toBe(false);

    const supplier = require("../lib/supplier/supplierSafetyGate.js");
    const snapshot = supplier.getSafetySnapshot("admin-gate-probe");
    expect(snapshot.canConnectLive).toBe(false);
    expect(snapshot.supplierOrdersBlocked).toBe(true);
    expect(loaded("/operations/adminSafetyGate.js")).toBe(false);

    const gate = require("../lib/operations/adminSafetyGate.js");
    expect(loaded("/lib/db.js")).toBe(false);
    expect(loaded("/operations/operationsAudit.js")).toBe(false);

    const routine = gate.assertAdminAction("read_status", {});
    expect(routine.ok).toBe(true);

    const publish = gate.assertAdminAction("publish", { dryRun: true });
    expect(publish.ok).toBe(true);
    expect(publish.goLiveLock).toBe(true);
    expect(loaded("/operations/operationsAudit.js")).toBe(false);

    const payment = gate.assertAdminAction("payment_config", {
      body: { enablePayments: true },
    });
    expect(payment.ok).toBe(false);
    expect(payment.issues.some((issue) => issue.gate === "payments")).toBe(true);
    expect(loaded("/operations/operationsAudit.js")).toBe(false);

    expect(() => gate.requireAdminAction("payment_config", { body: { enablePayments: true } })).toThrow(
      /admin_action_blocked|Admin action blocked/
    );

    expect(synthetic.assertUnchanged()).toBe(true);
    expect(synthetic.hash).toBe(before);
  });

  it("keeps the audit write on a blocked attempt and refuses when that write cannot finish", () => {
    const env = {
      PATH: process.env.PATH,
      HOME: process.env.HOME,
      BUZZARD_SALES_ENABLED: "0",
      REAL_SUPPLIER_LIVE_IMPORT: "0",
      REAL_SUPPLIER_DRY_RUN: "1",
      NEXT_PUBLIC_SALES_ENABLED: "0",
      ...(process.env.LD_PRELOAD ? { LD_PRELOAD: process.env.LD_PRELOAD } : {}),
      ...(process.env.NODE_OPTIONS ? { NODE_OPTIONS: process.env.NODE_OPTIONS } : {}),
    };
    const recorded = execFileSync(process.execPath, ["-e", `
      const fs = require("fs");
      const path = "/tmp/buzzard-admin-gate-" + process.pid + ".sqlite";
      for (const suffix of ["", "-wal", "-shm"]) { try { fs.rmSync(path + suffix); } catch {} }
      process.env.BUZZARD_DB_PATH = path;
      const { initializeDatabase } = require("./server/lib/db");
      initializeDatabase();
      const gate = require("./server/lib/operations/adminSafetyGate");
      const result = gate.assertAdminAction("sales_config", {
        req: { adminUser: { email: "admin@test.de" }, correlationId: "c-admin-gate" },
        body: { enableSales: true },
      });
      const rows = require("./server/lib/operations/operationsAudit").findByCorrelationId("c-admin-gate");
      for (const suffix of ["", "-wal", "-shm"]) { try { fs.rmSync(path + suffix); } catch {} }
      if (result.ok !== false) process.exit(2);
      if (!result.issues.some((issue) => issue.gate === "sales")) process.exit(3);
      if (!rows.some((row) => row.action === "sales.activation_attempt" && row.result === "blocked")) process.exit(4);
      console.log("audit-recorded");
    `], { cwd: REPO, env, encoding: "utf8" });
    expect(recorded.trim()).toBe("audit-recorded");

    let failure = "";
    try {
      execFileSync(process.execPath, ["-e", `
        process.env.BUZZARD_DB_PATH = "/tmp/buzzard-admin-gate-missing-" + process.pid + "/absent.sqlite";
        const gate = require("./server/lib/operations/adminSafetyGate");
        const result = gate.assertAdminAction("payment_config", {
          req: { adminUser: { email: "admin@test.de" } },
          body: { enablePayments: true },
        });
        if (result && result.ok === true) process.exit(5);
        console.log("unexpected-success");
      `], { cwd: REPO, env, encoding: "utf8" });
    } catch (error) {
      failure = `${error.stdout || ""}\n${error.stderr || ""}`;
    }
    expect(failure).toMatch(/DB_NOT_INITIALIZED/);
    expect(failure).not.toMatch(/unexpected-success/);

    expect(synthetic.assertUnchanged()).toBe(true);
  });
});
