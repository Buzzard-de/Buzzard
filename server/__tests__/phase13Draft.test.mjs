import { describe, it, expect } from "vitest";
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const require = createRequire(import.meta.url);
const Database = require("better-sqlite3");
const { assertDraftBoundary } = require("../lib/pim/isolatedSuggestionDraft.js");
const { assertPreviewBoundary } = require("../lib/pim/isolatedSuggestionPreview.js");

const catalogPath = path.resolve("server/data/buzzard.db");
const reviewQueuePath = path.resolve("server/data/ai-review-queue.json");
const probePath = path.resolve("server/__tests__/fixtures/phase13DraftProbe.cjs");

describe("Phase 13.1 draft boundary", () => {
  it("loads without a database module and leaves the live catalog unchanged", () => {
    const source = readFileSync(path.resolve("server/lib/pim/isolatedSuggestionDraft.js"), "utf8");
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
    expect(source).not.toContain("writeFile");
    expect(source).not.toMatch(/\bfetch\s*\(/);
    expect(source).not.toContain("draftFromPreview");
    expect(source).not.toContain("draftIntoCopy");

    const before = createHash("sha256").update(readFileSync(catalogPath)).digest("hex");
    const child = spawnSync(process.execPath, [probePath], { encoding: "utf8" });
    expect(child.status).toBe(0);
    expect(JSON.parse(child.stdout.trim())).toEqual({
      subphase: "13.1",
      textCopied: false,
      draftWritten: false,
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

  it("refuses a live catalog path and does not copy preview text", () => {
    expect(() => assertDraftBoundary({
      catalogPath: "server/data/buzzard.db",
    })).toThrow("Live catalog path is refused");
    expect(() => assertDraftBoundary({
      dbPath: "/workspace/server/data/buzzard.db",
    })).toThrow("Live catalog path is refused");
    expect(() => assertDraftBoundary({ liveCatalog: true })).toThrow("Live catalog path is refused");
    expect(() => assertDraftBoundary("buzzard.db")).toThrow("Live catalog path is refused");

    const allowed = assertDraftBoundary({ catalogPath: ":memory:" });
    expect(allowed).toEqual({
      subphase: "13.1",
      isolated: true,
      textCopied: false,
      draftWritten: false,
      catalogWrite: false,
      liveCatalogWrites: false,
    });
    expect(assertDraftBoundary({})).toEqual(allowed);
    expect(existsSync(reviewQueuePath)).toBe(false);

    expect(() => assertPreviewBoundary({
      catalogPath: "server/data/buzzard.db",
    })).toThrow("Live catalog path is refused");
    expect(assertPreviewBoundary({})).toEqual({
      subphase: "12.1",
      isolated: true,
      textCopied: false,
      previewWritten: false,
      catalogWrite: false,
      liveCatalogWrites: false,
    });
  });
});
