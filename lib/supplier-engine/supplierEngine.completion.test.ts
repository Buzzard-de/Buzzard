import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.BUZZARD_SUPPLIER_PERSISTENCE = "0";
  process.env.BUZZARD_SALES_ENABLED = "0";
  process.env.SUPPLIER_NETWORK_ENABLED = "0";
  process.env.SUPPLIER_ORDER_NETWORK_ENABLED = "0";
  process.env.STOCK_BUY = "BLOCKED";
});

import {
  applySupplierCredit,
  discoverSupplier,
  discoverSuppliers,
  getSupplierCreditBalance,
  getSupplierEngineSafetyState,
  ingestSupplierCsvLocal,
  ingestSupplierManualLocal,
  ingestSupplierXmlLocal,
  listSupplierCreditEntries,
  openSupplierCreditAccount,
  parseSupplierCsvLocal,
  parseSupplierXmlLocal,
  purchaseFromSupplier,
  readSupplierPriceFeed,
  readSupplierStockAndPriceFeeds,
  readSupplierStockFeed,
  recordSupplierCreditNote,
  requestSupplierStockBuy,
  resetSupplierCreditLedger,
  runSupplierApiAdapterDryRun,
  selectSupplierForOffer,
  selectSupplierFromOffers,
  TEST_SUPPLIER_ID,
} from "./index";
import { getProduct } from "@/lib/product-engine";
import { getTestCsvFeed, getTestXmlFeed } from "./fixtures";

function assertDryRunShape(result: { ok: boolean; live: false; dryRun: true }) {
  expect(result.live).toBe(false);
  expect(result.dryRun).toBe(true);
}

describe("Supplier Engine completion — safety", () => {
  it("keeps live false, sales closed, and STOCK_BUY blocked", () => {
    const safety = getSupplierEngineSafetyState();
    assertDryRunShape(safety);
    expect(safety.data?.live).toBe(false);
    expect(safety.data?.salesEnabled).toBe(false);
    expect(safety.data?.stockBuy).toBe("BLOCKED");
    expect(safety.data?.networkEnabled).toBe(false);
    expect(safety.data?.orderNetworkEnabled).toBe(false);

    const buy = requestSupplierStockBuy({ supplierId: TEST_SUPPLIER_ID, sku: "TSA-TIRE-225-45-17", quantity: 1 });
    assertDryRunShape(buy);
    expect(buy.ok).toBe(false);
    expect(buy.code).toBe("STOCK_BUY_BLOCKED");
    expect(buy.data?.purchased).toBe(false);

    const purchase = purchaseFromSupplier({ supplierId: TEST_SUPPLIER_ID, orderId: "ORD-DRY-1" });
    assertDryRunShape(purchase);
    expect(purchase.ok).toBe(false);
    expect(purchase.code).toBe("REAL_PURCHASE_BLOCKED");
    expect(purchase.data?.realMoneyMovement).toBe(false);
  });

  it("does not call fetch", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    await runSupplierApiAdapterDryRun(TEST_SUPPLIER_ID, "products");
    await ingestSupplierXmlLocal(TEST_SUPPLIER_ID);
    await ingestSupplierCsvLocal(TEST_SUPPLIER_ID);
    await readSupplierStockAndPriceFeeds(TEST_SUPPLIER_ID, { integrationType: "api" });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});

describe("Supplier Engine completion — API adapter path", () => {
  it("fetches fixture products through the API adapter in dry-run", async () => {
    const result = await runSupplierApiAdapterDryRun(TEST_SUPPLIER_ID, "products");
    assertDryRunShape(result);
    expect(result.ok).toBe(true);
    expect(result.data?.source).toBe("api");
    expect(result.data?.records.length).toBe(4);
  });

  it("fetches stock and prices through the API adapter", async () => {
    const stock = await runSupplierApiAdapterDryRun(TEST_SUPPLIER_ID, "stock");
    const prices = await runSupplierApiAdapterDryRun(TEST_SUPPLIER_ID, "prices");
    expect(stock.ok).toBe(true);
    expect(prices.ok).toBe(true);
    expect(stock.data?.records.length).toBe(4);
    expect(prices.data?.records[0]).toHaveProperty("supplier_price");
  });
});

describe("Supplier Engine completion — XML integration", () => {
  it("parses the local XML fixture", () => {
    const result = parseSupplierXmlLocal(getTestXmlFeed(TEST_SUPPLIER_ID));
    assertDryRunShape(result);
    expect(result.ok).toBe(true);
    expect(result.data?.records).toHaveLength(4);
    expect(result.data?.records[0].article_number).toBe("TSA-TIRE-225-45-17");
  });

  it("parses attributes, CDATA, and item tags", () => {
    const xml = `<catalog><item sku="LOC-1"><title><![CDATA[Quoted, title]]></title><stock_qty>3</stock_qty><price_net>9.5</price_net></item></catalog>`;
    const result = parseSupplierXmlLocal(xml);
    expect(result.ok).toBe(true);
    expect(result.data?.records[0].sku).toBe("LOC-1");
    expect(result.data?.records[0].title).toBe("Quoted, title");
    expect(result.data?.records[0].stock_qty).toBe(3);
  });

  it("blocks XXE and malformed XML", () => {
    const xxe = parseSupplierXmlLocal(`<?xml version="1.0"?><!DOCTYPE foo [<!ENTITY xxe SYSTEM "file:///etc/passwd">]><catalog><product><title>&xxe;</title></product></catalog>`);
    expect(xxe.ok).toBe(false);
    expect(xxe.code).toBe("XXE_BLOCKED");
    expect(xxe.live).toBe(false);

    const malformed = parseSupplierXmlLocal("<broken><product>");
    expect(malformed.ok).toBe(false);
    expect(malformed.code).toBe("MALFORMED_XML");
  });

  it("ingests XML through the connector without network", async () => {
    const result = await ingestSupplierXmlLocal(TEST_SUPPLIER_ID);
    assertDryRunShape(result);
    expect(result.ok).toBe(true);
    expect(result.data?.records).toHaveLength(4);
  });
});

describe("Supplier Engine completion — CSV integration", () => {
  it("parses the local CSV fixture", () => {
    const result = parseSupplierCsvLocal(getTestCsvFeed(TEST_SUPPLIER_ID));
    assertDryRunShape(result);
    expect(result.ok).toBe(true);
    expect(result.data?.records).toHaveLength(4);
    expect(result.data?.records[0].price_net).toBe(55.79);
  });

  it("keeps quoted delimiters inside a field", () => {
    const csv = 'article_number,title,price_net,stock_qty\nA1,"Pad, front",10.5,2\nA2,"Disc ""280""",20,4';
    const result = parseSupplierCsvLocal(csv);
    expect(result.ok).toBe(true);
    expect(result.data?.records[0].title).toBe("Pad, front");
    expect(result.data?.records[1].title).toBe('Disc "280"');
  });

  it("ingests CSV through the connector", async () => {
    const result = await ingestSupplierCsvLocal(TEST_SUPPLIER_ID);
    assertDryRunShape(result);
    expect(result.ok).toBe(true);
    expect(result.data?.source).toBe("csv");
    expect(result.data?.records).toHaveLength(4);
  });
});

describe("Supplier Engine completion — manual import", () => {
  it("accepts admin-imported records locally", async () => {
    const result = await ingestSupplierManualLocal(TEST_SUPPLIER_ID, [
      { supplier_sku: "MAN-001", title: "Manual Product", stock: 5, price_net: 9.99 },
    ]);
    assertDryRunShape(result);
    expect(result.ok).toBe(true);
    expect(result.data?.records).toHaveLength(1);
    expect(result.data?.source).toBe("manual");
  });
});

describe("Supplier Engine completion — discovery", () => {
  it("discovers local registry suppliers without live search", () => {
    const result = discoverSuppliers({ query: "TEST_SUPPLIER" });
    assertDryRunShape(result);
    expect(result.ok).toBe(true);
    expect(result.data?.source).toBe("local");
    expect(result.data?.suppliers.some((s) => s.supplierId === TEST_SUPPLIER_ID)).toBe(true);
    expect(result.data?.suppliers.every((s) => s.live === false)).toBe(true);
  });

  it("filters by market and integration type", () => {
    const xml = discoverSuppliers({ market: "DE", integrationType: "xml" });
    expect(xml.ok).toBe(true);
    expect(xml.data?.suppliers.every((s) => s.integrationTypes.includes("xml"))).toBe(true);

    const one = discoverSupplier(TEST_SUPPLIER_ID);
    expect(one.ok).toBe(true);
    expect(one.data?.supplierId).toBe(TEST_SUPPLIER_ID);
  });
});

describe("Supplier Engine completion — selection", () => {
  it("selects a supplier offer for a catalog product", () => {
    const product = getProduct("reifen-pilot-sport");
    expect(product).toBeDefined();
    const result = selectSupplierForOffer({ product: product!, countryCode: "DE" });
    assertDryRunShape(result);
    expect(result.ok).toBe(true);
    expect(result.data?.supplierId).toBeTruthy();
    expect(result.data?.sku).toBeTruthy();
    expect(result.data?.stock).toBeGreaterThan(0);
    expect(result.data?.source).toBe("selection:dry-run");
  });

  it("selects the cheapest in-stock offer from local snapshots", () => {
    const result = selectSupplierFromOffers([
      { supplierId: "B", sku: "SKU-1", cost: 12, stock: 4, source: "csv:dry-run" },
      { supplierId: "A", sku: "SKU-1", cost: 9, stock: 0, source: "xml:dry-run" },
      { supplierId: "C", sku: "SKU-1", cost: 10, stock: 8, source: "api:dry-run" },
    ]);
    expect(result.ok).toBe(true);
    expect(result.data?.supplierId).toBe("C");
    expect(result.data?.cost).toBe(10);
  });
});

describe("Supplier Engine completion — stock and price feeds", () => {
  it("reads stock and price feeds for api/xml/csv without charging", async () => {
    for (const integrationType of ["api", "xml", "csv"] as const) {
      const stock = await readSupplierStockFeed(TEST_SUPPLIER_ID, { integrationType });
      const prices = await readSupplierPriceFeed(TEST_SUPPLIER_ID, { integrationType });
      const both = await readSupplierStockAndPriceFeeds(TEST_SUPPLIER_ID, { integrationType });
      assertDryRunShape(stock);
      assertDryRunShape(prices);
      expect(stock.ok).toBe(true);
      expect(prices.ok).toBe(true);
      expect(both.ok).toBe(true);
      expect(stock.data?.offers.length).toBe(4);
      expect(prices.data?.chargeable).toBe(false);
      expect(prices.data?.offers[0].sku).toBeTruthy();
      expect(prices.data?.offers[0].cost).toBeGreaterThan(0);
      expect(stock.data?.offers[0].stock).toBeGreaterThanOrEqual(0);
    }
  });
});

describe("Supplier Engine completion — credit tracking", () => {
  beforeEach(() => resetSupplierCreditLedger());
  afterEach(() => resetSupplierCreditLedger());

  it("opens a local ledger, records a credit note, and applies credit without money movement", () => {
    const opened = openSupplierCreditAccount(TEST_SUPPLIER_ID, { limit: 100, currency: "EUR" });
    assertDryRunShape(opened);
    expect(opened.ok).toBe(true);
    expect(opened.data?.balance).toBe(0);
    expect(opened.data?.available).toBe(100);

    const applied = applySupplierCredit({
      supplierId: TEST_SUPPLIER_ID,
      amount: 40,
      orderId: "ORD-DRY-1",
      sku: "TSA-TIRE-225-45-17",
    });
    expect(applied.ok).toBe(true);
    expect(applied.data?.account.balance).toBe(40);
    expect(applied.data?.account.available).toBe(60);

    const note = recordSupplierCreditNote({
      supplierId: TEST_SUPPLIER_ID,
      amount: 15,
      orderId: "ORD-DRY-1",
      reason: "return credit",
    });
    expect(note.ok).toBe(true);
    expect(note.data?.account.balance).toBe(25);

    const balance = getSupplierCreditBalance(TEST_SUPPLIER_ID);
    expect(balance.data?.realMoneyMovement).toBe(false);
    expect(balance.data?.balance).toBe(25);

    const ledger = listSupplierCreditEntries(TEST_SUPPLIER_ID);
    expect(ledger.data?.length).toBeGreaterThanOrEqual(3);
    expect(ledger.data?.every((row) => row.live === false && row.dryRun === true)).toBe(true);
  });

  it("rejects credit over the local limit", () => {
    openSupplierCreditAccount(TEST_SUPPLIER_ID, { limit: 10 });
    const over = applySupplierCredit({ supplierId: TEST_SUPPLIER_ID, amount: 11 });
    expect(over.ok).toBe(false);
    expect(over.code).toBe("CREDIT_LIMIT_EXCEEDED");
    expect(over.live).toBe(false);
  });
});
