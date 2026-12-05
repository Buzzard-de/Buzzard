import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, rmSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * This file does not import server/lib/db.js or the audit wrappers.
 * The production catalog is hashed with filesystem reads only.
 * Database calls run in child processes whose BUZZARD_DB_PATH is under /tmp.
 */
const REPO = path.resolve(new URL("../..", import.meta.url).pathname);
const CATALOG = path.join(REPO, "server", "data", "buzzard.db");
const SAFETY_COPY =
  "/home/ubuntu/buzzard-catalog-safety/buzzard.db.safety-copy-2026-12-05-111b338cbdf7b95b0fc388e34d477ec1fe98dc0e72fb09900c14228b2e6a05c8";
const BASELINE = path.join(
  REPO,
  "artifacts/buzzard-security-admin-final-sprint-checkpoint-2026-11-18/baseline-hashes.json"
);
const EXPECTED_HASH = "111b338cbdf7b95b0fc388e34d477ec1fe98dc0e72fb09900c14228b2e6a05c8";
const BASELINE_HASH = "282b5bfda892efc7f4a3b184668ad350a8895ad7a9d5567bb0961a47a9a9b9a9";
const NOVEMBER_CATALOG_HASH = "42224f804208319768768672e43b90b3d240284d26e91c713beea554bafa497e";

const CASES = [
  {
    key: "supplier",
    file: "./server/lib/supplier/supplierAudit.js",
    exports: ["recordSupplierAction", "recordSupplierSystemAction"],
    call: `mod.recordSupplierAction({ adminUser: { email: "admin@test.de" }, correlationId: "c-supplier" }, { supplierId: "sup-iso", action: "product.import", result: "dry_run", correlationId: "c-supplier" })`,
    action: "product.import",
    result: "dry_run",
    correlation: "c-supplier",
  },
  {
    key: "admin",
    file: "./server/lib/operations/adminActionAudit.js",
    exports: ["AUDIT_ACTIONS", "recordAdminAction", "recordBlockedAdminAction"],
    constants: `mod.AUDIT_ACTIONS && mod.AUDIT_ACTIONS.ADMIN_CHANGE === "admin.change" && mod.AUDIT_ACTIONS.PRODUCT_IMPORT === "product.import"`,
    call: `mod.recordAdminAction({ adminUser: { email: "admin@test.de" }, correlationId: "c-admin" }, { action: "admin.change", resource: "operations_audit", resourceId: "list", result: "success" })`,
    action: "admin.change",
    result: "success",
    correlation: "c-admin",
  },
  {
    key: "release",
    file: "./server/lib/release/releaseAudit.js",
    exports: ["recordReleaseAction"],
    call: `mod.recordReleaseAction({ adminUser: { email: "admin@test.de" }, correlationId: "c-release" }, { action: "admin.change", result: "dry_run", dryRun: true })`,
    action: "admin.change",
    result: "dry_run",
    correlation: "c-release",
  },
  {
    key: "final",
    file: "./server/lib/release/finalProductionHardeningAudit.js",
    exports: ["listRecentFinalHardeningAudit", "recordFinalHardeningAction"],
    call: `mod.recordFinalHardeningAction({ adminUser: { email: "admin@test.de" }, correlationId: "c-final" }, { action: "admin.change", result: "dry_run", dryRun: true })`,
    action: "admin.change",
    result: "dry_run",
    correlation: "c-final",
  },
  {
    key: "customer",
    file: "./server/lib/customer/customerExperienceAudit.js",
    exports: ["CUSTOMER_AUDIT_ACTIONS", "recordCustomerAction"],
    constants: `mod.CUSTOMER_AUDIT_ACTIONS && mod.CUSTOMER_AUDIT_ACTIONS.CUSTOMER_REGISTER === "customer.register"`,
    call: `mod.recordCustomerAction({ customerSession: { customerId: "cust-1" }, correlationId: "c-customer" }, { action: "customer.register", resource: "customer", resourceId: "cust-1", result: "success" })`,
    action: "customer.register",
    result: "success",
    correlation: "c-customer",
  },
];

function sha256(file) {
  return createHash("sha256").update(readFileSync(file)).digest("hex");
}

function snapshot() {
  const catalog = statSync(CATALOG, { bigint: true });
  const safety = statSync(SAFETY_COPY, { bigint: true });
  const baseline = statSync(BASELINE, { bigint: true });
  return {
    hash: sha256(CATALOG),
    size: catalog.size.toString(),
    mtimeNs: catalog.mtimeNs.toString(),
    safety: sha256(SAFETY_COPY),
    safetySize: safety.size.toString(),
    safetyMtimeNs: safety.mtimeNs.toString(),
    baseline: sha256(BASELINE),
    baselineSize: baseline.size.toString(),
    baselineMtimeNs: baseline.mtimeNs.toString(),
  };
}

function childEnv() {
  return {
    PATH: process.env.PATH,
    HOME: process.env.HOME,
    BUZZARD_SALES_ENABLED: "0",
    REAL_SUPPLIER_LIVE_IMPORT: "0",
  };
}

function runChild(source) {
  return execFileSync(process.execPath, ["-e", source], {
    cwd: REPO,
    env: childEnv(),
    encoding: "utf8",
  });
}

function isolateSource(spec, dbPath) {
  return `
    const fs = require("fs");
    const dbPath = ${JSON.stringify(dbPath)};
    process.env.BUZZARD_DB_PATH = dbPath;
    process.env.BUZZARD_SALES_ENABLED = "0";
    process.env.REAL_SUPPLIER_LIVE_IMPORT = "0";
    const mod = require(${JSON.stringify(spec.file)});
    const cache = Object.keys(require.cache);
    const db = cache.some((key) => key.endsWith("/server/lib/db.js"));
    const audit = cache.some((key) => key.endsWith("/server/lib/operations/operationsAudit.js"));
    const exportsOk = JSON.stringify(Object.keys(mod).sort()) === ${JSON.stringify(JSON.stringify([...spec.exports].sort()))};
    const constantsOk = ${spec.constants || "true"};
    if (db || audit || fs.existsSync(dbPath) || !exportsOk || !constantsOk) {
      console.log(JSON.stringify({ db, audit, created: fs.existsSync(dbPath), exports: Object.keys(mod).sort(), constantsOk }));
      process.exit(2);
    }
    console.log("isolated");
  `;
}

function persistSource(spec, dbPath) {
  return `
    const fs = require("fs");
    const dbPath = ${JSON.stringify(dbPath)};
    for (const suffix of ["", "-wal", "-shm"]) { try { fs.rmSync(dbPath + suffix); } catch {} }
    process.env.BUZZARD_DB_PATH = dbPath;
    process.env.BUZZARD_SALES_ENABLED = "0";
    process.env.REAL_SUPPLIER_LIVE_IMPORT = "0";
    require("./server/lib/db").initializeDatabase();
    const mod = require(${JSON.stringify(spec.file)});
    const recorded = ${spec.call};
    if (!recorded || typeof recorded.then === "function") process.exit(6);
    if (recorded.action !== ${JSON.stringify(spec.action)} || recorded.result !== ${JSON.stringify(spec.result)}) process.exit(7);
    const rows = require("./server/lib/operations/operationsAudit").findByCorrelationId(${JSON.stringify(spec.correlation)});
    for (const suffix of ["", "-wal", "-shm"]) { try { fs.rmSync(dbPath + suffix); } catch {} }
    const stored = rows.some((row) => row.action === ${JSON.stringify(spec.action)} && row.result === ${JSON.stringify(spec.result)} && row.correlationId === ${JSON.stringify(spec.correlation)});
    if (!stored) process.exit(8);
    console.log("persisted");
  `;
}

function failSource(spec, dbPath) {
  return `
    const fs = require("fs");
    const dbPath = ${JSON.stringify(dbPath)};
    process.env.BUZZARD_DB_PATH = dbPath;
    process.env.BUZZARD_SALES_ENABLED = "0";
    process.env.REAL_SUPPLIER_LIVE_IMPORT = "0";
    const mod = require(${JSON.stringify(spec.file)});
    try {
      const recorded = ${spec.call};
      console.log("unexpected-success " + JSON.stringify(recorded));
      process.exit(2);
    } catch (error) {
      if (fs.existsSync(dbPath)) process.exit(3);
      if (error.code !== "DB_NOT_INITIALIZED") {
        console.error(error && error.stack ? error.stack : error);
        process.exit(4);
      }
      console.log("fail-closed");
    }
  `;
}

describe("operations audit wrapper import isolation", () => {
  const before = snapshot();

  it("keeps the production catalog and November baseline untouched before the checks", () => {
    expect(before.hash).toBe(EXPECTED_HASH);
    expect(before.size).toBe("1753088");
    expect(before.mtimeNs).toBe("1796414300484861592");
    expect(before.safety).toBe(EXPECTED_HASH);
    expect(before.safetySize).toBe("1753088");
    expect(before.safetyMtimeNs).toBe("1796458878519553567");
    expect(before.baseline).toBe(BASELINE_HASH);
    expect(before.baselineMtimeNs).toBe("1795273930124641262");
    expect(readFileSync(BASELINE, "utf8")).toContain(NOVEMBER_CATALOG_HASH);
    expect(CATALOG.startsWith("/tmp/")).toBe(false);
  });

  for (const spec of CASES) {
    it(`${spec.key} imports without the database and still records or refuses`, () => {
      const stamp = `${process.pid}-${Date.now()}-${spec.key}`;
      const missing = `/tmp/buzzard-audit-iso-${stamp}.sqlite`;
      const writable = `/tmp/buzzard-audit-write-${stamp}.sqlite`;
      const absent = `/tmp/buzzard-audit-missing-${stamp}/absent.sqlite`;
      expect(missing.startsWith("/tmp/")).toBe(true);
      expect(writable.startsWith("/tmp/")).toBe(true);
      expect(absent.includes("buzzard.db")).toBe(false);
      expect(existsSync(missing)).toBe(false);

      expect(runChild(isolateSource(spec, missing)).trim()).toBe("isolated");
      expect(existsSync(missing)).toBe(false);

      try {
        expect(runChild(persistSource(spec, writable)).trim()).toBe("persisted");
      } finally {
        for (const suffix of ["", "-wal", "-shm"]) {
          rmSync(writable + suffix, { force: true });
        }
      }
      expect(existsSync(writable)).toBe(false);

      expect(runChild(failSource(spec, absent)).trim()).toBe("fail-closed");
      expect(existsSync(absent)).toBe(false);

      const after = snapshot();
      expect(after).toEqual(before);
    });
  }
});
