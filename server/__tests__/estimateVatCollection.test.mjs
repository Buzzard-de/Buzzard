import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const { estimateVat, quoteLocalTax, vatCollectionDecision } = require("../lib/commerce/ab27Tax.js");
const { localViesAdapter } = require("../lib/commerce/viesAdapter.js");
const { quoteCommercialPrice } = require("../lib/commerce/commercialCore.js");
const { createStore, placeCustomerOrder } = require("../lib/commerce/isolatedOrder.js");
const { createPaymentStore, recordPayment } = require("../lib/finance/localPaymentLedger.js");
const { profit } = require("../lib/commerce/marginEngine.js");
const { postNetIncome, resetPools } = require("../lib/commerce/taxPools.js");

const LINE = {
  sku: "PAD-1",
  quantity: 1,
  supplierCost: 40,
  shippingCost: 6,
  marketplaceFee: 4,
  paymentFee: 1.2,
  returnReserve: 1,
  otherCost: 0,
  comparableMarketPrice: 90,
  category: { activeCategoryId: "cat-05", slug: "automotive" },
};

describe("estimateVat collection boundary", () => {
  it("blocks snapshot tax from payment, orders, zero-fill, and unverified B2B advantage", () => {
    const snapshot = estimateVat({ country: "DE", netAmount: 100 });
    const decision = vatCollectionDecision(snapshot);
    expect(snapshot.vat).toBe(19);
    expect(snapshot.chargeable).toBe(false);
    expect(snapshot.vatRateVerified).toBe(false);
    expect(decision).toMatchObject({
      code: "RATE_WAITING",
      chargeable: false,
      vat: null,
      gross: null,
      advantageApplied: false,
      treatedMissingAsZero: false,
    });

    const quote = quoteCommercialPrice({ ...LINE, country: "DE" });
    expect(quote.finalRecommendedPrice).toEqual(expect.any(Number));
    expect(quote.collectableGross).toBeNull();
    expect(quote.chargeable).toBe(false);

    const orders = createStore({ dbPath: "/tmp/buzzard-test-sqlite/vat-collection-order.sqlite" });
    const order = placeCustomerOrder(orders, {
      customer: { id: "cust-vat", country: "DE", postalCode: "10115" },
      lines: [LINE],
    });
    const price = order.lines[0].priceSnapshot;
    expect(price.taxCode).toBe("RATE_WAITING");
    expect(price.vatCents).toBeNull();
    expect(price.collectableCents).toBeNull();
    expect(order.payableCents).toBeNull();
    expect(order.taxChargeable).toBe(false);
    expect(price.grossCents).toBeGreaterThan(0);

    const payments = createPaymentStore({ dbPath: "/tmp/buzzard-test-sqlite/vat-collection-pay.sqlite" });
    const blocked = recordPayment(payments, {
      orderId: order.orderId,
      amountCents: price.grossCents,
      orderTotalCents: price.grossCents,
      taxGoverned: true,
      taxChargeable: price.chargeable,
      vatRateVerified: price.vatRateVerified,
      rateStatus: price.rateStatus,
      priceSnapshot: price,
    });
    expect(blocked).toMatchObject({ code: "TAX_NOT_CHARGEABLE", chargeable: false, captured: false, moneyMoved: false });

    const waiting = recordPayment(payments, {
      orderId: order.orderId,
      amountCents: price.grossCents,
      orderTotalCents: price.grossCents,
      taxGoverned: true,
      rateStatus: "RATE_WAITING",
      taxChargeable: false,
      vatRateVerified: false,
    });
    expect(waiting.code).toBe("TAX_NOT_CHARGEABLE");

    const missing = quoteLocalTax({
      country: "DE",
      deliveryCountry: "DE",
      postalCode: "10115",
      taxClass: "standard",
    });
    expect(missing).toMatchObject({ code: "MISSING_NET", treatedMissingAsZero: false });
    expect(missing.vat).toBeUndefined();
    const missingProfit = profit({ sellGross: 10, costs: { vat: null, netBeforeVat: 4 } });
    expect(missingProfit).toMatchObject({ estimated: null, realized: null, treatedMissingAsZero: false });

    const b2b = quoteLocalTax({
      country: "FR",
      deliveryCountry: "FR",
      postalCode: "75001",
      netAmount: 10,
      taxClass: "standard",
      productClass: "standard",
      customerType: "B2B",
      vatId: "FR12345678901",
      adapter: localViesAdapter("valid"),
      onDate: "2026-12-06",
    });
    expect(b2b.advantageApplied).toBe(false);
    expect(b2b.vatIdVerified).toBe(false);
    expect(b2b.chargeable).toBe(false);
    expect(b2b.vat).toBeNull();
    expect(b2b.gross).toBeNull();

    const germany = quoteLocalTax({
      country: "DE",
      deliveryCountry: "DE",
      postalCode: "10115",
      netAmount: 10,
      taxClass: "standard",
      productClass: "standard",
      customerType: "B2C",
      onDate: "2026-12-06",
    });
    resetPools();
    const pool = postNetIncome({ country: "DE", netIncome: 10 });
    expect(germany.germanySeparate).toBe(true);
    expect(germany.chargeable).toBe(false);
    expect(pool.code).toBe("DE_USES_PRIOR_APPROVAL_RULE");
    expect(quote.vat).toBeGreaterThan(0);
  });
});
