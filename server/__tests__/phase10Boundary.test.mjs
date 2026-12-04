import { describe, it, expect } from "vitest";
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const require = createRequire(import.meta.url);
const Database = require("better-sqlite3");

const catalogPath = path.resolve("server/data/buzzard.db");
const reviewQueuePath = path.resolve("server/data/ai-review-queue.json");
const probePath = path.resolve("server/__tests__/fixtures/phase10BoundaryProbe.cjs");

function catalogSnapshot() {
  const hash = createHash("sha256").update(readFileSync(catalogPath)).digest("hex");
  const db = new Database(catalogPath, { readonly: true, fileMustExist: true });
  const sandboxTables = [
    "supplier_offers",
    "market_prices",
    "vat_overrides",
    "sandbox_offer_revisions",
  ].filter((name) => db.prepare(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?"
  ).get(name));
  const pim = db.prepare("SELECT COUNT(*) AS n FROM pim_core_products").get().n;
  const legacy = db.prepare("SELECT COUNT(*) AS n FROM products").get().n;
  db.close();
  return { hash, sandboxTables, pim, legacy };
}

describe("Phase 10.1 safety boundary", () => {
  it("does not load the live catalog, identifier checks, duplicate detector, or review queue", () => {
    const source = readFileSync(path.resolve("server/lib/pim/isolatedProductIntelligence.js"), "utf8");
    expect(source).not.toMatch(/require\s*\(/);

    const before = catalogSnapshot();
    const boundary = require("../lib/pim/isolatedProductIntelligence.js");
    expect(boundary.describeBoundary().isolated).toBe(true);
    const child = spawnSync(process.execPath, [probePath], { encoding: "utf8" });
    expect(child.status).toBe(0);
    const reported = JSON.parse(child.stdout.trim());
    expect(reported.isolated).toBe(true);
    expect(reported.hits).toEqual([]);
    const after = catalogSnapshot();
    expect(after).toEqual(before);
    expect(existsSync(reviewQueuePath)).toBe(false);
  });

  it("keeps the catalog at one PIM product and 26 legacy products, with no sandbox tables", () => {
    const snapshot = catalogSnapshot();
    const boundary = require("../lib/pim/isolatedProductIntelligence.js");
    expect(snapshot.pim).toBe(1);
    expect(snapshot.legacy).toBe(26);
    expect(snapshot.sandboxTables).toEqual([]);
    expect(boundary.describeBoundary()).toMatchObject({
      subphase: "10.1",
      isolated: true,
      liveCatalogWrites: false,
      reviewQueueWrites: false,
      modelCalls: false,
      orchestratorCalls: false,
      supplierConnections: false,
      salesChange: false,
    });
    expect(boundary.FORBIDDEN_LOADS).toEqual([
      "server/lib/db.js",
      "productIdentifiers.js",
      "productDuplicateDetector.js",
      "productAi.enqueueReview",
    ]);
    const foundation = readFileSync(path.resolve("server/lib/pim/productAiFoundation.js"), "utf8");
    for (const name of boundary.AI_CAPABILITIES) {
      expect(foundation).toContain(`"${name}"`);
    }
    expect(readFileSync(path.resolve("server/lib/salesMode.js"), "utf8")).toContain(
      'process.env.BUZZARD_SALES_ENABLED === "1"'
    );
  });
});
