import { describe, it, expect } from "vitest";
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const require = createRequire(import.meta.url);
const Database = require("better-sqlite3");
const { assertDraftBoundary, draftFromPreview, draftIntoCopy } = require("../lib/pim/isolatedSuggestionDraft.js");
const { assertPreviewBoundary, previewApprovedText } = require("../lib/pim/isolatedSuggestionPreview.js");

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
    expect(source).toContain("function draftFromPreview");
    expect(source).toContain("function draftIntoCopy");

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

describe("Phase 13.2 single draft row", () => {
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
    details: { note: "keep" },
  };

  function approvedTitle() {
    return previewApprovedText({
      suggestionId: "sug-title",
      state: "approved",
      task: "title_generation",
      suggestion: { field: "title", value: "Brake pad", missing: false },
    }, product, {});
  }

  it("overlays one preview field onto a deep copy and leaves commercial fields on the source", () => {
    const preview = approvedTitle();
    const beforeProduct = JSON.stringify(product);
    const beforePreview = JSON.stringify(preview);
    const result = draftFromPreview(preview, product, {});
    expect(result).not.toBe(product);
    expect(result).not.toBe(preview);
    expect(result.draft).not.toBe(product);
    expect(result.detached).toBe(true);
    expect(result.applied).toBe(false);
    expect(result.written).toBe(false);
    expect(result.published).toBe(false);
    expect(result.draft.id).toBe("p1");
    expect(result.draft.title).toBe("Brake pad");
    expect(result.draft.description).toBe("Old description");
    expect(result.draft.price).toBe(49);
    expect(result.draft.stock).toBe(3);
    expect(result.draft.ean).toBe("5012345678900");
    expect(result.draft.gtin).toBe("5012345678900");
    expect(result.draft.mpn).toBe("BP-1");
    expect(result.draft.brand).toBe("Bosch");
    expect(result.draft.supplierId).toBe("mock");
    expect(result.draft.supplierSku).toBe("A-1");
    expect(result.draft.details).toEqual({ note: "keep" });
    expect(result.draft.attributes).not.toBe(product.attributes);
    expect(result.draft.attributes[0]).not.toBe(product.attributes[0]);
    expect(result.draft.seo).not.toBe(product.seo);
    expect(result.draft.details).not.toBe(product.details);
    expect(JSON.stringify(product)).toBe(beforeProduct);
    expect(JSON.stringify(preview)).toBe(beforePreview);

    product.attributes[0].value = "blue";
    product.details.note = "changed";
    expect(result.draft.attributes[0].value).toBe("red");
    expect(result.draft.details.note).toBe("keep");
    product.attributes[0].value = "red";
    product.details.note = "keep";

    expect(() => {
      result.draft.title = "Changed";
    }).toThrow(TypeError);
    expect(() => {
      result.draft.attributes[0].value = "green";
    }).toThrow(TypeError);
    expect(product.title).toBe("Old title");
    expect(product.attributes[0].value).toBe("red");
    expect(result.draft.title).toBe("Brake pad");

    const priced = {
      detached: true,
      applied: false,
      written: false,
      preview: { id: "p1", title: "Brake pad", price: 1, ean: "999" },
    };
    const guarded = draftFromPreview(priced, product, {});
    expect(guarded.draft.price).toBe(49);
    expect(guarded.draft.ean).toBe("5012345678900");
    expect(guarded.draft.title).toBe("Brake pad");
  });

  it("rejects an invalid preview, a mismatched id, and a live catalog path", () => {
    const preview = approvedTitle();
    const beforeProduct = JSON.stringify(product);
    let partial;
    expect(() => {
      partial = draftFromPreview({
        detached: false,
        applied: false,
        written: false,
        preview: { id: "p1", title: "Brake pad" },
      }, product, {});
    }).toThrow("Invalid preview");
    expect(() => draftFromPreview({
      detached: true,
      applied: true,
      written: false,
      preview: { id: "p1", title: "Brake pad" },
    }, product, {})).toThrow("Invalid preview");
    expect(() => draftFromPreview({
      detached: true,
      applied: false,
      written: true,
      preview: { id: "p1", title: "Brake pad" },
    }, product, {})).toThrow("Invalid preview");
    expect(() => draftFromPreview(null, product, {})).toThrow("Invalid preview");
    expect(() => draftFromPreview(preview, null, {})).toThrow("Invalid source product");
    expect(() => draftFromPreview({
      detached: true,
      applied: false,
      written: false,
      preview: { id: "other", title: "Brake pad" },
    }, product, {})).toThrow("Preview id conflict");
    expect(partial).toBeUndefined();
    expect(() => draftFromPreview(preview, product, {
      catalogPath: "server/data/buzzard.db",
    })).toThrow("Live catalog path is refused");
    expect(JSON.stringify(product)).toBe(beforeProduct);
    expect(JSON.stringify(preview)).toBe(JSON.stringify(approvedTitle()));
  });
});

describe("Phase 13.3 list copy", () => {
  const product = {
    id: "p1",
    title: "Old title",
    description: "Old description",
    category: "Old",
    price: 49,
    stock: 3,
    ean: "5012345678900",
    gtin: "5012345678900",
    mpn: "BP-1",
    brand: "Bosch",
    supplierId: "mock",
    supplierSku: "A-1",
  };
  const other = { id: "p2", title: "Other", price: 10, stock: 1 };
  const preview = {
    detached: true,
    applied: false,
    written: false,
    preview: { id: "p1", title: "Brake pad" },
  };

  it("places the draft at the matching id and leaves the caller list unchanged", () => {
    const products = [other, product];
    const before = JSON.stringify(products);
    const built = draftFromPreview(preview, product, {});
    const first = draftIntoCopy(products, preview, product, {});
    const second = draftIntoCopy(products, preview, product, {});
    expect(first).toEqual(second);
    expect(first).not.toBe(second);
    expect(first).not.toBe(products);
    expect(first).toHaveLength(2);
    expect(first[0]).toBe(products[0]);
    expect(first[1]).not.toBe(products[1]);
    expect(first[1]).toEqual(built.draft);
    expect(first[1].id).toBe("p1");
    expect(first[1].title).toBe("Brake pad");
    expect(first[1].price).toBe(49);
    expect(first[1].stock).toBe(3);
    expect(first[1].ean).toBe("5012345678900");
    expect(first[0]).toEqual(other);
    expect(built.detached).toBe(true);
    expect(built.applied).toBe(false);
    expect(built.written).toBe(false);
    expect(built.published).toBe(false);
    expect(first[1].applied).toBeUndefined();
    expect(first[1].written).toBeUndefined();
    expect(first[1].published).toBeUndefined();
    expect(products).toHaveLength(2);
    expect(JSON.stringify(products)).toBe(before);
    expect(products[1].title).toBe("Old title");
    expect(products[0].title).toBe("Other");
  });

  it("returns no array when the id is missing, duplicated, or the draft is invalid", () => {
    const products = [other, product];
    const before = JSON.stringify(products);
    let partial;
    const missingProduct = { ...product, id: "missing" };
    expect(() => {
      partial = draftIntoCopy(products, {
        detached: true,
        applied: false,
        written: false,
        preview: { id: "missing", title: "Brake pad" },
      }, missingProduct, {});
    }).toThrow("Draft id is missing");
    expect(() => draftIntoCopy([product, { ...product }], preview, product, {})).toThrow("Draft id is ambiguous");
    expect(() => draftIntoCopy(products, {
      detached: true,
      applied: true,
      written: false,
      preview: { id: "p1", title: "Brake pad" },
    }, product, {})).toThrow("Invalid preview");
    expect(() => draftIntoCopy(products, {
      detached: true,
      applied: false,
      written: false,
      preview: { id: "other", title: "Brake pad" },
    }, product, {})).toThrow("Preview id conflict");
    expect(() => draftIntoCopy(null, preview, product, {})).toThrow("Invalid source list");
    expect(partial).toBeUndefined();
    expect(() => draftIntoCopy(products, preview, product, {
      catalogPath: "server/data/buzzard.db",
    })).toThrow("Live catalog path is refused");
    expect(products).toHaveLength(2);
    expect(JSON.stringify(products)).toBe(before);

    const single = draftFromPreview(preview, product, {});
    expect(single.draft.title).toBe("Brake pad");
    expect(single.draft.price).toBe(49);
    expect(single.draft.attributes).toBeUndefined();
    expect(product.title).toBe("Old title");

    const db = new Database(catalogPath, { readonly: true, fileMustExist: true });
    expect(db.prepare("SELECT COUNT(*) AS n FROM pim_core_products").get().n).toBe(1);
    expect(db.prepare("SELECT COUNT(*) AS n FROM products").get().n).toBe(26);
    db.close();
    expect(existsSync(reviewQueuePath)).toBe(false);
  });
});
