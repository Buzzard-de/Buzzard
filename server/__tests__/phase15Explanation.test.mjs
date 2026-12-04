import { describe, it, expect } from "vitest";
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const require = createRequire(import.meta.url);
const Database = require("better-sqlite3");
const { assertExplanationBoundary, explainFieldChange, explainChange } = require("../lib/pim/isolatedSuggestionExplanation.js");
const { assertChangeBoundary } = require("../lib/pim/isolatedSuggestionChange.js");
const { projectApprovedText } = require("../lib/pim/isolatedSuggestionProjection.js");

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
    expect(source).toContain("projectApprovedText");
    expect(source).not.toContain("writeFile");
    expect(source).not.toMatch(/\bfetch\s*\(/);
    expect(source).toContain("function assertExplanationBoundary");
    expect(source).toContain("function explainFieldChange");
    expect(source).toContain("function explainChange");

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

describe("Phase 15.2 one field explanation", () => {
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

  function review(state, task, suggestion, extra = {}) {
    return {
      state,
      task,
      suggestionId: extra.suggestionId === undefined ? "sug-title" : extra.suggestionId,
      productId: extra.productId === undefined ? product.id : extra.productId,
      suggestion,
    };
  }

  function record(after = "Brake pad ", before = product.title, field = "title") {
    return {
      detached: true,
      applied: false,
      written: false,
      published: false,
      changes: [{ field, before, after }],
    };
  }

  const titleSuggestion = { field: "title", value: "Brake pad ", missing: false };

  it("explains one approved title with the stored text", () => {
    const approved = review("approved", "title_generation", titleSuggestion);
    const change = record();
    const reviews = [
      review("pending", "title_generation", titleSuggestion, { suggestionId: "sug-pending" }),
      review("rejected", "title_generation", titleSuggestion, { suggestionId: "sug-rejected" }),
      review("approved", "description_generation", {
        field: "description",
        value: "A pad",
        missing: false,
      }, { suggestionId: "sug-description" }),
      review("approved", "duplicate_detection", {
        field: "duplicate",
        outcome: "unmatched",
      }, { suggestionId: "sug-dup" }),
      approved,
    ];
    const request = {};
    const beforeProduct = JSON.stringify(product);
    const beforeRecord = JSON.stringify(change);
    const beforeReviews = JSON.stringify(reviews);
    const beforeRequest = JSON.stringify(request);
    const projected = projectApprovedText(approved, product, request);
    const explanation = explainFieldChange(change, product, reviews, request);
    expect(projected.projected).toEqual({ title: "Brake pad " });
    expect(explanation).toEqual({
      detached: true,
      applied: false,
      written: false,
      published: false,
      id: "p1",
      field: "title",
      suggestionId: "sug-title",
      before: "Old title",
      after: "Brake pad ",
    });
    expect(explanation.after).toBe(projected.projected.title);
    expect(explanation.after.endsWith(" ")).toBe(true);
    expect(JSON.stringify(explanation)).not.toContain("49");
    expect(JSON.stringify(product)).toBe(beforeProduct);
    expect(JSON.stringify(change)).toBe(beforeRecord);
    expect(JSON.stringify(reviews)).toBe(beforeReviews);
    expect(JSON.stringify(request)).toBe(beforeRequest);
    expect(projectApprovedText(reviews[3], product, {}).projected).toEqual({});
  });

  it("refuses a review that does not explain the one field", () => {
    const change = record();
    const beforeProduct = JSON.stringify(product);
    let partial = "not-called";
    expect(() => {
      partial = explainFieldChange(change, product, [
        review("pending", "title_generation", titleSuggestion),
      ], {});
    }).toThrow("Approved text does not match");
    expect(partial).toBe("not-called");
    partial = "not-called";
    expect(() => {
      partial = explainFieldChange(change, product, [
        review("rejected", "title_generation", titleSuggestion),
      ], {});
    }).toThrow("Approved text does not match");
    expect(partial).toBe("not-called");
    partial = "not-called";
    expect(() => {
      partial = explainFieldChange(change, product, [
        review("approved", "description_generation", {
          field: "description",
          value: "A pad",
          missing: false,
        }),
      ], {});
    }).toThrow("Approved text does not match");
    expect(partial).toBe("not-called");
    partial = "not-called";
    expect(() => {
      partial = explainFieldChange(change, product, [
        review("approved", "duplicate_detection", { field: "duplicate", outcome: "unmatched" }),
      ], {});
    }).toThrow("Approved text does not match");
    expect(partial).toBe("not-called");
    partial = "not-called";
    expect(() => {
      partial = explainFieldChange(change, product, [
        review("approved", "title_generation", titleSuggestion),
        review("approved", "title_generation", {
          field: "title",
          value: "Other pad",
          missing: false,
        }, { suggestionId: "sug-other" }),
      ], {});
    }).toThrow("Two approved values: title");
    expect(partial).toBe("not-called");
    partial = "not-called";
    expect(() => {
      partial = explainFieldChange(record("Nope"), product, [
        review("approved", "title_generation", titleSuggestion),
      ], {});
    }).toThrow("Approved text does not match");
    expect(partial).toBe("not-called");
    partial = "not-called";
    expect(() => {
      partial = explainFieldChange(record("Brake pad ", "Nope"), product, [
        review("approved", "title_generation", titleSuggestion),
      ], {});
    }).toThrow("Stored value does not match");
    expect(partial).toBe("not-called");
    expect(() => explainFieldChange({
      detached: false,
      applied: false,
      written: false,
      published: false,
      changes: [{ field: "title", before: "Old title", after: "Brake pad " }],
    }, product, [review("approved", "title_generation", titleSuggestion)], {})).toThrow("Invalid change record");
    expect(() => explainFieldChange({
      detached: true,
      applied: false,
      written: false,
      published: false,
      changes: [
        { field: "title", before: "Old title", after: "Brake pad " },
        { field: "description", before: "Old description", after: "A pad" },
      ],
    }, product, [review("approved", "title_generation", titleSuggestion)], {})).toThrow("Invalid change record");
    expect(() => explainFieldChange(change, product, [
      review("approved", "title_generation", titleSuggestion, { productId: "other" }),
    ], {})).toThrow("Review product conflict");
    expect(() => explainFieldChange({
      ...record(),
      id: "other",
    }, product, [review("approved", "title_generation", titleSuggestion)], {})).toThrow("Product id conflict");
    for (const [field, before, after] of [
      ["price", 49, 50],
      ["stock", 3, 4],
      ["ean", "5012345678900", "4006381333931"],
      ["gtin", "5012345678900", "4006381333931"],
      ["mpn", "BP-1", "BP-2"],
      ["brand", "Bosch", "Other"],
      ["supplierId", "mock", "other"],
      ["supplierSku", "A-1", "B-2"],
    ]) {
      partial = "not-called";
      expect(() => {
        partial = explainFieldChange(record(after, before, field), product, [
          review("approved", "title_generation", titleSuggestion),
        ], {});
      }).toThrow(`Protected field is not explained: ${field}`);
      expect(partial).toBe("not-called");
    }
    expect(() => explainFieldChange(change, product, [
      review("approved", "title_generation", titleSuggestion),
    ], { catalogPath: "server/data/buzzard.db" })).toThrow("Live catalog path is refused");
    expect(() => explainFieldChange(change, product, [
      review("approved", "title_generation", titleSuggestion),
    ], { liveCatalog: true })).toThrow("Live catalog path is refused");
    expect(JSON.stringify(product)).toBe(beforeProduct);
  });
});

describe("Phase 15.3 full record explanation", () => {
  const product = {
    id: "p1",
    title: "Old title",
    description: "Old description",
    category: "Old",
    attributes: [{ name: "color", value: "red", unit: null }],
    seo: { slug: "old", metaTitle: "Old", metaDescription: "Old description" },
    price: 49,
    stock: 3,
  };

  function review(state, task, suggestion, extra = {}) {
    return {
      state,
      task,
      suggestionId: extra.suggestionId,
      productId: extra.productId === undefined ? product.id : extra.productId,
      suggestion,
    };
  }

  const titleReview = review("approved", "title_generation", {
    field: "title",
    value: "Brake pad ",
    missing: false,
  }, { suggestionId: "sug-title" });
  const descriptionReview = review("approved", "description_generation", {
    field: "description",
    value: "A brake pad",
    missing: false,
  }, { suggestionId: "sug-description" });

  function bothRecord() {
    return {
      detached: true,
      applied: false,
      written: false,
      published: false,
      changes: [
        { field: "title", before: "Old title", after: "Brake pad " },
        { field: "description", before: "Old description", after: "A brake pad" },
      ],
    };
  }

  it("explains every listed field from its approved review", () => {
    const change = bothRecord();
    const reviews = [
      review("pending", "title_generation", titleReview.suggestion, { suggestionId: "sug-pending" }),
      review("rejected", "description_generation", descriptionReview.suggestion, { suggestionId: "sug-rejected" }),
      review("approved", "duplicate_detection", { field: "duplicate", outcome: "unmatched" }, { suggestionId: "sug-dup" }),
      review("approved", "category_suggestion", { field: "category", value: "Old", missing: false }, { suggestionId: "sug-category" }),
      titleReview,
      descriptionReview,
    ];
    const request = {};
    const beforeProduct = JSON.stringify(product);
    const beforeRecord = JSON.stringify(change);
    const beforeReviews = JSON.stringify(reviews);
    const beforeRequest = JSON.stringify(request);
    const titleText = projectApprovedText(titleReview, product, request);
    const descriptionText = projectApprovedText(descriptionReview, product, request);
    const explained = explainChange(change, product, reviews, request);
    const again = explainChange(change, product, reviews, request);
    expect(explained).toEqual(again);
    expect(explained).not.toBe(again);
    expect(explained).toEqual({
      detached: true,
      applied: false,
      written: false,
      published: false,
      id: "p1",
      fields: [
        {
          field: "title",
          suggestionId: "sug-title",
          before: "Old title",
          after: "Brake pad ",
        },
        {
          field: "description",
          suggestionId: "sug-description",
          before: "Old description",
          after: "A brake pad",
        },
      ],
    });
    expect(explained.fields[0].after).toBe(titleText.projected.title);
    expect(explained.fields[1].after).toBe(descriptionText.projected.description);
    expect(explained.fields[0].after.endsWith(" ")).toBe(true);
    expect(projectApprovedText(reviews[2], product, {}).projected).toEqual({});
    expect(JSON.stringify(explained)).not.toContain("49");
    expect(JSON.stringify(product)).toBe(beforeProduct);
    expect(JSON.stringify(change)).toBe(beforeRecord);
    expect(JSON.stringify(reviews)).toBe(beforeReviews);
    expect(JSON.stringify(request)).toBe(beforeRequest);
    expect(explainChange(null, product, [
      review("approved", "duplicate_detection", { field: "duplicate" }, { suggestionId: "sug-dup" }),
      review("approved", "category_suggestion", { field: "category", value: "Old", missing: false }, { suggestionId: "sug-same" }),
    ], {})).toBeNull();
  });

  it("refuses a partial record, a null record with a difference, and a mismatched list id", () => {
    const reviews = [titleReview, descriptionReview];
    const beforeProduct = JSON.stringify(product);
    let partial = "not-called";
    expect(() => {
      partial = explainChange({
        detached: true,
        applied: false,
        written: false,
        published: false,
        changes: [{ field: "title", before: "Old title", after: "Brake pad " }],
      }, product, reviews, {});
    }).toThrow("Approved text is missing from the record");
    expect(partial).toBe("not-called");

    partial = "not-called";
    expect(() => {
      partial = explainChange(bothRecord(), product, [
        review("pending", "title_generation", titleReview.suggestion, { suggestionId: "sug-pending" }),
        descriptionReview,
      ], {});
    }).toThrow("Approved text does not match");
    expect(partial).toBe("not-called");

    partial = "not-called";
    expect(() => {
      partial = explainChange(bothRecord(), product, [
        review("rejected", "title_generation", titleReview.suggestion, { suggestionId: "sug-rejected" }),
        descriptionReview,
      ], {});
    }).toThrow("Approved text does not match");
    expect(partial).toBe("not-called");

    partial = "not-called";
    expect(() => {
      partial = explainChange(bothRecord(), product, [
        titleReview,
        review("approved", "title_generation", {
          field: "title",
          value: "Other pad",
          missing: false,
        }, { suggestionId: "sug-other" }),
        descriptionReview,
      ], {});
    }).toThrow("Two approved values: title");
    expect(partial).toBe("not-called");

    partial = "not-called";
    expect(() => {
      partial = explainChange(null, product, reviews, {});
    }).toThrow("Approved text is missing from the record");
    expect(partial).toBe("not-called");

    const list = {
      ...bothRecord(),
      id: "p1",
      index: 1,
    };
    expect(explainChange(list, product, reviews, {})).toEqual({
      detached: true,
      applied: false,
      written: false,
      published: false,
      id: "p1",
      index: 1,
      fields: [
        {
          field: "title",
          suggestionId: "sug-title",
          before: "Old title",
          after: "Brake pad ",
        },
        {
          field: "description",
          suggestionId: "sug-description",
          before: "Old description",
          after: "A brake pad",
        },
      ],
    });

    partial = "not-called";
    expect(() => {
      partial = explainChange({ ...list, id: "other" }, product, reviews, {});
    }).toThrow("Product id conflict");
    expect(partial).toBe("not-called");

    partial = "not-called";
    expect(() => {
      partial = explainChange(bothRecord(), product, [
        review("approved", "title_generation", titleReview.suggestion, {
          suggestionId: "sug-title",
          productId: "other",
        }),
        descriptionReview,
      ], {});
    }).toThrow("Review product conflict");
    expect(partial).toBe("not-called");

    partial = "not-called";
    expect(() => {
      partial = explainChange({
        detached: true,
        applied: false,
        written: false,
        published: false,
        changes: [
          { field: "title", before: "Old title", after: "Brake pad " },
          { field: "price", before: 49, after: 50 },
        ],
      }, product, [titleReview], {});
    }).toThrow("Protected field is not explained: price");
    expect(partial).toBe("not-called");

    expect(() => explainChange(bothRecord(), product, reviews, {
      catalogPath: "server/data/buzzard.db",
    })).toThrow("Live catalog path is refused");
    expect(() => explainChange(bothRecord(), product, reviews, { liveCatalog: true })).toThrow(
      "Live catalog path is refused",
    );
    expect(JSON.stringify(product)).toBe(beforeProduct);
  });
});
