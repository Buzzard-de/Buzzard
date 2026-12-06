import { afterEach, describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  executeControlledPriceWrite,
  evaluatePriceWriteSafety,
  getPriceWriteAudit,
  clearPriceWriteState,
} = require("../lib/pricing/priceWriteGate.js");
const { quoteCommercialPrice } = require("../lib/commerce/commercialCore.js");
const { autoQuoteFromSupplierRecord } = require("../lib/pricing/pricingAutomationService.js");
const { evaluatePhase5PricingProfit } = require("../lib/platform/phase5PricingProfit.js");
const { PRODUCTION_SAFETY_LOCK } = require("../lib/commerce/productionSafetyLock.js");
const { evaluateEgress } = require("../lib/security/egressPolicy.js");

const SECRET = "price-secret-key";
const envBackup = { ...process.env };

function sandboxAdapter(calls) {
  return {
    async syncPrice() {
      calls.count += 1;
      return { ok: true, dryRun: true, live: false, sandbox: true, updated: 0 };
    },
  };
}

function validPayload(extra = {}) {
  return {
    productId: "DRY-SKU-001",
    sku: "DRY-SKU-001",
    market: "DE",
    currency: "EUR",
    marketplace: "amazon",
    supplierCost: 40,
    shippingCost: 6,
    marketplaceFee: 4,
    paymentFee: 1.2,
    returnReserve: 1,
    otherCost: 0,
    comparableMarketPrice: 90,
    category: { activeCategoryId: "cat-05", slug: "automotive" },
    productAllowlist: ["DRY-SKU-001"],
    ...extra,
  };
}

afterEach(() => {
  process.env = { ...envBackup };
  clearPriceWriteState();
});

describe("T-5.2 controlled price write", () => {
  it("keeps the existing quote and blocks a live write by default", async () => {
    process.env.BUZZARD_SALES_ENABLED = "0";
    process.env.REAL_SUPPLIER_LIVE_IMPORT = "0";
    delete process.env.BUZZARD_PRICE_WRITE_ARMED;
    const calls = { count: 0 };
    const direct = quoteCommercialPrice(validPayload());
    const result = await executeControlledPriceWrite(validPayload({ apiKey: SECRET }), {
      adapter: sandboxAdapter(calls),
    });
    expect(direct.ok).toBe(true);
    expect(calls.count).toBe(0);
    expect(result.written).toBe(false);
    expect(result.liveVerified).toBe(false);
    expect(result.customerPriceChanged).toBe(false);
    expect(result.code).toBe("RATE_WAITING");
    expect(result.finalPrice).toBeNull();
    expect(JSON.stringify(result)).not.toContain(SECRET);
    expect(JSON.stringify(getPriceWriteAudit())).not.toContain(SECRET);
    const report = evaluatePhase5PricingProfit();
    expect(report.checks.find((check) => check.id === "PRICE_LIVE_WRITE").status).toBe("BLOCKED_EXTERNAL");
    expect(report.checks.find((check) => check.id === "PRICE_MARGIN_AUTO_11").ok).toBe(true);
  });

  it("dry-run uses the current formula and does not write externally", async () => {
    const auto = autoQuoteFromSupplierRecord(
      { supplier_price: { amount: 40 }, comparable_market_price: 90, return_reserve: 1 },
      { category: { activeCategoryId: "cat-05", slug: "automotive" } }
    );
    const calls = { count: 0 };
    const result = await executeControlledPriceWrite(validPayload({
      priceWriteArmed: true,
      supplierCost: auto.components.supplierCost,
      shippingCost: auto.components.shippingCost,
      marketplaceFee: auto.components.marketplaceFee,
      paymentFee: auto.components.paymentFee,
      returnReserve: auto.components.returnReserve,
    }), { adapter: sandboxAdapter(calls) });
    expect(auto.quote.ok).toBe(true);
    expect(result.ok).toBe(false);
    expect(result.code).toBe("RATE_WAITING");
    expect(result.written).toBe(false);
    expect(result.externalWriteAttempted).toBe(false);
    expect(result.live).toBe(false);
    expect(result.finalPrice).toBeNull();
    expect(result.estimatePrice).toBe(auto.quote.finalRecommendedPrice);
    expect(result.netProfit).toBe(auto.quote.netProfit);
    expect(result.targetMargin).toBe(auto.quote.targetMargin);
    expect(calls.count).toBe(0);
  });

  it("rejects a loss, a zero price, and an incomplete payload", async () => {
    const calls = { count: 0 };
    const loss = await executeControlledPriceWrite(validPayload({
      supplierCost: 80,
      comparableMarketPrice: 82,
      category: { slug: "textil" },
    }), { adapter: sandboxAdapter(calls) });
    const zero = await executeControlledPriceWrite(validPayload({ amount: 0 }), { adapter: sandboxAdapter(calls) });
    const negative = await executeControlledPriceWrite(validPayload({ supplierCost: -5 }), { adapter: sandboxAdapter(calls) });
    const incomplete = await executeControlledPriceWrite(validPayload({ shippingCost: undefined }), {
      adapter: sandboxAdapter(calls),
    });
    expect(loss.code).toBe("price_not_viable");
    expect(zero.code).toBe("invalid_price");
    expect(negative.code).toBe("invalid_price");
    expect(incomplete.code).toBe("incomplete_price");
    expect(calls.count).toBe(0);
  });

  it("fails closed for unknown market, currency, product, and marketplace", async () => {
    const calls = { count: 0 };
    const market = await executeControlledPriceWrite(validPayload({ market: "ZZ" }), { adapter: sandboxAdapter(calls) });
    const currency = await executeControlledPriceWrite(validPayload({ currency: "XYZ" }), { adapter: sandboxAdapter(calls) });
    const knownButNotEur = await executeControlledPriceWrite(validPayload({ currency: "USD" }), { adapter: sandboxAdapter(calls) });
    const product = await executeControlledPriceWrite(validPayload({ sku: "NOT-LISTED", productAllowlist: ["DRY-SKU-001"] }), {
      adapter: sandboxAdapter(calls),
    });
    const marketplace = await executeControlledPriceWrite(validPayload({ marketplace: "shopify" }), {
      adapter: sandboxAdapter(calls),
    });
    expect(market.code).toBe("unknown_market");
    expect(currency.code).toBe("unknown_currency");
    expect(knownButNotEur.code).toBe("currency_not_applicable");
    expect(product.code).toBe("unknown_product");
    expect(marketplace.code).toBe("unknown_marketplace");
    expect(calls.count).toBe(0);
  });

  it("blocks writes when sales are on, the lock is off, or arming is missing", async () => {
    const calls = { count: 0 };
    process.env.BUZZARD_SALES_ENABLED = "1";
    const sales = await executeControlledPriceWrite(validPayload({ priceWriteArmed: true, dryRun: false }), {
      adapter: sandboxAdapter(calls),
    });
    expect(sales.code).toBe("sales_locked");
    expect(evaluatePriceWriteSafety(false).code).toBe("production_safety_lock");
    expect(PRODUCTION_SAFETY_LOCK).toBe(true);
    process.env.BUZZARD_SALES_ENABLED = "0";
    clearPriceWriteState();
    const unarmed = await executeControlledPriceWrite(validPayload({ dryRun: false }), { adapter: sandboxAdapter(calls) });
    expect(unarmed.code).toBe("RATE_WAITING");
    expect(unarmed.finalPrice).toBeNull();
    expect(calls.count).toBe(0);
  });

  it("keeps a supplier credential from opening a price write", async () => {
    process.env.AMAZON_SP_API_CLIENT_ID = "configured-but-not-armed";
    process.env.REAL_SUPPLIER_LIVE_IMPORT = "0";
    const calls = { count: 0 };
    const result = await executeControlledPriceWrite(validPayload(), { adapter: sandboxAdapter(calls) });
    expect(result.written).toBe(false);
    expect(result.code).toBe("RATE_WAITING");
    expect(result.finalPrice).toBeNull();
    expect(calls.count).toBe(0);
  });

  it("lets egress DENY stop an armed external write", async () => {
    const calls = { count: 0 };
    const decision = evaluateEgress({
      destinationUrl: "https://pricing.marketplace.invalid/v1/prices",
      payload: { classification: "public" },
    });
    expect(decision.allowed).toBe(false);
    const result = await executeControlledPriceWrite(validPayload({
      priceWriteArmed: true,
      dryRun: false,
      apiKey: SECRET,
    }), { adapter: sandboxAdapter(calls) });
    expect(result.code).toBe("RATE_WAITING");
    expect(result.finalPrice).toBeNull();
    expect(result.externalWriteAttempted).toBe(false);
    expect(result.liveVerified).toBe(false);
    expect(result.customerPriceChanged).toBe(false);
    expect(calls.count).toBe(0);
    expect(JSON.stringify(getPriceWriteAudit())).not.toContain(SECRET);
  });

  it("does not repeat a dry-run adapter call", async () => {
    const calls = { count: 0 };
    const payload = validPayload({ priceWriteArmed: true });
    const adapter = sandboxAdapter(calls);
    const first = await executeControlledPriceWrite(payload, { adapter });
    const second = await executeControlledPriceWrite(payload, { adapter });
    expect(first.code).toBe("RATE_WAITING");
    expect(first.finalPrice).toBeNull();
    expect(second.code).toBe("RATE_WAITING");
    expect(second.externalWriteAttempted).toBe(false);
    expect(calls.count).toBe(0);
  });

  it("blocks an armed write while supplier live import is on", async () => {
    process.env.REAL_SUPPLIER_LIVE_IMPORT = "1";
    const calls = { count: 0 };
    const result = await executeControlledPriceWrite(validPayload({ priceWriteArmed: true, dryRun: false }), {
      adapter: sandboxAdapter(calls),
    });
    expect(result.code).toBe("supplier_live_import_locked");
    expect(calls.count).toBe(0);
  });
});
