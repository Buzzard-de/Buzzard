import { createHash } from "node:crypto";
import { existsSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const REPO = path.resolve(new URL("../..", import.meta.url).pathname);
const CATALOG = path.join(REPO, "server", "data", "buzzard.db");
const SAFETY_COPY =
  "/home/ubuntu/buzzard-catalog-safety/buzzard.db.safety-copy-2026-12-05-111b338cbdf7b95b0fc388e34d477ec1fe98dc0e72fb09900c14228b2e6a05c8";
const BASELINE = path.join(
  REPO,
  "artifacts",
  "buzzard-security-admin-final-sprint-checkpoint-2026-11-18",
  "baseline-hashes.json"
);
const EXPECTED_HASH = "111b338cbdf7b95b0fc388e34d477ec1fe98dc0e72fb09900c14228b2e6a05c8";
const EXPECTED_SIZE = 1753088;

function sha256(file) {
  return createHash("sha256").update(readFileSync(file)).digest("hex");
}

describe("db.js import isolation", () => {
  it("does not open or migrate the production catalog, and initializes only an isolated temp database", () => {
    process.env.BUZZARD_SALES_ENABLED = "0";
    process.env.REAL_SUPPLIER_LIVE_IMPORT = "0";
    const before = {
      catalogHash: sha256(CATALOG),
      catalogSize: statSync(CATALOG).size,
      catalogMtime: statSync(CATALOG).mtimeMs,
      safetyHash: sha256(SAFETY_COPY),
      safetySize: statSync(SAFETY_COPY).size,
      baselineHash: sha256(BASELINE),
    };
    expect(before.catalogHash).toBe(EXPECTED_HASH);
    expect(before.catalogSize).toBe(EXPECTED_SIZE);
    expect(before.safetyHash).toBe(EXPECTED_HASH);
    expect(before.safetySize).toBe(EXPECTED_SIZE);

    process.env.BUZZARD_DB_PATH = CATALOG;
    const dbModule = require("../lib/db.js");
    expect(() => dbModule.initializeDatabase()).toThrow(/PRODUCTION_DB_INIT_BLOCKED/);
    expect(() => dbModule.initializeDatabase({ startup: true })).toThrow(/PRODUCTION_DB_INIT_BLOCKED/);
    delete process.env.BUZZARD_DB_PATH;

    const { resolveDbPath } = require("../lib/dbPaths.js");
    const vitestDefault = resolveDbPath();
    expect(vitestDefault.startsWith("/tmp/buzzard-test-sqlite/buzzard-test-")).toBe(true);
    expect(path.resolve(vitestDefault)).not.toBe(path.resolve(CATALOG));

    const isolated = path.join(tmpdir(), `buzzard-batch21-${process.pid}-${Date.now()}.sqlite`);
    process.env.BUZZARD_DB_PATH = isolated;
    expect(existsSync(isolated)).toBe(false);

    require("../lib/commerce/goLiveApproval.js");
    require("../lib/pim/productionSafetyGate.js");
    require("../lib/supplier/supplierSafetyGate.js");
    const { db } = dbModule;
    expect(existsSync(isolated)).toBe(false);
    expect(sha256(CATALOG)).toBe(before.catalogHash);
    expect(statSync(CATALOG).size).toBe(before.catalogSize);
    expect(statSync(CATALOG).mtimeMs).toBe(before.catalogMtime);

    try {
      dbModule.initializeDatabase();
      expect(existsSync(isolated)).toBe(true);
      expect(dbModule.dbPath).toBe(path.resolve(isolated));
      const products = db.prepare("SELECT COUNT(*) n FROM products").get().n;
      const categories = db.prepare("SELECT COUNT(*) n FROM categories").get().n;
      expect(products).toBe(6);
      expect(categories).toBe(8);
      dbModule.initializeDatabase();
      expect(db.prepare("SELECT COUNT(*) n FROM products").get().n).toBe(6);

      expect(sha256(CATALOG)).toBe(before.catalogHash);
      expect(statSync(CATALOG).size).toBe(before.catalogSize);
      expect(statSync(CATALOG).mtimeMs).toBe(before.catalogMtime);
      expect(sha256(SAFETY_COPY)).toBe(before.safetyHash);
      expect(statSync(SAFETY_COPY).size).toBe(before.safetySize);
      expect(sha256(BASELINE)).toBe(before.baselineHash);
    } finally {
      for (const suffix of ["", "-wal", "-shm"]) rmSync(`${isolated}${suffix}`, { force: true });
      delete process.env.BUZZARD_DB_PATH;
    }
  });
});
