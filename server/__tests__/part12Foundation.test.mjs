import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "../..");

describe("Part 12 P1 production hardening", () => {
  it("salesGuard module exists", async () => {
    const mod = await import("../lib/commerce/salesGuard.js");
    expect(typeof mod.assertSupplierOrderAllowed).toBe("function");
    expect(typeof mod.assertCommercialTransactionAllowed).toBe("function");
  });

  it("supplier orders blocked when SALES=0 — fulfillment pipeline", async () => {
    const fp = await import("../lib/fulfillmentPipeline.js");
    const result = fp.submitSupplierOrder({ id: "test" }, { active: true, auth_type: "none" });
    expect(result.ok).toBe(false);
    expect(result.blocked).toBe(true);
  });

  it("dbPaths centralizes database path", async () => {
    const dbPaths = await import("../lib/dbPaths.js");
    expect(dbPaths.resolveDbPath()).toMatch(/\.db$/);
    expect(dbPaths.resolveDbPath()).not.toBe(dbPaths.defaultDbPath);
    const info = dbPaths.getPersistenceInfo();
    expect(info.mode).toBeTruthy();
    expect(info.renderDisk.mountPath.startsWith("/var/data")).toBe(false);
    expect(info.renderDisk.mountPath.includes(`${path.sep}buzzard-test-sqlite${path.sep}render-disk-`)).toBe(true);
    expect(info.renderDisk.exists).toBe(true);
    expect(info.renderDisk.writable).toBe(true);
    expect(dbPaths.selectRenderDiskMount("/var/data", false)).toBe("/var/data");
    expect(dbPaths.getPersistenceInfo("/var/data/buzzard.db").persistent).toBe(true);
    expect(dbPaths.getPersistenceInfo("/var/data/buzzard.db").mode).toBe("render_persistent_disk");
    expect(dbPaths.getPersistenceInfo("/tmp/buzzard.db").persistent).toBe(false);
  });

  it("53-category taxonomy validates", async () => {
    const taxonomy = await import("../lib/taxonomyCanonical.js");
    const validation = taxonomy.validateCanonicalTaxonomy();
    expect(validation.ok).toBe(true);
    expect(validation.count).toBe(53);
  });

  it("Part 12 scripts wired in package.json", () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
    expect(pkg.scripts["test:part12"]).toBe("node scripts/part12-smoke.mjs");
    expect(pkg.scripts["backup:db"]).toBeTruthy();
    expect(pkg.scripts["restore:db"]).toBeTruthy();
  });

  it("go-live lock prevents sales activation", async () => {
    const goLive = await import("../lib/commerce/goLiveApproval.js");
    expect(goLive.PRODUCTION_SAFETY_LOCK).toBe(true);
    expect(goLive.canActivateSales().allowed).toBe(false);
  });
});
