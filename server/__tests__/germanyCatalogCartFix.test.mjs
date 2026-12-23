import { describe, it, expect, beforeEach } from "vitest";
import {
  buildInquiryHref,
  buildInquiryMessage,
  inquiryDraftMatches,
  inquiryMessageIsComplete,
  readInquiryRequest,
} from "@/lib/catalogInquiry";
import { sanitizeLocalCart } from "@/lib/cart/sanitize";
import { resolveLinePricing } from "@/lib/checkout/totals";
import { getProductById } from "@/lib/products/service";
import { readLocalCart, writeLocalCart, CART_STORAGE_KEY } from "@/lib/cart/storage";

const product = getProductById("bremsscheibe-280");

function memoryStorage() {
  const store = new Map();
  return {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(key, String(value));
    },
    removeItem(key) {
      store.delete(key);
    },
  };
}

describe("catalog inquiry transfer", () => {
  it("puts SKU, name and quantity into the query string before the hash", () => {
    const href = buildInquiryHref([
      {
        lineId: "bremsscheibe-280",
        productId: "bremsscheibe-280",
        name: "Bremsscheibe Vorderachse 280mm",
        sku: "BUZ-AUTO-000002",
        unitPrice: 34.9,
        qty: 2,
        variantIds: [],
        variantLabel: "",
        vatRate: 19,
      },
    ]);
    const url = new URL(href, "https://buzzard.local");
    expect(url.pathname).toBe("/hilfe/");
    expect(url.hash).toBe("#kontakt");
    expect(url.searchParams.get("anfrage")).toBe("1");
    expect(url.searchParams.get("message")).toContain("2x Bremsscheibe Vorderachse 280mm (BUZ-AUTO-000002)");
    expect(href.includes("#kontakt&message=")).toBe(false);
  });

  it("reads a correctly encoded query message and the old hash form", () => {
    const message = "Produktanfrage:\n2x Bremsscheibe Vorderachse 280mm (BUZ-AUTO-000002)";
    const encoded = encodeURIComponent(message);
    const fromQuery = readInquiryRequest({
      search: `?anfrage=1&message=${encoded}`,
      hash: "#kontakt",
    });
    expect(fromQuery.required).toBe(true);
    expect(fromQuery.message).toBe(message);

    const fromHash = readInquiryRequest({
      search: "?anfrage=1",
      hash: `#kontakt&message=${encoded}`,
    });
    expect(fromHash.message).toBe(message);
  });

  it("blocks an incomplete inquiry draft", () => {
    const expected = buildInquiryMessage([
      {
        lineId: "bremsscheibe-280",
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
    expect(inquiryMessageIsComplete(expected)).toBe(true);
    expect(inquiryDraftMatches(expected, expected)).toBe(true);
    expect(inquiryDraftMatches(`${expected}\nBitte Preis nennen.`, expected)).toBe(true);
    expect(inquiryDraftMatches("Hallo", expected)).toBe(false);
    expect(inquiryDraftMatches("", expected)).toBe(false);
  });
});

describe("local cart sanitization", () => {
  beforeEach(() => {
    globalThis.window = globalThis;
    globalThis.localStorage = memoryStorage();
  });

  it("keeps a valid catalog line and refreshes catalog fields", () => {
    expect(product?.sku).toBe("BUZ-AUTO-000002");
    const cleaned = sanitizeLocalCart([
      {
        lineId: "bremsscheibe-280",
        productId: "bremsscheibe-280",
        name: "stale name",
        sku: "BUZ-AUTO-000002",
        unitPrice: 1,
        qty: 2,
        variantIds: [],
        variantLabel: "",
        vatRate: 19,
      },
    ]);
    expect(cleaned).toHaveLength(1);
    expect(cleaned[0].sku).toBe("BUZ-AUTO-000002");
    expect(cleaned[0].name).toBe(product.name);
    expect(cleaned[0].qty).toBe(2);
    expect(cleaned[0].unitPrice).toBe(product.price);
  });

  it("drops unknown SKUs and mismatched SKUs", () => {
    const cleaned = sanitizeLocalCart([
      {
        lineId: "missing-product",
        productId: "missing-product",
        name: "Fake",
        sku: "NO-SUCH-SKU",
        unitPrice: 9,
        qty: 1,
        variantIds: [],
        variantLabel: "",
        vatRate: 19,
      },
      {
        lineId: "bremsscheibe-280",
        productId: "bremsscheibe-280",
        name: "Bremsscheibe Vorderachse 280mm",
        sku: "NO-SUCH-SKU",
        unitPrice: 34.9,
        qty: 1,
        variantIds: [],
        variantLabel: "",
        vatRate: 19,
      },
    ]);
    expect(cleaned).toEqual([]);
  });

  it("clamps quantity to available stock and rejects adds above stock", () => {
    expect(product.stock).toBe(24);
    const cleaned = sanitizeLocalCart([
      {
        lineId: "bremsscheibe-280",
        productId: "bremsscheibe-280",
        name: product.name,
        sku: product.sku,
        unitPrice: product.price,
        qty: 40,
        variantIds: [],
        variantLabel: "",
        vatRate: 19,
      },
    ]);
    expect(cleaned[0].qty).toBe(24);
    expect(resolveLinePricing("bremsscheibe-280", [], 24)).not.toBeNull();
    expect(resolveLinePricing("bremsscheibe-280", [], 25)).toBeNull();
    expect(resolveLinePricing("missing-product", [], 1)).toBeNull();
  });

  it("cleans invalid stored lines on read and keeps a valid reload", () => {
    writeLocalCart([
      {
        lineId: "missing-product",
        productId: "missing-product",
        name: "Fake",
        sku: "NO-SUCH-SKU",
        unitPrice: 9,
        qty: 1,
        variantIds: [],
        variantLabel: "",
        vatRate: 19,
      },
      {
        lineId: "bremsscheibe-280",
        productId: "bremsscheibe-280",
        name: product.name,
        sku: product.sku,
        unitPrice: product.price,
        qty: 1,
        variantIds: [],
        variantLabel: "",
        vatRate: 19,
      },
    ]);
    const stored = JSON.parse(localStorage.getItem(CART_STORAGE_KEY));
    expect(stored).toHaveLength(1);
    expect(stored[0].sku).toBe("BUZ-AUTO-000002");

    localStorage.setItem(
      CART_STORAGE_KEY,
      JSON.stringify([
        {
          lineId: "missing-product",
          productId: "missing-product",
          name: "Fake",
          sku: "NO-SUCH-SKU",
          unitPrice: 9,
          qty: 1,
          variantIds: [],
          variantLabel: "",
          vatRate: 19,
        },
        stored[0],
      ])
    );
    const reloaded = readLocalCart();
    expect(reloaded).toHaveLength(1);
    expect(reloaded[0].productId).toBe("bremsscheibe-280");
    expect(reloaded[0].qty).toBe(1);
    expect(JSON.parse(localStorage.getItem(CART_STORAGE_KEY))).toHaveLength(1);
  });
});
