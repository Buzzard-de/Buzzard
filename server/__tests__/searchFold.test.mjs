import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import { filterProducts } from "../../lib/products/service.ts";

const require = createRequire(import.meta.url);
const { foldSearchText } = require("../../lib/search/fold.js");
const { searchAndSort } = require("../lib/pim/catalogSearchSort.js");

describe("german search fold", () => {
  it("matches Ölfilter with an ascii query and does not write a catalog", () => {
    expect(foldSearchText("Ölfilter")).toBe("oelfilter");
    expect(foldSearchText("Straße")).toBe("strasse");
    const found = searchAndSort(
      [{ sku: "OF-1", title: "Ölfilter", categoryId: "cat-05-02", price: 10, stock: 2 }],
      { q: "oelfilter" }
    );
    expect(found.backend).toBe("memory");
    expect(found.liveIndex).toBe(false);
    expect(found.items.map((item) => item.sku)).toEqual(["OF-1"]);
    expect(searchAndSort([{ sku: "OF-1", title: "Ölfilter" }], { q: "bremse" }).total).toBe(0);
  });

  it("finds the homepage card when the query uses oe for ö", () => {
    const items = filterProducts(
      [
        {
          id: "local-filter",
          sku: "OF-1",
          eanGtin: "",
          brand: "Nord",
          name: "Ölfilter",
          categoryId: "cat-05-02",
          attributes: { fitment: "Motor" },
        },
      ],
      "alle",
      "oelfilter",
      null
    );
    expect(items.map((item) => item.sku)).toEqual(["OF-1"]);
  });
});
