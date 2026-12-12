import { describe, expect, it } from "vitest";
import { mergeServerAndLocalLines } from "./mergeLines";
import type { CartLineItem } from "./types";

function line(lineId: string, name: string): CartLineItem {
  return {
    lineId,
    productId: lineId,
    name,
    sku: lineId,
    unitPrice: 10,
    qty: 1,
    variantIds: [],
    variantLabel: "",
    vatRate: 19,
  };
}

describe("mergeServerAndLocalLines", () => {
  it("keeps a catalog product when the commerce cart does not know it", () => {
    const merged = mergeServerAndLocalLines(
      [line("server-1", "Server")],
      [line("bremsscheibe-280", "Bremsscheibe")]
    );
    expect(merged.map((item) => item.lineId)).toEqual(["server-1", "bremsscheibe-280"]);
  });

  it("lets the server line win when both carts have the same line", () => {
    const merged = mergeServerAndLocalLines(
      [{ ...line("same", "Server"), qty: 2 }],
      [{ ...line("same", "Local"), qty: 9 }]
    );
    expect(merged).toHaveLength(1);
    expect(merged[0].qty).toBe(2);
  });
});
