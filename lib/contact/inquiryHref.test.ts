import { describe, expect, it } from "vitest";
import { buildCatalogInquiryHref } from "./inquiryHref";

describe("catalog inquiry link", () => {
  it("puts the product lines in the query so the contact form can read them", () => {
    const href = buildCatalogInquiryHref([
      {
        lineId: "line-1",
        productId: "bremsscheibe-280",
        name: "Bremsscheibe Vorderachse 280mm",
        sku: "BUZ-AUTO-000002",
        unitPrice: 34.9,
        qty: 1,
        variantIds: [],
        variantLabel: "",
        vatRate: 19,
      },
    ]);
    const url = new URL(href, "http://localhost");
    expect(url.pathname).toBe("/hilfe/");
    expect(url.hash).toBe("#kontakt");
    expect(url.searchParams.get("anfrage")).toBe("1");
    expect(url.searchParams.get("message")).toContain("BUZ-AUTO-000002");
    expect(href.includes("#kontakt&message=")).toBe(false);
  });
});
