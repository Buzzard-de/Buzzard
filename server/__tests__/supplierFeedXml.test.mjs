import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const { parseSupplierFeed } = require("../lib/supplierHub.js");

describe("supplier XML feed parsing", () => {
  it("keeps attributes beside the element fields", () => {
    const rows = parseSupplierFeed(
      "xml",
      `<products><product sku="BRK-1" currency="EUR"><name>Bremsbelag</name><cost_eur>12.5</cost_eur></product></products>`
    );
    expect(rows).toEqual([
      { name: "Bremsbelag", cost_eur: 12.5, "@_sku": "BRK-1", "@_currency": "EUR" },
    ]);
  });

  it("returns one product as a single-item list", () => {
    const rows = parseSupplierFeed(
      "xml",
      `<products><product><sku>ONE-1</sku><name>Pad</name><cost_eur>10</cost_eur><stock>3</stock><buzzard_sku>BZ-1</buzzard_sku></product></products>`
    );
    expect(rows).toEqual([
      { sku: "ONE-1", name: "Pad", cost_eur: 10, stock: 3, buzzard_sku: "BZ-1" },
    ]);
  });

  it("returns every product in a list and keeps the mapped field names", () => {
    const rows = parseSupplierFeed(
      "xml",
      `<products><product><sku>A</sku><name>A name</name></product><product><sku>B</sku><title>B title</title><price>4</price><quantity>2</quantity></product></products>`
    );
    expect(rows).toEqual([
      { sku: "A", name: "A name" },
      { sku: "B", title: "B title", price: 4, quantity: 2 },
    ]);
    const second = rows[1];
    expect(String(second.sku ?? second.id ?? second.SupplierSKU ?? "").trim()).toBe("B");
    expect(Number(second.cost_eur ?? second.cost ?? second.price ?? 0)).toBe(4);
    expect(Number(second.stock ?? second.quantity ?? 0)).toBe(2);
    expect(second.name ?? second.title ?? second.sku).toBe("B title");
  });

  it("reads SupplierSKU and BuzzardSKU from a catalog wrapper", () => {
    const rows = parseSupplierFeed(
      "xml",
      `<catalog><product><SupplierSKU>SUP-9</SupplierSKU><BuzzardSKU>BZ-9</BuzzardSKU></product></catalog>`
    );
    expect(rows).toEqual([{ SupplierSKU: "SUP-9", BuzzardSKU: "BZ-9" }]);
    const row = rows[0];
    expect(String(row.sku ?? row.id ?? row.SupplierSKU ?? "").trim()).toBe("SUP-9");
    expect(row.buzzard_sku ?? row.BuzzardSKU ?? row.product_sku).toBe("BZ-9");
  });

  it("returns an empty list for an empty body and an empty product", () => {
    expect(parseSupplierFeed("xml", "")).toEqual([]);
    expect(parseSupplierFeed("xml", "   ")).toEqual([]);
    expect(parseSupplierFeed("xml", "<products></products>")).toEqual([]);
    expect(parseSupplierFeed("xml", "<products><product></product></products>")).toEqual([]);
  });

  it("recovers a partial product from broken markup and drops non-XML text", () => {
    expect(parseSupplierFeed("xml", "<products><product><sku>X</sku></products>")).toEqual([{ sku: "X" }]);
    expect(parseSupplierFeed("xml", "not xml at all")).toEqual([]);
  });

  it("keeps a default-namespace product and does not treat a prefixed tag as products", () => {
    expect(
      parseSupplierFeed(
        "xml",
        `<products xmlns="urn:buzzard:supplier"><product sku="NS-2"><name>Default NS</name></product></products>`
      )
    ).toEqual([{ name: "Default NS", "@_sku": "NS-2" }]);
    expect(
      parseSupplierFeed(
        "xml",
        `<ns:products xmlns:ns="urn:buzzard:supplier"><ns:product><ns:sku>NS-1</ns:sku><ns:name>Namespaced</ns:name></ns:product></ns:products>`
      )
    ).toEqual([]);
  });
});
