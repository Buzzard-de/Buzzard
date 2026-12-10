import { describe, it, expect } from "vitest";
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const require = createRequire(import.meta.url);
const Database = require("better-sqlite3");
const { decideIdentity, OUTCOMES } = require("../lib/pim/isolatedIdentityDecision.js");

const EAN_A = "5012345678900";
const EAN_B = "5901234123457";
const catalogPath = path.resolve("server/data/buzzard.db");
const reviewQueuePath = path.resolve("server/data/ai-review-queue.json");
const probePath = path.resolve("server/__tests__/fixtures/phase10IdentityProbe.cjs");

function catalog() {
  return {
    products: [
      { id: "p1", ean: EAN_A, brand: "Bosch", mpn: "BP-1", title: "Brake pad" },
      { id: "p2", ean: EAN_B, brand: "Reckmann", mpn: "RM-1", title: "Brake pads" },
    ],
    offers: [
      { supplierId: "mock", supplierSku: "A-1", productId: "p1" },
    ],
  };
}

function unchanged(snapshot, value) {
  expect(JSON.stringify(value)).toBe(snapshot);
}

describe("Phase 10.2 identity decision", () => {
  it("returns one of the five outcomes and does not load forbidden modules", () => {
    const source = readFileSync(path.resolve("server/lib/pim/isolatedIdentityDecision.js"), "utf8");
    expect(source).not.toContain("server/lib/db");
    expect(source).not.toContain("productIdentifiers");
    expect(source).not.toContain("productDuplicateDetector");
    expect(source).not.toContain("enqueueReview");
    expect(source).not.toContain("orchestrator");
    expect(readFileSync(path.resolve("server/lib/pim/isolatedProductIntelligence.js"), "utf8")).not.toMatch(/require\s*\(/);

    const before = createHash("sha256").update(readFileSync(catalogPath)).digest("hex");
    const child = spawnSync(process.execPath, [probePath], { encoding: "utf8" });
    expect(child.status).toBe(0);
    const reported = JSON.parse(child.stdout.trim());
    expect(reported.hits).toEqual([]);
    expect(reported.outcomes).toEqual([...OUTCOMES]);
    expect(createHash("sha256").update(readFileSync(catalogPath)).digest("hex")).toBe(before);
    expect(existsSync(reviewQueuePath)).toBe(false);
    const db = new Database(catalogPath, { readonly: true, fileMustExist: true });
    expect(db.prepare("SELECT COUNT(*) AS n FROM pim_core_products").get().n).toBe(1);
    expect(db.prepare("SELECT COUNT(*) AS n FROM products").get().n).toBe(26);
    db.close();
  });

  it("covers all five outcomes without mutating the input", () => {
    const rows = catalog();
    const beforeCatalog = JSON.stringify(rows);
    const inputSnapshot = (input) => JSON.stringify(input);

    const sameInput = { supplierId: "mock", supplierSku: "A-1", ean: EAN_A, title: "Brake pad" };
    const sameBefore = inputSnapshot(sameInput);
    const same = decideIdentity(sameInput, rows);
    expect(same.outcome).toBe("same_product");
    expect(same.productId).toBe("p1");
    unchanged(sameBefore, sameInput);

    const secondInput = { supplierId: "sandbox-b", supplierSku: "B-9", ean: EAN_A, title: "Other title" };
    const secondBefore = inputSnapshot(secondInput);
    const second = decideIdentity(secondInput, rows);
    expect(second.outcome).toBe("second_offer");
    expect(second.productId).toBe("p1");
    expect(rows.products).toHaveLength(2);
    unchanged(secondBefore, secondInput);

    const reviewInput = { supplierId: "mock", supplierSku: "NEW-1", brand: "Reckmann", mpn: "RM-1" };
    const reviewBefore = inputSnapshot(reviewInput);
    const review = decideIdentity(reviewInput, rows);
    expect(review.outcome).toBe("candidate_review");
    expect(review.productId).toBe("p2");
    unchanged(reviewBefore, reviewInput);

    const unmatchedInput = { supplierId: "mock", supplierSku: "NEW-2", title: "Brake pad" };
    const unmatchedBefore = inputSnapshot(unmatchedInput);
    const unmatched = decideIdentity(unmatchedInput, rows);
    expect(unmatched.outcome).toBe("unmatched");
    expect(unmatched.productId).toBeNull();
    unchanged(unmatchedBefore, unmatchedInput);

    const ambiguousRows = catalog();
    ambiguousRows.products.push({ id: "p3", ean: EAN_A, brand: "Other", mpn: "ZZ-1", title: "Brake pad copy" });
    const ambiguousInput = { supplierId: "sandbox-b", supplierSku: "B-8", ean: EAN_A };
    const ambiguousBefore = inputSnapshot(ambiguousInput);
    const ambiguous = decideIdentity(ambiguousInput, ambiguousRows);
    expect(ambiguous.outcome).toBe("ambiguous");
    expect(ambiguous.productId).toBeNull();
    expect(ambiguous.productIds).toEqual(["p1", "p3"]);
    unchanged(ambiguousBefore, ambiguousInput);
    expect(JSON.stringify(rows)).toBe(beforeCatalog);

    expect(new Set([same, second, review, unmatched, ambiguous].map((item) => item.outcome))).toEqual(new Set(OUTCOMES));
    expect(decideIdentity(secondInput, rows)).toEqual(second);
  });

  it("rejects name-only and bare MPN matches, and keeps missing identifiers missing", () => {
    const rows = catalog();
    expect(decideIdentity({ title: "Brake pads" }, rows).outcome).toBe("unmatched");
    expect(decideIdentity({ mpn: "RM-1" }, rows)).toMatchObject({ outcome: "unmatched", reason: "mpn_without_brand" });
    expect(decideIdentity({
      supplierId: "sandbox-b",
      supplierSku: "C-1",
      ean: EAN_A,
      brand: "Reckmann",
      mpn: "RM-1",
    }, rows)).toMatchObject({ outcome: "ambiguous", reason: "ean_mpn_conflict" });

    const missing = { supplierSku: "A-1" };
    decideIdentity(missing, rows);
    expect(missing).toEqual({ supplierSku: "A-1" });
    expect(Object.hasOwn(missing, "ean")).toBe(false);
    expect(rows.products.map((product) => product.id)).toEqual(["p1", "p2"]);
  });
});
