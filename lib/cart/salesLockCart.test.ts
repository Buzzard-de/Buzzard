import { describe, expect, it } from "vitest";
import {
  cartFallbackCreatesOrder,
  catalogLineSurvivesCommerceFailure,
  mergeServerAndLocalLines,
} from "./salesLockCart";
import type { CartLineItem } from "./types";

function line(lineId: string, name: string, qty = 1): CartLineItem {
  return {
    lineId,
    productId: lineId,
    name,
    sku: lineId,
    unitPrice: 10,
    qty,
    variantIds: [],
    variantLabel: "",
    vatRate: 19,
  };
}

describe("sales lock cart fallback", () => {
  it("keeps a catalog line when sales are off and commerce does not know the product", () => {
    expect(catalogLineSurvivesCommerceFailure(false, "product_not_found")).toBe(true);
    expect(catalogLineSurvivesCommerceFailure(false, "not_visible")).toBe(true);
    expect(catalogLineSurvivesCommerceFailure(false, "commerce.addFailed")).toBe(true);
    expect(catalogLineSurvivesCommerceFailure(true, "product_not_found")).toBe(false);
    expect(cartFallbackCreatesOrder()).toBe(false);
  });

  it("does not drop the local line when the server cart is merged", () => {
    const before = [line("local-1", "Bremsscheibe", 2)];
    const merged = mergeServerAndLocalLines([line("server-1", "Server")], before);
    expect(merged.map((item) => item.lineId)).toEqual(["server-1", "local-1"]);
    expect(merged[1].qty).toBe(2);
  });

  it("lets the server quantity win for the same line and keeps the other local line", () => {
    const merged = mergeServerAndLocalLines(
      [{ ...line("same", "Server"), qty: 2 }],
      [line("same", "Local", 9), line("kept", "Kept")]
    );
    expect(merged).toHaveLength(2);
    expect(merged[0].qty).toBe(2);
    expect(merged[1].lineId).toBe("kept");
  });
});
