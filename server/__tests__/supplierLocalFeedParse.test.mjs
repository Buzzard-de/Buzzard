import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const { XmlSupplierAdapter } = require("../lib/supplier/xmlSupplierAdapter.js");
const { CsvSupplierAdapter } = require("../lib/supplier/csvSupplierAdapter.js");

const XML = `<?xml version="1.0"?>
<products>
  <product>
    <sku>XML-LOCAL-1</sku>
    <name>Bremsbelag</name>
    <price>12.5</price>
    <currency>EUR</currency>
    <stock>4</stock>
    <brand>ATE</brand>
    <gtin>4006381333931</gtin>
    <category>automotive/bremssystem</category>
  </product>
  <product>
    <name>Missing sku</name>
  </product>
</products>`;

const CSV = `sku,name,price,currency,stock,brand,gtin,category
CSV-LOCAL-1,Bremsbelag,9.5,EUR,2,ATE,4006381333931,automotive/bremssystem
,Missing sku,1,EUR,1,ATE,4006381333931,automotive/bremssystem
BAD,row`;

describe("local supplier feed parse", () => {
  it("parses a local XML feed and rejects a row without a sku", () => {
    const adapter = new XmlSupplierAdapter();
    const parsed = adapter.parseLocalFeed(XML);
    expect(adapter.networkBlocked).toBe(true);
    expect(parsed.ok).toBe(true);
    expect(parsed.live).toBe(false);
    expect(parsed.networkAttempted).toBe(false);
    expect(parsed.records).toHaveLength(1);
    expect(parsed.records[0]).toMatchObject({
      sku: "XML-LOCAL-1",
      title: "Bremsbelag",
      brand: "ATE",
      price: 12.5,
      currency: "EUR",
      stock: 4,
      category: "automotive/bremssystem",
      gtin: "4006381333931",
    });
    expect(parsed.rejected).toEqual([{ index: 1, code: "sku_required" }]);
  });

  it("parses a local CSV feed and rejects a short row", () => {
    const parsed = new CsvSupplierAdapter().parseLocalFeed(CSV);
    expect(parsed.ok).toBe(true);
    expect(parsed.live).toBe(false);
    expect(parsed.networkAttempted).toBe(false);
    expect(parsed.records[0]).toMatchObject({
      sku: "CSV-LOCAL-1",
      title: "Bremsbelag",
      price: 9.5,
      stock: 2,
      category: "automotive/bremssystem",
    });
    expect(parsed.rejected.map((row) => row.code)).toEqual(["sku_required", "column_mismatch"]);
  });

  it("does not fetch a URL and rejects an empty or headerless feed", () => {
    const xml = new XmlSupplierAdapter();
    const remote = xml.parseLocalFeed("https://supplier.example/feed.xml");
    expect(remote).toMatchObject({ ok: false, code: "network_blocked", networkAttempted: false, live: false });
    expect(xml.parseLocalFeed("   ")).toMatchObject({ ok: false, code: "empty_feed" });
    expect(xml.parseLocalFeed("<products></products>")).toMatchObject({ ok: false, code: "no_valid_rows" });
    expect(new CsvSupplierAdapter().parseLocalFeed("name,price\nPad,1")).toMatchObject({ ok: false, code: "malformed_feed" });
  });
});
