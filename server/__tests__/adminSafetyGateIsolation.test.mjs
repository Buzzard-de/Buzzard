import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, statSync } from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const REPO = path.resolve(new URL("../..", import.meta.url).pathname);
const CATALOG = path.join(REPO, "server", "data", "buzzard.db");
const SAFETY_COPY =
  "/home/ubuntu/buzzard-catalog-safety/buzzard.db.safety-copy-2026-12-05-111b338cbdf7b95b0fc388e34d477ec1fe98dc0e72fb09900c14228b2e6a05c8";
const EXPECTED_HASH = "111b338cbdf7b95b0fc388e34d477ec1fe98dc0e72fb09900c14228b2e6a05c8";

function sha256(file) {
  return createHash("sha256").update(readFileSync(file)).digest("hex");
}

function loaded(suffix) {
  return Object.keys(require.cache).some((key) => key.endsWith(suffix));
}

describe("admin safety gate import isolation", () => {
  it("loads safety rules without the database and still denies closed operations", () => {
    process.env.BUZZARD_SALES_ENABLED = "0";
    process.env.REAL_SUPPLIER_LIVE_IMPORT = "0";
    process.env.NEXT_PUBLIC_SALES_ENABLED = "0";
    delete process.env.BUZZARD_DB_PATH;

    const before = {
      hash: sha256(CATALOG),
      size: statSync(CATALOG).size,
      mtime: statSync(CATALOG).mtimeMs,
      safety: sha256(SAFETY_COPY),
    };
    expect(before.hash).toBe(EXPECTED_HASH);
    expect(before.size).toBe(1753088);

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

    expect(sha256(CATALOG)).toBe(before.hash);
    expect(statSync(CATALOG).size).toBe(before.size);
    expect(statSync(CATALOG).mtimeMs).toBe(before.mtime);
    expect(sha256(SAFETY_COPY)).toBe(before.safety);
  });

  it("keeps the audit write on a blocked attempt and refuses when that write cannot finish", () => {
    const env = {
      PATH: process.env.PATH,
      HOME: process.env.HOME,
      BUZZARD_SALES_ENABLED: "0",
      REAL_SUPPLIER_LIVE_IMPORT: "0",
      REAL_SUPPLIER_DRY_RUN: "1",
      NEXT_PUBLIC_SALES_ENABLED: "0",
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

    expect(sha256(CATALOG)).toBe(EXPECTED_HASH);
    expect(statSync(CATALOG).size).toBe(1753088);
    expect(sha256(SAFETY_COPY)).toBe(EXPECTED_HASH);
  });
});
