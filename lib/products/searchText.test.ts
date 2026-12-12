import { describe, expect, it } from "vitest";
import { searchProducts } from "./service";
import { textMatchesQuery } from "./searchText";

describe("catalog text search", () => {
  it("matches a stored brake-disc title from the query bremse", () => {
    expect(textMatchesQuery("Bremsscheibe Vorderachse 280mm", "bremse")).toBe(true);
    expect(textMatchesQuery("Bremsen", "bremse")).toBe(true);
    expect(textMatchesQuery("Ölfilter", "bremse")).toBe(false);
  });

  it("finds the existing brake disc and does not invent a product", () => {
    const result = searchProducts("bremse");
    expect(result.total).toBeGreaterThan(0);
    expect(result.items.some((item) => item.sku === "BUZ-AUTO-000002")).toBe(true);
    expect(result.items.every((item) => item.sku.startsWith("BUZ-"))).toBe(true);
  });
});
