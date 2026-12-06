import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const { quote } = require("../lib/buzzardNative/core/specialists/pricingEngine.js");
const { CATEGORY_TARGET_MARGIN, MIN_NET_PROFIT_EUR, MARKET_UNDERCUT_EUR } = require("../lib/commerce/pricingPolicy.js");
const { createPriceQuoteStore, quoteProduct, listPriceHistory } = require("../lib/pricing/priceQuoteHistory.js");

const COSTS = {
  supplierCost: 40,
  shippingCost: 6,
  marketplaceFee: 4,
  paymentFee: 1.2,
  returnReserve: 1,
  otherCost: 0,
  comparableMarketPrice: 90,
  country: "DE",
  category: { activeCategoryId: "cat-05", slug: "automotive" },
};

describe("product price quote history", () => {
  it("explains an automotive quote from the central rules and keeps a history", () => {
    const store = createPriceQuoteStore({ dbPath: "/tmp/buzzard-test-sqlite/price-quote.sqlite" });
    store.db.prepare(`DELETE FROM price_quote_history`).run();
    const first = quoteProduct(store, { sku: "PAD-1", ...COSTS });
    expect(first.ok).toBe(true);
    expect(first.livePriceWrite).toBe(false);
    expect(first.customerPriceChanged).toBe(false);
    expect(first.currency).toBe("EUR");
    expect(first.rounding).toBe("HALF_UP_CENT");
    expect(first.explanation.treatedMissingAsZero).toBe(false);
    expect(first.explanation.targetMargin).toBe(CATEGORY_TARGET_MARGIN.automotive);
    expect(first.explanation.minNetProfitEur).toBe(MIN_NET_PROFIT_EUR);
    expect(first.explanation.marketUndercutEur).toBe(MARKET_UNDERCUT_EUR);
    expect(first.explanation.steps.find((step) => step.step === "vat").country).toBe("DE");
    expect(first.netProfit).toBeGreaterThanOrEqual(0.5);
    expect(first.finalRecommendedPrice).toBeLessThanOrEqual(89.9);

    const second = quoteProduct(store, { sku: "PAD-1", ...COSTS, supplierCost: 30 });
    expect(second.priceChanged).toBe(true);
    expect(second.previousRecommendedCents).toBe(first.recommendedCents);
    expect(second.customerPriceChanged).toBe(false);
    expect(listPriceHistory(store, "PAD-1")).toHaveLength(2);
  });

  it("does not treat a missing cost as zero", () => {
    const store = createPriceQuoteStore({ dbPath: "/tmp/buzzard-test-sqlite/price-quote.sqlite" });
    const missing = quoteProduct(store, { sku: "PAD-2", supplierCost: 40, comparableMarketPrice: 90 });
    expect(missing.ok).toBe(false);
    expect(missing.code).toBe("SUPPLIER_DATA_INCOMPLETE");
    expect(missing.finalRecommendedPrice).toBeNull();
    expect(missing.shippingCost).toBeNull();
    expect(missing.explanation.treatedMissingAsZero).toBe(false);
    expect(missing.unknown).toContain("shippingCost");
    expect(quoteProduct(store, COSTS).code).toBe("PRODUCT_REQUIRED");
  });

  it("reads the drinks margin from the same policy", () => {
    const priced = quote({
      supplierCost: 10,
      shipping: 1,
      marketplaceCommission: 1,
      vat: 1,
      returnReserve: 0.2,
      paymentFees: 0.2,
      category: "drinks",
    });
    expect(priced.targetMargin).toBe(CATEGORY_TARGET_MARGIN.drinks);
    expect(priced.livePublish).toBe(false);
  });
});
