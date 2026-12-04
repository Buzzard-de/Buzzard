import { describe, it, expect } from "vitest";
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const require = createRequire(import.meta.url);
const Database = require("better-sqlite3");
const { assertProjectionBoundary, projectApprovedText } = require("../lib/pim/isolatedSuggestionProjection.js");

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

describe("Phase 11.2 approved text copy", () => {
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

  function review(state, task, suggestion) {
    return {
      suggestionId: `sug-${task}`,
      state,
      task,
      suggestion,
    };
  }

  it("copies approved text exactly and leaves pending and rejected text out", () => {
    const beforeProduct = JSON.stringify(product);
    const titleSuggestion = { kind: "demonstration", field: "title", value: "Brake pad", missing: false };
    const approved = review("approved", "title_generation", titleSuggestion);
    const beforeReview = JSON.stringify(approved);
    const copy = projectApprovedText(approved, product, {});
    expect(copy).not.toBe(product);
    expect(copy).not.toBe(approved);
    expect(copy.detached).toBe(true);
    expect(copy.projected.title).toBe("Brake pad");
    expect(JSON.stringify(product)).toBe(beforeProduct);
    expect(JSON.stringify(approved)).toBe(beforeReview);
    expect(JSON.stringify(copy)).not.toContain("49");
    expect(JSON.stringify(copy)).not.toContain("5012345678900");
    expect(JSON.stringify(copy)).not.toContain("Bosch");
    expect(JSON.stringify(copy)).not.toContain("mock");

    const pending = projectApprovedText(review("pending", "title_generation", titleSuggestion), product, {});
    const rejected = projectApprovedText(review("rejected", "description_generation", {
      kind: "demonstration",
      field: "description",
      value: "Ceramic brake pad",
      missing: false,
    }), product, {});
    expect(pending.projected).toEqual({});
    expect(rejected.projected).toEqual({});
    expect(JSON.stringify(pending)).not.toContain("Brake pad");
    expect(JSON.stringify(rejected)).not.toContain("Ceramic brake pad");

    const attributes = projectApprovedText(review("approved", "attribute_extraction", {
      field: "attributes",
      attributes: [{ name: "color", value: "black", unit: null }],
      absentNames: ["material"],
      missing: false,
    }), product, {});
    expect(attributes.projected.attributes).toEqual([{ name: "color", value: "black", unit: null }]);
    expect(JSON.stringify(attributes.projected)).not.toContain("material");

    const description = projectApprovedText(review("approved", "description_generation", {
      field: "description",
      value: "Ceramic brake pad",
      missing: false,
    }), product, {});
    const category = projectApprovedText(review("approved", "category_suggestion", {
      field: "category",
      value: "Brakes",
      missing: false,
    }), product, {});
    expect(description.projected).toEqual({ description: "Ceramic brake pad" });
    expect(category.projected).toEqual({ category: "Brakes" });

    const seo = projectApprovedText(review("approved", "seo_suggestion", {
      field: "seo",
      slug: "brake-pad",
      metaTitle: "Brake pad",
      metaDescription: "Ceramic brake pad",
      missing: false,
    }), product, {});
    expect(seo.projected.seo).toEqual({
      slug: "brake-pad",
      metaTitle: "Brake pad",
      metaDescription: "Ceramic brake pad",
    });

    expect(() => projectApprovedText(approved, product, {
      catalogPath: "server/data/buzzard.db",
    })).toThrow("Live catalog path is refused");
    expect(product.title).toBe("Old title");
    expect(product.price).toBe(49);
    expect(product.stock).toBe(3);
  });
});

describe("Phase 11.3 no catalog write", () => {
  it("returns applied false and leaves the source lists unchanged", () => {
    const products = [{
      id: "p1",
      title: "Old title",
      price: 49,
      stock: 3,
      ean: "5012345678900",
      gtin: "5012345678900",
      mpn: "BP-1",
      brand: "Bosch",
      supplierId: "mock",
      supplierSku: "A-1",
    }];
    const suggestions = [{
      suggestionId: "sug-title",
      state: "approved",
      task: "title_generation",
      suggestion: { field: "title", value: "Brake pad", missing: false },
    }];
    const beforeProducts = JSON.stringify(products);
    const beforeSuggestions = JSON.stringify(suggestions);
    const request = { products, suggestions };
    const first = projectApprovedText(suggestions[0], products[0], request);
    const second = projectApprovedText(suggestions[0], products[0], request);
    expect(first.applied).toBe(false);
    expect(first.detached).toBe(true);
    expect(second).toEqual(first);
    expect(second).not.toBe(first);
    expect(first.projected).toEqual({ title: "Brake pad" });
    expect(products).toHaveLength(1);
    expect(suggestions).toHaveLength(1);
    expect(JSON.stringify(products)).toBe(beforeProducts);
    expect(JSON.stringify(suggestions)).toBe(beforeSuggestions);
    expect(products[0].title).toBe("Old title");
    expect(products[0].price).toBe(49);
    expect(products[0].stock).toBe(3);

    const pending = projectApprovedText({
      suggestionId: "sug-title",
      state: "pending",
      task: "title_generation",
      suggestion: suggestions[0].suggestion,
    }, products[0], request);
    expect(pending.applied).toBe(false);
    expect(pending.projected).toEqual({});
    expect(first.projected.title).toBe("Brake pad");
    expect(JSON.stringify(products)).toBe(beforeProducts);
    expect(JSON.stringify(suggestions)).toBe(beforeSuggestions);
    expect(JSON.stringify(first)).not.toContain("5012345678900");
    expect(JSON.stringify(first)).not.toContain("Bosch");
    expect(() => projectApprovedText(suggestions[0], products[0], {
      catalogPath: "server/data/buzzard.db",
      products,
      suggestions,
    })).toThrow("Live catalog path is refused");
    expect(products).toHaveLength(1);
  });
});
