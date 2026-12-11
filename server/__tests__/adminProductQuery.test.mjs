import { describe, expect, it } from "vitest";
import { adminProductMatchesQuery } from "../../lib/admin/productQuery.ts";

describe("admin product query fold", () => {
  const oil = { name: "Ölfilter", sku: "OF-1" };
  const street = { name: "Hauptstraße", sku: "ST-1" };
  const brake = { name: "Bremsscheibe", sku: "BR-1" };

  it("matches both German spellings and leaves other products out", () => {
    expect(adminProductMatchesQuery(oil, "oelfilter")).toBe(true);
    expect(adminProductMatchesQuery({ name: "Oelfilter", sku: "OF-2" }, "Ölfilter")).toBe(true);
    expect(adminProductMatchesQuery(street, "strasse")).toBe(true);
    expect(adminProductMatchesQuery({ name: "Hauptstrasse", sku: "ST-2" }, "Straße")).toBe(true);
    expect(adminProductMatchesQuery(brake, "oelfilter")).toBe(false);
    expect(adminProductMatchesQuery(oil, "OF-1")).toBe(true);
    expect(adminProductMatchesQuery(oil, "   ")).toBe(true);
  });
});
