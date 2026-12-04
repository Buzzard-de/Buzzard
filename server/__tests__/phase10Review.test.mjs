import { describe, it, expect } from "vitest";
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const require = createRequire(import.meta.url);
const Database = require("better-sqlite3");
const { openReview, recordDecision } = require("../lib/pim/isolatedSuggestionReview.js");
const { collectSuggestions } = require("../lib/pim/isolatedSuggestionRecords.js");
const { decideIdentity } = require("../lib/pim/isolatedIdentityDecision.js");
const { AI_CAPABILITIES } = require("../lib/pim/isolatedProductIntelligence.js");

const catalogPath = path.resolve("server/data/buzzard.db");
const reviewQueuePath = path.resolve("server/data/ai-review-queue.json");
const probePath = path.resolve("server/__tests__/fixtures/phase10ReviewProbe.cjs");
const EAN_A = "5012345678900";
const WHEN = "2026-12-04T17:30:00Z";

function store() {
  return { reviews: {} };
}

function product() {
  return {
    id: "p1",
    title: "Brake pad",
    description: "Ceramic brake pad",
    category: "Brakes",
    attributes: [{ name: "color", value: "black" }],
    price: 49,
    stock: 3,
    supplierId: "mock",
    supplierSku: "A-1",
  };
}

describe("Phase 10.4 review states", () => {
  it("keeps the Phase 10.1 boundary and the live catalog unchanged", () => {
    const source = readFileSync(path.resolve("server/lib/pim/isolatedSuggestionReview.js"), "utf8");
    expect(source).not.toContain("server/lib/db");
    expect(source).not.toContain("productIdentifiers");
    expect(source).not.toContain("productDuplicateDetector");
    expect(source).not.toContain("enqueueReview");
    expect(source).not.toContain("orchestrator");
    expect(source).not.toMatch(/\bfetch\s*\(/);
    expect(source).not.toContain("writeFile");
    expect(readFileSync(path.resolve("server/lib/pim/isolatedProductIntelligence.js"), "utf8")).not.toMatch(/require\s*\(/);

    const before = createHash("sha256").update(readFileSync(catalogPath)).digest("hex");
    const child = spawnSync(process.execPath, [probePath], { encoding: "utf8" });
    expect(child.status).toBe(0);
    expect(JSON.parse(child.stdout.trim())).toEqual({
      states: ["pending", "approved", "rejected"],
      hits: [],
    });
    expect(createHash("sha256").update(readFileSync(catalogPath)).digest("hex")).toBe(before);
    expect(existsSync(reviewQueuePath)).toBe(false);
    const db = new Database(catalogPath, { readonly: true, fileMustExist: true });
    expect(db.prepare("SELECT COUNT(*) AS n FROM pim_core_products").get().n).toBe(1);
    expect(db.prepare("SELECT COUNT(*) AS n FROM products").get().n).toBe(26);
    db.close();
  });

  it("records pending, approved, and rejected without changing the suggestion or the product", () => {
    const row = product();
    const beforeRow = JSON.stringify(row);
    const comparison = {
      products: [
        { id: "p1", ean: EAN_A, brand: "Bosch", mpn: "BP-1", title: "Brake pad" },
        { id: "p2", ean: "5901234123457", brand: "Reckmann", mpn: "RM-1", title: "Brake pads" },
      ],
      offers: [{ supplierId: "mock", supplierSku: "A-1", productId: "p1" }],
    };
    const beforeComparison = JSON.stringify(comparison);
    const collected = collectSuggestions(row, { catalog: comparison });
    expect(collected.suggestions.map((item) => item.task)).toEqual([...AI_CAPABILITIES]);
    expect(collected.detached).toBe(true);

    const reviews = store();
    const pending = openReview(reviews, collected.suggestions[0], "sug-title");
    expect(pending.state).toBe("pending");
    expect(pending.decisions).toEqual([]);
    expect(pending.applied).toBe(false);
    expect(pending.accepted).toBe(false);
    expect(openReview(reviews, collected.suggestions[0], "sug-title")).toBe(pending);

    const text = JSON.stringify(pending.suggestion);
    const approved = recordDecision(reviews, {
      suggestionId: "sug-title",
      state: "approved",
      decidedBy: "reviewer-1",
      decidedAt: WHEN,
    });
    expect(approved.state).toBe("approved");
    expect(approved.decisions).toEqual([{
      suggestionId: "sug-title",
      state: "approved",
      decidedBy: "reviewer-1",
      decidedAt: WHEN,
    }]);
    expect(approved.applied).toBe(false);
    expect(JSON.stringify(approved.suggestion)).toBe(text);
    expect(recordDecision(reviews, {
      suggestionId: "sug-title",
      state: "approved",
      decidedBy: "reviewer-1",
      decidedAt: WHEN,
    })).toBe(approved);
    expect(approved.decisions).toHaveLength(1);

    expect(() => recordDecision(reviews, {
      suggestionId: "sug-title",
      state: "rejected",
      decidedBy: "reviewer-2",
      decidedAt: "2026-12-04T17:31:00Z",
    })).toThrow("Review decision already recorded");
    expect(reviews.reviews["sug-title"].state).toBe("approved");
    expect(reviews.reviews["sug-title"].decisions).toHaveLength(1);

    const rejected = recordDecision(
      openReview(reviews, collected.suggestions[1], "sug-description") && reviews,
      {
        suggestionId: "sug-description",
        state: "rejected",
        decidedBy: "reviewer-1",
        decidedAt: WHEN,
      }
    );
    expect(rejected.state).toBe("rejected");
    expect(rejected.suggestion.value).toBe("Ceramic brake pad");
    expect(row.description).toBe("Ceramic brake pad");
    expect(row.title).toBe("Brake pad");
    expect(row.price).toBe(49);
    expect(row.stock).toBe(3);
    expect(JSON.stringify(row)).toBe(beforeRow);
    expect(JSON.stringify(comparison)).toBe(beforeComparison);
    expect(comparison.products).toHaveLength(2);
    expect(Object.hasOwn(row, "suggestions")).toBe(false);

    expect(() => openReview(store(), collected.suggestions[0], "")).toThrow("Suggestion ID is required");
    expect(() => recordDecision(reviews, {
      suggestionId: "missing",
      state: "approved",
      decidedBy: "reviewer-1",
      decidedAt: WHEN,
    })).toThrow("Unknown suggestion ID: missing");
    expect(() => recordDecision(reviews, {
      suggestionId: "sug-description",
      state: "approved",
      decidedBy: " ",
      decidedAt: WHEN,
    })).toThrow("Human decision identity is required");
    expect(() => recordDecision(reviews, {
      suggestionId: "sug-description",
      state: "approved",
      decidedBy: "reviewer-1",
      decidedAt: "",
    })).toThrow("Decision timestamp is required");
    expect(() => recordDecision(reviews, {
      suggestionId: "sug-description",
      state: "published",
      decidedBy: "reviewer-1",
      decidedAt: WHEN,
    })).toThrow("Unknown review state: published");
    expect(() => recordDecision(store(), {
      suggestionId: "sug-title",
      state: "pending",
      decidedBy: "reviewer-1",
      decidedAt: WHEN,
    })).toThrow("Unknown suggestion ID: sug-title");

    const stillPending = openReview(store(), collected.suggestions[2], "sug-attributes");
    expect(() => recordDecision({ reviews: { "sug-attributes": stillPending } }, {
      suggestionId: "sug-attributes",
      state: "pending",
      decidedBy: "reviewer-1",
      decidedAt: WHEN,
    })).toThrow("Invalid review transition: pending");
    expect(stillPending.state).toBe("pending");
    expect(JSON.stringify(stillPending.suggestion)).toBe(JSON.stringify(collected.suggestions[2].suggestion));

    expect(decideIdentity({ supplierId: "sandbox-b", supplierSku: "B-9", ean: EAN_A }, comparison).outcome).toBe("second_offer");
    expect(decideIdentity({ title: "Brake pads" }, comparison).outcome).toBe("unmatched");
  });
});
