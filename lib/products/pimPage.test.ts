import { describe, expect, it } from "vitest";
import { shouldUsePimPage } from "./pimPage";

describe("PIM catalog page", () => {
  it("keeps the static catalog when PIM returns an empty page", () => {
    expect(shouldUsePimPage(null)).toBe(false);
    expect(shouldUsePimPage({ items: [], total: 0 })).toBe(false);
  });

  it("uses PIM when it has rows", () => {
    expect(shouldUsePimPage({ items: [{ sku: "A" }], total: 1 })).toBe(true);
    expect(shouldUsePimPage({ items: [], total: 4 })).toBe(true);
  });
});
