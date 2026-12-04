import { describe, it, expect } from "vitest";
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const require = createRequire(import.meta.url);
const Database = require("better-sqlite3");
const { assertPreviewBoundary, previewApprovedText, previewApprovedTexts } = require("../lib/pim/isolatedSuggestionPreview.js");
const { assertProjectionBoundary } = require("../lib/pim/isolatedSuggestionProjection.js");

const catalogPath = path.resolve("server/data/buzzard.db");
const reviewQueuePath = path.resolve("server/data/ai-review-queue.json");
const probePath = path.resolve("server/__tests__/fixtures/phase12PreviewProbe.cjs");

describe("Phase 12.1 preview boundary", () => {
  it("loads without a database module and leaves the live catalog unchanged", () => {
    const source = readFileSync(path.resolve("server/lib/pim/isolatedSuggestionPreview.js"), "utf8");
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
    expect(source).toContain("function previewApprovedText");
    expect(source).toContain("function previewApprovedTexts");

    const before = createHash("sha256").update(readFileSync(catalogPath)).digest("hex");
    const child = spawnSync(process.execPath, [probePath], { encoding: "utf8" });
    expect(child.status).toBe(0);
    expect(JSON.parse(child.stdout.trim())).toEqual({
      subphase: "12.1",
      textCopied: false,
      previewWritten: false,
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
    expect(() => assertPreviewBoundary({
      catalogPath: "server/data/buzzard.db",
    })).toThrow("Live catalog path is refused");
    expect(() => assertPreviewBoundary({
      dbPath: "/workspace/server/data/buzzard.db",
    })).toThrow("Live catalog path is refused");
    expect(() => assertPreviewBoundary({ liveCatalog: true })).toThrow("Live catalog path is refused");
    expect(() => assertPreviewBoundary("buzzard.db")).toThrow("Live catalog path is refused");

    const allowed = assertPreviewBoundary({ catalogPath: ":memory:" });
    expect(allowed).toEqual({
      subphase: "12.1",
      isolated: true,
      textCopied: false,
      previewWritten: false,
      catalogWrite: false,
      liveCatalogWrites: false,
    });
    expect(assertPreviewBoundary({})).toEqual(allowed);
    expect(existsSync(reviewQueuePath)).toBe(false);

    expect(() => assertProjectionBoundary({
      catalogPath: "server/data/buzzard.db",
    })).toThrow("Live catalog path is refused");
    expect(assertProjectionBoundary({})).toEqual({
      subphase: "11.1",
      isolated: true,
      textCopied: false,
      catalogWrite: false,
      liveCatalogWrites: false,
    });
  });
});

describe("Phase 12.2 single approved field", () => {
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
    extra: "not copied",
  };

  function review(state, task, suggestion) {
    return {
      suggestionId: `sug-${task}`,
      state,
      task,
      suggestion,
    };
  }

  it("copies one approved field onto a detached preview and leaves other text unchanged", () => {
    const beforeProduct = JSON.stringify(product);
    const approved = review("approved", "title_generation", {
      field: "title",
      value: "Brake pad",
      description: "Must not be copied from another field",
      price: 49,
      missing: false,
    });
    const beforeReview = JSON.stringify(approved);
    const copy = previewApprovedText(approved, product, {});
    expect(copy).not.toBe(product);
    expect(copy).not.toBe(approved);
    expect(copy.detached).toBe(true);
    expect(copy.applied).toBe(false);
    expect(copy.written).toBe(false);
    expect(copy.suggestionId).toBe("sug-title_generation");
    expect(copy.preview).toEqual({
      id: "p1",
      title: "Brake pad",
      description: "Old description",
      category: "Old",
      attributes: [{ name: "color", value: "red", unit: null }],
      seo: { slug: "old", metaTitle: "Old", metaDescription: "Old description" },
    });
    expect(Object.keys(copy.preview)).toEqual(["id", "title", "description", "category", "attributes", "seo"]);
    expect(copy.preview.attributes).not.toBe(product.attributes);
    expect(JSON.stringify(product)).toBe(beforeProduct);
    expect(JSON.stringify(approved)).toBe(beforeReview);
    expect(JSON.stringify(copy)).not.toContain("Must not be copied");
    expect(JSON.stringify(copy)).not.toContain("49");
    expect(JSON.stringify(copy)).not.toContain("5012345678900");
    expect(JSON.stringify(copy)).not.toContain("BP-1");
    expect(JSON.stringify(copy)).not.toContain("Bosch");
    expect(JSON.stringify(copy)).not.toContain("mock");
    expect(JSON.stringify(copy)).not.toContain("A-1");
    expect(JSON.stringify(copy)).not.toContain("not copied");
    expect(product.price).toBe(49);
    expect(product.stock).toBe(3);
    expect(product.ean).toBe("5012345678900");

    const pending = previewApprovedText(review("pending", "title_generation", {
      field: "title",
      value: "Brake pad",
      missing: false,
    }), product, {});
    const rejected = previewApprovedText(review("rejected", "description_generation", {
      field: "description",
      value: "Ceramic brake pad",
      missing: false,
    }), product, {});
    expect(pending.applied).toBe(false);
    expect(pending.written).toBe(false);
    expect(rejected.applied).toBe(false);
    expect(rejected.written).toBe(false);
    expect(pending.preview.title).toBe("Old title");
    expect(rejected.preview.description).toBe("Old description");
    expect(JSON.stringify(pending)).not.toContain("Brake pad");
    expect(JSON.stringify(rejected)).not.toContain("Ceramic brake pad");

    const description = previewApprovedText(review("approved", "description_generation", {
      field: "description",
      value: "Ceramic brake pad",
      missing: false,
    }), product, {});
    expect(description.preview.description).toBe("Ceramic brake pad");
    expect(description.preview.title).toBe("Old title");

    const category = previewApprovedText(review("approved", "category_suggestion", {
      field: "category",
      value: "Brakes",
      missing: false,
    }), product, {});
    expect(category.preview.category).toBe("Brakes");
    expect(category.preview.title).toBe("Old title");

    const attributes = previewApprovedText(review("approved", "attribute_extraction", {
      field: "attributes",
      attributes: [{ name: "color", value: "black", unit: null }],
      absentNames: ["material"],
      missing: false,
    }), product, {});
    expect(attributes.preview.attributes).toEqual([{ name: "color", value: "black", unit: null }]);
    expect(JSON.stringify(attributes.preview)).not.toContain("material");
    expect(attributes.preview.title).toBe("Old title");

    const seo = previewApprovedText(review("approved", "seo_suggestion", {
      field: "seo",
      slug: "brake-pad",
      metaTitle: "Brake pad",
      metaDescription: "Ceramic brake pad",
      missing: false,
    }), product, {});
    expect(seo.preview.seo).toEqual({
      slug: "brake-pad",
      metaTitle: "Brake pad",
      metaDescription: "Ceramic brake pad",
    });
    expect(seo.preview.title).toBe("Old title");

    const duplicate = previewApprovedText(review("approved", "duplicate_detection", {
      field: "duplicate",
      outcome: "unmatched",
      value: "Brake pad",
      missing: false,
    }), product, {});
    expect(duplicate.preview.title).toBe("Old title");
    expect(duplicate.preview).not.toHaveProperty("outcome");

    expect(() => previewApprovedText(approved, product, {
      catalogPath: "server/data/buzzard.db",
    })).toThrow("Live catalog path is refused");
    expect(product.title).toBe("Old title");
    expect(JSON.stringify(product)).toBe(beforeProduct);
  });
});

describe("Phase 12.3 composition and conflict", () => {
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

  function review(id, state, task, suggestion) {
    return { suggestionId: id, state, task, suggestion };
  }

  const title = review("sug-title", "approved", "title_generation", {
    field: "title",
    value: "Brake pad",
    missing: false,
  });
  const description = review("sug-description", "approved", "description_generation", {
    field: "description",
    value: "Ceramic brake pad",
    missing: false,
  });

  it("composes different approved fields in caller order and ignores pending and rejected", () => {
    const products = [product];
    const reviews = [
      title,
      review("sug-pending", "pending", "title_generation", {
        field: "title",
        value: "Pending title",
        missing: false,
      }),
      description,
      review("sug-rejected", "rejected", "category_suggestion", {
        field: "category",
        value: "Rejected category",
        missing: false,
      }),
      review("sug-duplicate", "approved", "duplicate_detection", {
        field: "duplicate",
        outcome: "unmatched",
        value: "Not a text field",
        missing: false,
      }),
    ];
    const beforeProducts = JSON.stringify(products);
    const beforeReviews = JSON.stringify(reviews);
    const first = previewApprovedTexts(reviews, products[0], { products, reviews });
    const second = previewApprovedTexts(reviews, products[0], { products, reviews });
    expect(first).toEqual(second);
    expect(first).not.toBe(second);
    expect(first.detached).toBe(true);
    expect(first.applied).toBe(false);
    expect(first.written).toBe(false);
    expect(first.preview).toEqual({
      id: "p1",
      title: "Brake pad",
      description: "Ceramic brake pad",
      category: "Old",
      attributes: [{ name: "color", value: "red", unit: null }],
      seo: { slug: "old", metaTitle: "Old", metaDescription: "Old description" },
    });
    expect(Object.keys(first.preview)).toEqual(["id", "title", "description", "category", "attributes", "seo"]);
    expect(JSON.stringify(first)).not.toContain("Pending title");
    expect(JSON.stringify(first)).not.toContain("Rejected category");
    expect(JSON.stringify(first)).not.toContain("Not a text field");
    expect(JSON.stringify(first)).not.toContain("49");
    expect(JSON.stringify(first)).not.toContain("5012345678900");
    expect(JSON.stringify(first)).not.toContain("Bosch");
    expect(JSON.stringify(first)).not.toContain("mock");
    expect(products).toHaveLength(1);
    expect(reviews).toHaveLength(5);
    expect(JSON.stringify(products)).toBe(beforeProducts);
    expect(JSON.stringify(reviews)).toBe(beforeReviews);

    const reversed = previewApprovedTexts([description, title], product, {});
    expect(reversed.preview.title).toBe("Brake pad");
    expect(reversed.preview.description).toBe("Ceramic brake pad");

    const single = previewApprovedText(title, product, {});
    const composed = previewApprovedTexts([title], product, {});
    expect(composed.preview).toEqual(single.preview);
    expect(composed.applied).toBe(false);
    expect(composed.written).toBe(false);
  });

  it("keeps one field when the same approved value is repeated and throws when the values differ", () => {
    const products = [product];
    const same = [
      title,
      review("sug-title-again", "approved", "title_generation", {
        field: "title",
        value: "Brake pad",
        missing: false,
      }),
    ];
    const beforeSame = JSON.stringify(same);
    const repeated = previewApprovedTexts(same, products[0], {});
    expect(repeated.preview.title).toBe("Brake pad");
    expect(Object.keys(repeated.preview).filter((key) => key === "title")).toEqual(["title"]);
    expect(repeated.detached).toBe(true);
    expect(repeated.applied).toBe(false);
    expect(repeated.written).toBe(false);
    expect(JSON.stringify(same)).toBe(beforeSame);

    const attributes = [
      review("sug-attr-a", "approved", "attribute_extraction", {
        field: "attributes",
        attributes: [{ name: "color", value: "black", unit: null }],
        missing: false,
      }),
      review("sug-attr-b", "approved", "attribute_extraction", {
        field: "attributes",
        attributes: [{ name: "color", value: "black", unit: null }],
        missing: false,
      }),
    ];
    expect(previewApprovedTexts(attributes, product, {}).preview.attributes).toEqual([
      { name: "color", value: "black", unit: null },
    ]);

    const conflict = [
      description,
      title,
      review("sug-title-other", "approved", "title_generation", {
        field: "title",
        value: "Other pad",
        missing: false,
      }),
    ];
    const beforeProducts = JSON.stringify(products);
    const beforeConflict = JSON.stringify(conflict);
    let partial;
    expect(() => {
      partial = previewApprovedTexts(conflict, products[0], { products, reviews: conflict });
    }).toThrow("Preview field conflict: title");
    expect(partial).toBeUndefined();
    expect(products).toHaveLength(1);
    expect(conflict).toHaveLength(3);
    expect(JSON.stringify(products)).toBe(beforeProducts);
    expect(JSON.stringify(conflict)).toBe(beforeConflict);
    expect(products[0].title).toBe("Old title");
    expect(products[0].description).toBe("Old description");
    expect(products[0].price).toBe(49);
    expect(products[0].stock).toBe(3);

    expect(() => previewApprovedTexts([title], product, {
      catalogPath: "server/data/buzzard.db",
    })).toThrow("Live catalog path is refused");
    expect(products[0].title).toBe("Old title");

    const db = new Database(catalogPath, { readonly: true, fileMustExist: true });
    expect(db.prepare("SELECT COUNT(*) AS n FROM pim_core_products").get().n).toBe(1);
    expect(db.prepare("SELECT COUNT(*) AS n FROM products").get().n).toBe(26);
    db.close();
    expect(existsSync(reviewQueuePath)).toBe(false);
  });
});
