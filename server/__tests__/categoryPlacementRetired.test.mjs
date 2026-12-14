import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { suggestPlacement, restoreRetired } = require("../lib/buzzardNative/core/specialists/categoryEngine.js");
const { review } = require("../lib/workforce/autonomy/qa.js");

describe("category placement retired descendants", () => {
  it("rejects a retired master child and a retired shop child without applying it", () => {
    const masterChild = suggestPlacement({ sku: "X-1", hint: "bz.20-01" });
    const shopChild = suggestPlacement({ sku: "X-2", hint: "cat-25-01" });
    expect(masterChild).toMatchObject({ suggested: null, rejectedRetired: "bz.20-01", applyLive: false, catalogWrite: false });
    expect(shopChild).toMatchObject({ suggested: null, rejectedRetired: "cat-25-01", applyLive: false });
    expect(suggestPlacement({ sku: "X-3", hint: "bz.01" }).suggested).toBe("bz.01");
    expect(restoreRetired().code).toBe("CATEGORY_RETIRED_LOCKED");
    expect(review({
      producerId: "category_ai",
      reviewerId: "qa_independent",
      result: { tests: [{ name: "unit:retired-child", passed: true }] },
    }).status).toBe("PASS");
  });
});
