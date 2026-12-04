import { describe, it, expect } from "vitest";
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const require = createRequire(import.meta.url);
const Database = require("better-sqlite3");
const { assertExplanationBoundary } = require("../lib/pim/isolatedSuggestionExplanation.js");
const { assertChangeBoundary } = require("../lib/pim/isolatedSuggestionChange.js");

const catalogPath = path.resolve("server/data/buzzard.db");
const reviewQueuePath = path.resolve("server/data/ai-review-queue.json");
const probePath = path.resolve("server/__tests__/fixtures/phase15ExplanationProbe.cjs");

describe("Phase 15.1 explanation boundary", () => {
  it("loads without a database module and leaves the live catalog unchanged", () => {
    const source = readFileSync(path.resolve("server/lib/pim/isolatedSuggestionExplanation.js"), "utf8");
    expect(source).toContain("isolatedSuggestionChange");
    expect(source).not.toContain("server/lib/db");
    expect(source).not.toContain("productCore");
    expect(source).not.toContain("productCatalogPublish");
    expect(source).not.toContain("productStagingService");
    expect(source).not.toContain("importPipeline");
    expect(source).not.toContain("pimCatalog");
    expect(source).not.toContain("productCatalogPim");
    expect(source).not.toContain("productStore");
    expect(source).not.toContain("productIdentifiers");
    expect(source).not.toContain("productDuplicateDetector");
    expect(source).not.toContain("productAi");
    expect(source).not.toContain("isolatedOfferSchema");
    expect(source).not.toContain("sandboxPimOfferFlow");
    expect(source).not.toContain("better-sqlite3");
    expect(source).not.toContain("isolatedSuggestionReview");
    expect(source).not.toContain("projectApprovedText");
    expect(source).not.toContain("writeFile");
    expect(source).not.toMatch(/\bfetch\s*\(/);
    expect(source).toContain("function assertExplanationBoundary");
    expect(source).not.toContain("function explainFieldChange");
    expect(source).not.toContain("function explainChange");

    const before = createHash("sha256").update(readFileSync(catalogPath)).digest("hex");
    const child = spawnSync(process.execPath, [probePath], { encoding: "utf8" });
    expect(child.status).toBe(0);
    expect(JSON.parse(child.stdout.trim())).toEqual({
      subphase: "15.1",
      explained: false,
      recordCreated: false,
      catalogWrite: false,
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

  it("refuses a live catalog path and does not explain a field", () => {
    expect(() => assertExplanationBoundary({
      catalogPath: "server/data/buzzard.db",
    })).toThrow("Live catalog path is refused");
    expect(() => assertExplanationBoundary({
      dbPath: "/workspace/server/data/buzzard.db",
    })).toThrow("Live catalog path is refused");
    expect(() => assertExplanationBoundary({ liveCatalog: true })).toThrow("Live catalog path is refused");
    expect(() => assertExplanationBoundary("buzzard.db")).toThrow("Live catalog path is refused");

    const allowed = assertExplanationBoundary({ catalogPath: ":memory:" });
    expect(allowed).toEqual({
      subphase: "15.1",
      isolated: true,
      explained: false,
      recordCreated: false,
      catalogWrite: false,
      liveCatalogWrites: false,
    });
    expect(assertExplanationBoundary({})).toEqual(allowed);
    expect(assertExplanationBoundary({
      reviews: [{ state: "approved", suggestion: { field: "title", value: "Brake pad" } }],
    })).toEqual(allowed);
    expect(existsSync(reviewQueuePath)).toBe(false);

    expect(() => assertChangeBoundary({
      catalogPath: "server/data/buzzard.db",
    })).toThrow("Live catalog path is refused");
    expect(assertChangeBoundary({})).toEqual({
      subphase: "14.1",
      isolated: true,
      compared: false,
      recordCreated: false,
      catalogWrite: false,
      liveCatalogWrites: false,
    });
  });
});
