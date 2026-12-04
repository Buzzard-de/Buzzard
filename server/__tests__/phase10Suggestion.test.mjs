import { describe, it, expect } from "vitest";
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const require = createRequire(import.meta.url);
const Database = require("better-sqlite3");
const { buildSuggestion, SAFETY } = require("../lib/pim/isolatedSuggestionRecords.js");
const { AI_CAPABILITIES } = require("../lib/pim/isolatedProductIntelligence.js");
const { decideIdentity } = require("../lib/pim/isolatedIdentityDecision.js");

const catalogPath = path.resolve("server/data/buzzard.db");
const reviewQueuePath = path.resolve("server/data/ai-review-queue.json");
const probePath = path.resolve("server/__tests__/fixtures/phase10SuggestionProbe.cjs");
const EAN_A = "5012345678900";
const FORBIDDEN_KEYS = ["price", "stock", "ean", "gtin", "mpn", "brand", "supplierId", "supplierSku"];

function keysDeep(value, found = []) {
  if (!value || typeof value !== "object") return found;
  for (const key of Object.keys(value)) {
    found.push(key);
    keysDeep(value[key], found);
  }
  return found;
}

function product() {
    return {
    id: "p1",
    title: "Brake pad",
    description: "Ceramic brake pad",
    category: "Brakes",
    attributes: [{ name: "color", value: "black" }],
    supplierId: "mock",
    supplierSku: "A-1",
  };
}

describe("Phase 10.3 suggestion records", () => {
  it("keeps the Phase 10.1 boundary and the live catalog unchanged", () => {
    const source = readFileSync(path.resolve("server/lib/pim/isolatedSuggestionRecords.js"), "utf8");
    expect(source).not.toContain("server/lib/db");
    expect(source).not.toContain("productIdentifiers");
    expect(source).not.toContain("productDuplicateDetector");
    expect(source).not.toContain("enqueueReview");
    expect(source).not.toContain("orchestrator");
    expect(source).not.toMatch(/\bfetch\s*\(/);
    expect(readFileSync(path.resolve("server/lib/pim/isolatedProductIntelligence.js"), "utf8")).not.toMatch(/require\s*\(/);

    const before = createHash("sha256").update(readFileSync(catalogPath)).digest("hex");
    const child = spawnSync(process.execPath, [probePath], { encoding: "utf8" });
    expect(child.status).toBe(0);
    const reported = JSON.parse(child.stdout.trim());
    expect(reported.hits).toEqual([]);
    expect(reported.flags).toEqual({ requiresApproval: true, autoApply: false, demo: true });
    expect(createHash("sha256").update(readFileSync(catalogPath)).digest("hex")).toBe(before);
    expect(existsSync(reviewQueuePath)).toBe(false);
    const db = new Database(catalogPath, { readonly: true, fileMustExist: true });
    expect(db.prepare("SELECT COUNT(*) AS n FROM pim_core_products").get().n).toBe(1);
    expect(db.prepare("SELECT COUNT(*) AS n FROM products").get().n).toBe(26);
    db.close();
  });

  it("returns six demonstration suggestions and rejects an unknown task", () => {
    const row = product();
    const before = JSON.stringify(row);
    const catalog = {
      products: [{ id: "p1", ean: EAN_A, brand: "Bosch", mpn: "BP-1", title: "Brake pad" }],
      offers: [{ supplierId: "mock", supplierSku: "A-1", productId: "p1" }],
    };
    const beforeCatalog = JSON.stringify(catalog);
    const records = AI_CAPABILITIES.map((task) => buildSuggestion(row, task, { catalog }));

    expect(records.map((record) => record.task)).toEqual([...AI_CAPABILITIES]);
    for (const record of records) {
      expect(record.requiresApproval).toBe(SAFETY.requiresApproval);
      expect(record.autoApply).toBe(false);
      expect(record.demo).toBe(true);
      expect(record.accepted).toBe(false);
      expect(record.label).toBe("demonstration output");
      expect(record.suggestion.kind).toBe("demonstration");
      expect(keysDeep(record).some((key) => FORBIDDEN_KEYS.includes(key))).toBe(false);
    }
    expect(records[0].suggestion).toMatchObject({ field: "title", value: "Brake pad", missing: false });
    expect(records[1].suggestion).toMatchObject({ field: "description", value: "Ceramic brake pad", missing: false });
    expect(records[2].suggestion.attributes).toEqual([{ name: "color", value: "black", unit: null }]);
    expect(records[3].suggestion).toMatchObject({ field: "category", value: "Brakes", missing: false });
    expect(records[4].suggestion).toMatchObject({ field: "duplicate", outcome: "same_product", matchedProductId: "p1" });
    expect(records[5].suggestion).toMatchObject({ field: "seo", slug: "brake-pad", metaTitle: "Brake pad" });
    expect(JSON.stringify(row)).toBe(before);
    expect(JSON.stringify(catalog)).toBe(beforeCatalog);
    expect(Object.hasOwn(row, "price")).toBe(false);
    expect(Object.hasOwn(row, "stock")).toBe(false);
    expect(Object.hasOwn(row, "ean")).toBe(false);

    expect(() => buildSuggestion(row, "merge_products")).toThrow("Unknown AI task: merge_products");
  });

  it("leaves missing identifiers missing and leaves Phase 10.2 outcomes unchanged", () => {
    const sparse = { id: "p9" };
    const before = JSON.stringify(sparse);
    const title = buildSuggestion(sparse, "title_generation");
    const description = buildSuggestion(sparse, "description_generation");
    const attributes = buildSuggestion(sparse, "attribute_extraction");
    const category = buildSuggestion(sparse, "category_suggestion");
    const duplicate = buildSuggestion(sparse, "duplicate_detection");
    const seo = buildSuggestion(sparse, "seo_suggestion");
    expect(title.suggestion).toMatchObject({ value: null, missing: true });
    expect(description.suggestion).toMatchObject({ value: null, missing: true });
    expect(attributes.suggestion).toMatchObject({ attributes: [], missing: true });
    expect(category.suggestion).toMatchObject({ value: null, missing: true });
    expect(duplicate.suggestion).toMatchObject({ outcome: null, unknown: true });
    expect(seo.suggestion).toMatchObject({ slug: null, metaTitle: null, missing: true });
    for (const record of [title, description, attributes, category, duplicate, seo]) {
      expect(keysDeep(record).some((key) => FORBIDDEN_KEYS.includes(key))).toBe(false);
    }
    expect(JSON.stringify(sparse)).toBe(before);

    const priced = { id: "p2", title: "Brake pad", price: 49, stock: 3 };
    const pricedBefore = JSON.stringify(priced);
    buildSuggestion(priced, "seo_suggestion");
    expect(JSON.stringify(priced)).toBe(pricedBefore);
    expect(priced.price).toBe(49);
    expect(priced.stock).toBe(3);

    const rows = {
      products: [
        { id: "p1", ean: EAN_A, brand: "Bosch", mpn: "BP-1", title: "Brake pad" },
        { id: "p2", ean: "5901234123457", brand: "Reckmann", mpn: "RM-1", title: "Brake pads" },
      ],
      offers: [{ supplierId: "mock", supplierSku: "A-1", productId: "p1" }],
    };
    expect(decideIdentity({ supplierId: "sandbox-b", supplierSku: "B-9", ean: EAN_A }, rows).outcome).toBe("second_offer");
    expect(decideIdentity({ title: "Brake pads" }, rows).outcome).toBe("unmatched");
    expect(decideIdentity({ mpn: "RM-1" }, rows).outcome).toBe("unmatched");
    expect(rows.products).toHaveLength(2);
  });
});
