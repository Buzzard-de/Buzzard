import { createHash } from "node:crypto";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import { createSyntheticCatalog, productionCatalogPath } from "./support/syntheticCatalog.mjs";

const require = createRequire(import.meta.url);
const REPO = path.resolve(new URL("../..", import.meta.url).pathname);
const CATALOG = productionCatalogPath();
const BASELINE = path.join(
  REPO,
  "artifacts",
  "buzzard-security-admin-final-sprint-checkpoint-2026-11-18",
  "baseline-hashes.json"
);
const synthetic = createSyntheticCatalog();

function sha256(file) {
  return createHash("sha256").update(readFileSync(file)).digest("hex");
}

describe("db.js import isolation", () => {
  it("does not open or migrate the production catalog, and initializes only an isolated temp database", () => {
    process.env.BUZZARD_SALES_ENABLED = "0";
    process.env.REAL_SUPPLIER_LIVE_IMPORT = "0";
    const before = {
      catalogHash: synthetic.hash,
      baselineHash: sha256(BASELINE),
    };
    expect(synthetic.assertUnchanged()).toBe(true);
    expect(CATALOG.startsWith("/tmp/")).toBe(false);
    expect(CATALOG.endsWith(`${path.sep}server${path.sep}data${path.sep}buzzard.db`)).toBe(true);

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
    expect(synthetic.assertUnchanged()).toBe(true);
    expect(synthetic.hash).toBe(before.catalogHash);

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

      expect(synthetic.assertUnchanged()).toBe(true);
      expect(synthetic.hash).toBe(before.catalogHash);
      expect(sha256(BASELINE)).toBe(before.baselineHash);
    } finally {
      for (const suffix of ["", "-wal", "-shm"]) rmSync(`${isolated}${suffix}`, { force: true });
      delete process.env.BUZZARD_DB_PATH;
    }
  });
});
