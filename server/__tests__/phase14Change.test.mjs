import { describe, it, expect } from "vitest";
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const require = createRequire(import.meta.url);
const Database = require("better-sqlite3");
const { assertChangeBoundary, describeDraftChange, describeListChange } = require("../lib/pim/isolatedSuggestionChange.js");
const { assertDraftBoundary, draftFromPreview, draftIntoCopy } = require("../lib/pim/isolatedSuggestionDraft.js");
const { previewApprovedText } = require("../lib/pim/isolatedSuggestionPreview.js");

const catalogPath = path.resolve("server/data/buzzard.db");
const reviewQueuePath = path.resolve("server/data/ai-review-queue.json");
const probePath = path.resolve("server/__tests__/fixtures/phase14ChangeProbe.cjs");

describe("Phase 14.1 change boundary", () => {
  it("loads without a database module and leaves the live catalog unchanged", () => {
    const source = readFileSync(path.resolve("server/lib/pim/isolatedSuggestionChange.js"), "utf8");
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
    expect(source).toContain("function describeDraftChange");
    expect(source).toContain("function describeListChange");

    const before = createHash("sha256").update(readFileSync(catalogPath)).digest("hex");
    const child = spawnSync(process.execPath, [probePath], { encoding: "utf8" });
    expect(child.status).toBe(0);
    expect(JSON.parse(child.stdout.trim())).toEqual({
      subphase: "14.1",
      compared: false,
      recordCreated: false,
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

  it("refuses a live catalog path and does not create a change record", () => {
    expect(() => assertChangeBoundary({
      catalogPath: "server/data/buzzard.db",
    })).toThrow("Live catalog path is refused");
    expect(() => assertChangeBoundary({
      dbPath: "/workspace/server/data/buzzard.db",
    })).toThrow("Live catalog path is refused");
    expect(() => assertChangeBoundary({ liveCatalog: true })).toThrow("Live catalog path is refused");
    expect(() => assertChangeBoundary("buzzard.db")).toThrow("Live catalog path is refused");

    const allowed = assertChangeBoundary({ catalogPath: ":memory:" });
    expect(allowed).toEqual({
      subphase: "14.1",
      isolated: true,
      compared: false,
      recordCreated: false,
      catalogWrite: false,
      liveCatalogWrites: false,
    });
    expect(assertChangeBoundary({})).toEqual(allowed);
    expect(existsSync(reviewQueuePath)).toBe(false);

    expect(() => assertDraftBoundary({
      catalogPath: "server/data/buzzard.db",
    })).toThrow("Live catalog path is refused");
    expect(assertDraftBoundary({})).toEqual({
      subphase: "13.1",
      isolated: true,
      textCopied: false,
      draftWritten: false,
      catalogWrite: false,
      liveCatalogWrites: false,
    });
  });
});

describe("Phase 14.2 single draft diff", () => {
  const product = {
    id: "p1",
    title: "Old title",
    description: "Old description",
    category: "Old",
    attributes: [{ name: "color", value: "red", unit: null }],
    seo: { slug: "old", metaTitle: "Old", metaDescription: "Old description" },
    price: 49,
    stock: 3,
    ean: "5012345678900",
    gtin: "5012345678900",
    mpn: "BP-1",
    brand: "Bosch",
    supplierId: "mock",
    supplierSku: "A-1",
  };

  function draftOf(row) {
    return {
      detached: true,
      applied: false,
      written: false,
      published: false,
      draft: row,
    };
  }

  it("lists only stored text that differs and omits unchanged fields", () => {
    const preview = previewApprovedText({
      suggestionId: "sug-title",
      state: "approved",
      task: "title_generation",
      suggestion: { field: "title", value: "Brake pad ", missing: false },
    }, product, {});
    const built = draftFromPreview(preview, product, {});
    const beforeProduct = JSON.stringify(product);
    const beforeDraft = JSON.stringify(built);
    const record = describeDraftChange(built, product, {});
    expect(record).not.toBe(product);
    expect(record).not.toBe(built);
    expect(record.detached).toBe(true);
    expect(record.applied).toBe(false);
    expect(record.written).toBe(false);
    expect(record.published).toBe(false);
    expect(record.changes).toEqual([
      { field: "title", before: "Old title", after: "Brake pad " },
    ]);
    expect(record.changes.map((change) => change.field)).not.toContain("description");
    expect(record.changes.map((change) => change.field)).not.toContain("price");
    expect(JSON.stringify(record)).not.toContain("49");
    expect(JSON.stringify(record)).not.toContain("5012345678900");
    expect(JSON.stringify(record)).not.toContain("Bosch");
    expect(JSON.stringify(record)).not.toContain("mock");
    expect(JSON.stringify(product)).toBe(beforeProduct);
    expect(JSON.stringify(built)).toBe(beforeDraft);
    expect(product.title).toBe("Old title");
    expect(built.draft.title).toBe("Brake pad ");

    const same = describeDraftChange(draftOf({ ...product, attributes: product.attributes, seo: product.seo }), product, {});
    expect(same).toBeNull();
  });

  it("refuses a protected-field change and returns no record", () => {
    const beforeProduct = JSON.stringify(product);
    const cases = [
      ["price", 50],
      ["stock", 4],
      ["ean", "4006381333931"],
      ["gtin", "4006381333931"],
      ["mpn", "BP-2"],
      ["brand", "Other"],
      ["supplierId", "other"],
      ["supplierSku", "B-2"],
    ];
    for (const [field, value] of cases) {
      let partial = "not-called";
      expect(() => {
        partial = describeDraftChange(draftOf({ ...product, title: "Brake pad", [field]: value }), product, {});
      }).toThrow(`Protected field changed: ${field}`);
      expect(partial).toBe("not-called");
    }
    expect(() => describeDraftChange(draftOf({ ...product, id: "other" }), product, {})).toThrow("Draft id conflict");
    expect(() => describeDraftChange({
      detached: false,
      applied: false,
      written: false,
      published: false,
      draft: { ...product },
    }, product, {})).toThrow("Invalid draft");
    expect(() => describeDraftChange({
      detached: true,
      applied: true,
      written: false,
      published: false,
      draft: { ...product },
    }, product, {})).toThrow("Invalid draft");
    expect(() => describeDraftChange(draftOf({ ...product, title: "Brake pad" }), product, {
      catalogPath: "server/data/buzzard.db",
    })).toThrow("Live catalog path is refused");
    expect(JSON.stringify(product)).toBe(beforeProduct);
  });
});

describe("Phase 14.3 list diff", () => {
  function row(id, title, extra = {}) {
    return {
      id,
      title,
      description: "Old description",
      category: "Old",
      attributes: [{ name: "color", value: "red", unit: null }],
      seo: { slug: "old", metaTitle: "Old", metaDescription: "Old description" },
      price: 49,
      stock: 3,
      ean: "5012345678900",
      gtin: "5012345678900",
      mpn: "BP-1",
      brand: "Bosch",
      supplierId: "mock",
      supplierSku: "A-1",
      ...extra,
    };
  }

  function catalog() {
    return [row("p1", "Old title"), row("p2", "Second title")];
  }

  it("reports one changed row by product id and index", () => {
    const source = catalog();
    const preview = previewApprovedText({
      suggestionId: "sug-title",
      state: "approved",
      task: "title_generation",
      suggestion: { field: "title", value: "Brake pad ", missing: false },
    }, source[1], {});
    const draft = draftIntoCopy(source, preview, source[1], {});
    const beforeSource = JSON.stringify(source);
    const beforeDraft = JSON.stringify(draft);
    const record = describeListChange(source, draft, {});
    const again = describeListChange(source, draft, {});
    expect(record).toEqual(again);
    expect(record).not.toBe(again);
    expect(record).toEqual({
      detached: true,
      applied: false,
      written: false,
      published: false,
      id: "p2",
      index: 1,
      changes: [{ field: "title", before: "Second title", after: "Brake pad " }],
    });
    expect(record.changes.map((change) => change.field)).not.toContain("description");
    expect(record.changes.map((change) => change.field)).not.toContain("price");
    expect(JSON.stringify(record)).not.toContain("49");
    expect(JSON.stringify(record)).not.toContain("Bosch");
    expect(source.length).toBe(2);
    expect(draft.length).toBe(2);
    expect(source[0].detached).toBeUndefined();
    expect(source[1].detached).toBeUndefined();
    expect(draft[1].detached).toBeUndefined();
    expect(JSON.stringify(source)).toBe(beforeSource);
    expect(JSON.stringify(draft)).toBe(beforeDraft);
    expect(describeListChange(catalog(), catalog(), {})).toBeNull();
  });

  it("rejects a second changed row, a bad list, and a protected field", () => {
    const source = catalog();
    const beforeSource = JSON.stringify(source);
    const two = catalog();
    two[0] = { ...two[0], title: "One" };
    two[1] = { ...two[1], title: "Two" };
    let partial = "not-called";
    expect(() => {
      partial = describeListChange(source, two, {});
    }).toThrow("Multiple rows changed");
    expect(partial).toBe("not-called");

    expect(() => describeListChange(source, source.slice(0, 1), {})).toThrow("List length mismatch");
    expect(() => describeListChange(null, source, {})).toThrow("Invalid list");
    expect(() => describeListChange([null], [row("p1", "Old title")], {})).toThrow("Invalid list");
    expect(() => describeListChange(
      [row("p1", "Old title"), row("p1", "Other")],
      [row("p1", "Old title"), row("p1", "Other")],
      {},
    )).toThrow("Duplicate id");
    expect(() => describeListChange(
      [row("p1", "Old title"), { ...row("p2", "Second title"), id: undefined }],
      [row("p1", "Old title"), { ...row("p2", "Second title"), id: undefined }],
      {},
    )).toThrow("Missing id");
    expect(() => describeListChange(source, [source[1], source[0]], {})).toThrow("Reordered id");

    const priced = catalog();
    priced[0] = { ...priced[0], title: "Brake pad" };
    priced[1] = { ...priced[1], price: 50 };
    partial = "not-called";
    expect(() => {
      partial = describeListChange(source, priced, {});
    }).toThrow("Protected field changed: price");
    expect(partial).toBe("not-called");

    const cases = [
      ["stock", 4],
      ["ean", "4006381333931"],
      ["gtin", "4006381333931"],
      ["mpn", "BP-2"],
      ["brand", "Other"],
      ["supplierId", "other"],
      ["supplierSku", "B-2"],
    ];
    for (const [field, value] of cases) {
      const next = catalog();
      next[1] = { ...next[1], [field]: value };
      partial = "not-called";
      expect(() => {
        partial = describeListChange(source, next, {});
      }).toThrow(`Protected field changed: ${field}`);
      expect(partial).toBe("not-called");
    }

    expect(() => describeListChange(source, catalog(), {
      catalogPath: "server/data/buzzard.db",
    })).toThrow("Live catalog path is refused");
    expect(() => describeListChange(source, catalog(), { liveCatalog: true })).toThrow(
      "Live catalog path is refused",
    );
    expect(JSON.stringify(source)).toBe(beforeSource);
    expect(source.length).toBe(2);
  });
});
