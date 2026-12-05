import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { freshServerLib } from "./support/freshServerLib.mjs";
import { createSyntheticCatalog, productionCatalogPath } from "./support/syntheticCatalog.mjs";

const repoRoot = fileURLToPath(new URL("../..", import.meta.url));
const repoData = path.join(repoRoot, "data");
const tmp = os.tmpdir() + path.sep;

function hashOfCatalogFiles() {
  const hash = createHash("sha256");
  for (const name of readdirSync(repoData).sort()) {
    if (!name.endsWith(".json")) continue;
    hash.update(name).update(readFileSync(path.join(repoData, name)));
  }
  return hash.digest("hex");
}

let lib;
afterEach(() => {
  lib?.restore();
  lib = null;
});

describe("catalog files the API rewrites", () => {
  it("are working copies outside the checkout in an automated test process", () => {
    lib = freshServerLib({ BUZZARD_CATALOG_DIR: undefined });
    const { runtimeCatalogFile, getRuntimeCatalogInfo, RUNTIME_CATALOG_FILES } = lib.load("catalogFiles.js");
    expect(getRuntimeCatalogInfo().mode).toBe("test_isolated");
    for (const name of RUNTIME_CATALOG_FILES) {
      const file = runtimeCatalogFile(name);
      expect(file.startsWith(tmp), file).toBe(true);
      expect(readFileSync(file, "utf8")).toBe(readFileSync(path.join(repoData, name), "utf8"));
    }
  });

  it("leave the checkout untouched when suppliers, products, SEO data and visibility are changed", () => {
    lib = freshServerLib({ BUZZARD_CATALOG_DIR: undefined });
    const before = hashOfCatalogFiles();

    const suppliers = lib.load("supplierStore.js");
    suppliers.upsertSupplier({ supplier_id: "SYN-ISOLATION", name: "Synthetic supplier" });
    suppliers.writeMappings([]);
    expect(suppliers.getSupplier("SYN-ISOLATION")?.name).toBe("Synthetic supplier");

    const visibility = lib.load("categoryVisibility.js");
    visibility.setCategoryStatus("cat-synthetic", "DRAFT", { updatedBy: "synthetic@unit.buzzard.test" });
    expect(visibility.getCategoryStatus("cat-synthetic").status).toBe("DRAFT");

    const products = lib.load("productStore.js");
    products.upsertProduct({ id: "syn-isolation", sku: "SYN-ISOLATION-1", title: "Synthetic" }, { actorId: "isolation-test@example.invalid", actorType: "HUMAN" });
    expect(products.getProductById("syn-isolation")?.sku).toBe("SYN-ISOLATION-1");
    products.deleteProduct("syn-isolation");

    const seo = lib.load("seoStore.js");
    seo.upsertOverride("products", "syn-isolation", { title: "Synthetic" });
    expect(seo.loadOverrides().products["syn-isolation"].title).toBe("Synthetic");

    expect(hashOfCatalogFiles()).toBe(before);
    expect(readFileSync(path.join(repoData, "buzzard_suppliers.json"), "utf8")).not.toContain("SYN-ISOLATION");
  });

  it("keeps one working copy for the whole process, also when the module is loaded again", () => {
    lib = freshServerLib({ BUZZARD_CATALOG_DIR: undefined });
    lib.load("supplierStore.js").upsertSupplier({ supplier_id: "SYN-RELOAD", name: "Synthetic supplier" });
    lib.restore();
    lib = freshServerLib({ BUZZARD_CATALOG_DIR: undefined });
    expect(lib.load("supplierStore.js").getSupplier("SYN-RELOAD")?.name).toBe("Synthetic supplier");
  });

  it("uses BUZZARD_CATALOG_DIR and keeps what is already there", () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), "buzzard-catalog-"));
    writeFileSync(path.join(dir, "buzzard_seo_overrides.json"), '{"kept":true}');
    lib = freshServerLib({ BUZZARD_CATALOG_DIR: dir });
    const { runtimeCatalogFile, getRuntimeCatalogInfo } = lib.load("catalogFiles.js");
    expect(getRuntimeCatalogInfo()).toEqual({ dir, mode: "custom_path" });
    expect(readFileSync(runtimeCatalogFile("buzzard_seo_overrides.json"), "utf8")).toBe('{"kept":true}');
    const suppliers = runtimeCatalogFile("buzzard_suppliers.json");
    expect(suppliers).toBe(path.join(dir, "buzzard_suppliers.json"));
    expect(readFileSync(suppliers, "utf8")).toBe(readFileSync(path.join(repoData, "buzzard_suppliers.json"), "utf8"));
    expect(readdirSync(dir).filter((name) => name.endsWith(".tmp"))).toEqual([]);
  });

  it("refuses names that are not runtime catalog files", () => {
    lib = freshServerLib({});
    const { runtimeCatalogFile } = lib.load("catalogFiles.js");
    for (const name of ["../server/data/admin-users.json", "buzzard_categories.json", "", "/etc/passwd"]) {
      expect(() => runtimeCatalogFile(name), name).toThrow(/not a runtime catalog file/);
    }
  });

  it("uses data/ itself outside tests when nothing is configured", () => {
    const script =
      'const c = require("./server/lib/catalogFiles"); process.stdout.write(JSON.stringify({ info: c.getRuntimeCatalogInfo(), file: c.runtimeCatalogFile("buzzard_suppliers.json") }));';
    const env = { ...process.env };
    for (const name of ["VITEST", "VITEST_POOL_ID", "VITEST_WORKER_ID", "BUZZARD_CATALOG_DIR"]) delete env[name];
    const out = JSON.parse(execFileSync(process.execPath, ["-e", script], { cwd: repoRoot, env, encoding: "utf8" }));
    expect(out.info).toEqual({ dir: repoData.replace(/[\\/]$/, ""), mode: "repository" });
    expect(out.file).toBe(path.join(repoData, "buzzard_suppliers.json"));
  });
});

describe("where an automated test process keeps its data", () => {
  it("is never the checkout: admin stores, database, backups and catalog copies are below the temp directory", () => {
    lib = freshServerLib({
      BUZZARD_DATA_DIR: undefined,
      BUZZARD_DB_PATH: undefined,
      BUZZARD_BACKUP_DIR: undefined,
      BUZZARD_CATALOG_DIR: undefined,
    });
    const places = {
      data: lib.load("dataDir.js").resolveDataDir(),
      database: lib.load("dbPaths.js").resolveDbPath(),
      backups: lib.load("dbPaths.js").resolveBackupDir(),
      catalog: lib.load("catalogFiles.js").getRuntimeCatalogInfo().dir,
    };
    for (const [name, place] of Object.entries(places)) {
      expect(place.startsWith(tmp), `${name}: ${place}`).toBe(true);
      expect(place.startsWith(repoRoot), `${name}: ${place}`).toBe(false);
    }
  });

  // The live catalog path stays a string. The isolated contract is proved on a synthetic tree:
  // the visible directory hides the catalog, the catalog directory is read-only, and the
  // network namespace is loopback only. scripts/isolated/run.sh still does this for the real tree.
  it.runIf(process.env.BUZZARD_ISOLATED === "1")("an isolated run hides the real server/data and makes data/ read-only", () => {
    const catalog = createSyntheticCatalog();
    const root = mkdtempSync(path.join(os.tmpdir(), "buzzard-isolated-proof-"));
    const visible = path.join(root, "server-data");
    const catalogDir = path.join(root, "data");
    mkdirSync(visible);
    mkdirSync(catalogDir);
    writeFileSync(path.join(visible, ".buzzard-isolated"), "");
    writeFileSync(path.join(catalogDir, "note.json"), "{\"synthetic\":true}\n");
    const live = productionCatalogPath();
    try {
      const env = {
        PATH: process.env.PATH || "",
        HOME: process.env.HOME || "",
        LANG: process.env.LANG || "C",
        VITEST: "true",
        BUZZARD_ISOLATED: "1",
        BUZZARD_DB_PATH: catalog.path,
        BUZZARD_SALES_ENABLED: "0",
        ISOLATED_VISIBLE: visible,
        ISOLATED_CATALOG_DIR: catalogDir,
        ISOLATED_SYNTHETIC: catalog.path,
        ISOLATED_LIVE: live,
      };
      if (process.env.LD_PRELOAD) env.LD_PRELOAD = process.env.LD_PRELOAD;
      if (process.env.NODE_OPTIONS) env.NODE_OPTIONS = process.env.NODE_OPTIONS;
      const out = execFileSync(
        "unshare",
        ["--user", "--map-root-user", "--mount", "--net", "--", process.execPath, fileURLToPath(new URL("./support/isolatedContract.mjs", import.meta.url))],
        { cwd: repoRoot, encoding: "utf8", env },
      );
      const result = JSON.parse(out);
      expect(result.marker).toBe(true);
      expect(result.catalogHidden).toBe(true);
      expect(result.write).toBe("EROFS");
      expect(result.network).toBe("loopback-only");
      expect(result.liveClassified).toBe(true);
      expect(result.open).toBe("PRODUCTION_DB_OPEN_BLOCKED");
      expect(result.hash).toBe(catalog.hash);
      expect(catalog.assertUnchanged()).toBe(true);
    } finally {
      catalog.remove();
      rmSync(root, { recursive: true, force: true });
    }
  });
});
