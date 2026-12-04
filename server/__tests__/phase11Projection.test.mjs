import { describe, it, expect } from "vitest";
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const require = createRequire(import.meta.url);
const Database = require("better-sqlite3");
const { assertProjectionBoundary } = require("../lib/pim/isolatedSuggestionProjection.js");

const catalogPath = path.resolve("server/data/buzzard.db");
const reviewQueuePath = path.resolve("server/data/ai-review-queue.json");
const probePath = path.resolve("server/__tests__/fixtures/phase11ProjectionProbe.cjs");

describe("Phase 11.1 projection boundary", () => {
  it("loads without a database module and leaves the live catalog unchanged", () => {
    const source = readFileSync(path.resolve("server/lib/pim/isolatedSuggestionProjection.js"), "utf8");
    expect(source).not.toContain("server/lib/db");
    expect(source).not.toContain("productIdentifiers");
    expect(source).not.toContain("productDuplicateDetector");
    expect(source).not.toContain("enqueueReview");
    expect(source).not.toContain("productCore");
    expect(source).not.toContain("writeFile");
    expect(source).not.toMatch(/\bfetch\s*\(/);
    expect(readFileSync(path.resolve("server/lib/pim/isolatedProductIntelligence.js"), "utf8")).not.toMatch(/require\s*\(/);

    const before = createHash("sha256").update(readFileSync(catalogPath)).digest("hex");
    const child = spawnSync(process.execPath, [probePath], { encoding: "utf8" });
    expect(child.status).toBe(0);
    expect(JSON.parse(child.stdout.trim())).toEqual({
      subphase: "11.1",
      textCopied: false,
      hits: [],
    });
    expect(createHash("sha256").update(readFileSync(catalogPath)).digest("hex")).toBe(before);
    expect(existsSync(reviewQueuePath)).toBe(false);
    const db = new Database(catalogPath, { readonly: true, fileMustExist: true });
    const sandboxTables = ["supplier_offers", "market_prices", "vat_overrides", "sandbox_offer_revisions"]
      .filter((name) => db.prepare(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?"
      ).get(name));
    expect(sandboxTables).toEqual([]);
    expect(db.prepare("SELECT COUNT(*) AS n FROM pim_core_products").get().n).toBe(1);
    expect(db.prepare("SELECT COUNT(*) AS n FROM products").get().n).toBe(26);
    db.close();
  });

  it("refuses a live catalog path and does not copy suggestion text", () => {
    expect(() => assertProjectionBoundary({
      catalogPath: "server/data/buzzard.db",
    })).toThrow("Live catalog path is refused");
    expect(() => assertProjectionBoundary({
      dbPath: "/workspace/server/data/buzzard.db",
    })).toThrow("Live catalog path is refused");
    expect(() => assertProjectionBoundary({ liveCatalog: true })).toThrow("Live catalog path is refused");
    expect(() => assertProjectionBoundary("buzzard.db")).toThrow("Live catalog path is refused");

    const allowed = assertProjectionBoundary({ catalogPath: "/tmp/phase11-disposable.db" });
    expect(allowed).toEqual({
      subphase: "11.1",
      isolated: true,
      textCopied: false,
      catalogWrite: false,
      liveCatalogWrites: false,
    });
    expect(assertProjectionBoundary({})).toEqual(allowed);
  });
});
