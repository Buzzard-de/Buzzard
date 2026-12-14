import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";

const isolatedDb = path.join(os.tmpdir(), `buzzard-p9-checkout-${process.pid}.sqlite`);
process.env.BUZZARD_DB_PATH = isolatedDb;
process.env.BUZZARD_SALES_ENABLED = "0";
process.env.BUZZARD_PRICE_WRITE_ARMED = "0";
process.env.BUZZARD_PAYMENT_ENABLED = "0";

const require = createRequire(import.meta.url);
const { computeOrderTotals } = require("../lib/commerce/commerceValidation.js");
const { calculateTax } = require("../lib/commerce/taxProvider.js");
const { quoteCommercialPrice, DECISIONS } = require("../lib/commerce/commercialCore.js");
const { executeControlledPriceWrite, clearPriceWriteState } = require("../lib/pricing/priceWriteGate.js");
const { previewMarketplacePublication, clearMarketplacePublishState } = require("../lib/marketplace/marketplacePublishGate.js");
const { draftOne } = require("../lib/commerce/dryOrderDraft.js");
const { createStore, placeCustomerOrder } = require("../lib/commerce/isolatedOrder.js");
const { createPaymentStore, recordPayment } = require("../lib/finance/localPaymentLedger.js");
const { postNetIncome, resetPools } = require("../lib/commerce/taxPools.js");
const { runImportToEuCustomer } = require("../lib/buzzardNative/core/tradeFlow.js");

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

describe("checkout, totals, and price write tax boundary", () => {
  it("keeps the database path on the temporary file", () => {
    expect(process.env.BUZZARD_DB_PATH).toBe(isolatedDb);
    expect(isolatedDb.startsWith(os.tmpdir() + path.sep)).toBe(true);
    expect(process.env.BUZZARD_SALES_ENABLED).toBe("0");
    expect(process.env.BUZZARD_PRICE_WRITE_ARMED).not.toBe("1");
    expect(process.env.BUZZARD_PAYMENT_ENABLED).not.toBe("1");
  });

  it("keeps unverified VAT out of payable totals, price writes, and publication", async () => {
    const snapshot = calculateTax({ country: "DE", subtotal: 100 });
    expect(snapshot.chargeable).toBe(false);
    expect(snapshot.rateStatus).toBe("UNVERIFIED_SNAPSHOT");
    const checkoutTotals = computeOrderTotals({
      items: [{ priceSnapshot: 10, quantity: 2 }],
      shipping: 5,
      taxRate: snapshot.rate,
      country: "DE",
      taxChargeable: snapshot.chargeable,
      vatRateVerified: snapshot.vatRateVerified,
      rateStatus: snapshot.rateStatus,
    });
    expect(checkoutTotals.code).toBe("RATE_WAITING");
    expect(checkoutTotals.payable).toBeNull();
    expect(checkoutTotals.tax).toBeNull();
    expect(checkoutTotals.gross).toBeNull();
    expect(checkoutTotals.germanySeparate).toBe(true);
    expect(checkoutTotals.estimate.chargeable).toBe(false);
    expect(checkoutTotals.estimate.label).toBe("UNVERIFIED_SNAPSHOT");

    const france = computeOrderTotals({
      items: [{ priceSnapshot: 10, quantity: 1 }],
      country: "FR",
    });
    expect(france.taxRate).toBeNull();
    expect(france.tax).toBeNull();
    expect(france.payable).toBeNull();
    expect(france.treatedMissingAsZero).toBe(false);
    expect(france.germanySeparate).toBe(false);

    const missing = computeOrderTotals({
      items: [{ priceSnapshot: 10, quantity: 1 }],
      taxRate: null,
      country: "DE",
    });
    expect(missing.tax).toBeNull();
    expect(missing.payable).toBeNull();
    expect(missing.treatedMissingAsZero).toBe(false);

    const verified = computeOrderTotals({
      items: [{ priceSnapshot: 10, quantity: 1 }],
      shipping: 0,
      taxRate: 19,
      country: "DE",
      taxClass: "standard",
      taxChargeable: true,
      vatRateVerified: true,
      rateStatus: "VERIFIED",
    });
    expect(verified.payable).toBe(11.9);
    expect(verified.germanySeparate).toBe(true);

    const quote = quoteCommercialPrice({ ...LINE, country: "DE" });
    expect(quote.finalRecommendedPrice).toEqual(expect.any(Number));
    expect(quote.collectableGross).toBeNull();
    expect(quote.netProfit).toBeGreaterThanOrEqual(0.5);
    expect(quote.targetMargin).toBe(0.11);
    const loss = quoteCommercialPrice({
      ...LINE,
      supplierCost: 80,
      comparableMarketPrice: 82,
      category: { slug: "textil" },
      country: "DE",
    });
    expect(loss.ok).toBe(false);

    clearPriceWriteState();
    const write = await executeControlledPriceWrite({
      productId: "DRY-SKU-001",
      sku: "DRY-SKU-001",
      marketplace: "amazon",
      market: "DE",
      currency: "EUR",
      supplierCost: LINE.supplierCost,
      shippingCost: LINE.shippingCost,
      marketplaceFee: LINE.marketplaceFee,
      paymentFee: LINE.paymentFee,
      returnReserve: LINE.returnReserve,
      otherCost: 0,
      comparableMarketPrice: LINE.comparableMarketPrice,
      category: LINE.category,
      productAllowlist: ["DRY-SKU-001"],
    });
    expect(write).toMatchObject({
      code: "RATE_WAITING",
      written: false,
      live: false,
      finalPrice: null,
      chargeable: false,
    });
    expect(write.estimatePrice).toBe(quote.finalRecommendedPrice);

    clearMarketplacePublishState();
    const published = await previewMarketplacePublication({
      channel: "amazon",
      country: "DE",
      marketplaceCategoryId: "amz-brake-pads",
      product: {
        id: "pim_mkt_001",
        persisted: true,
        sku: "P85073",
        title: "Synthetic brake pad",
        description: "Synthetic brake pad for a dry-run listing check.",
        images: ["https://cdn.test-supplier.example.de/p85073.jpg"],
        categoryId: "cat-05",
        category: { id: "cat-05", slug: "automotive" },
        brand: "Bosch",
        gtin: "5901234123457",
        mpn: "P85073",
        attributes: { color: "black" },
        currency: "EUR",
        price: quote.finalRecommendedPrice,
        stock: 6,
        ...LINE,
        inventory: { supplierStock: 8, reservedStock: 2, updatedAt: new Date().toISOString() },
        localized: { de: { title: "Synthetischer Bremsbelag", description: "Synthetischer Bremsbelag fuer eine Trockenpruefung." } },
        categoryMappings: {
          amazon: { categoryId: "amz-brake-pads", country: "DE", requiredAttributes: ["color"], allowedAttributes: ["color"] },
        },
      },
    });
    expect(published.code).toBe("RATE_WAITING");
    expect(published.quote).toBeNull();
    expect(published.payable).toBeNull();
    expect(published.listingCreated).toBe(false);

    const draft = draftOne({
      product: {
        decision: DECISIONS.READY_FOR_REVIEW,
        catalog: { sku: "PAD-1", currency: "EUR" },
        price: quote,
        stock: { availableStock: 2, sync: { mode: "DRY_RUN" } },
      },
    });
    expect(draft.payable).toBeNull();
    expect(draft.taxCode).toBe("RATE_WAITING");
    expect(draft.payment.captured).toBe(false);

    const orders = createStore({ dbPath: "/tmp/buzzard-test-sqlite/checkout-tax-order.sqlite" });
    const order = placeCustomerOrder(orders, {
      customer: { id: "cust-tax", country: "DE", postalCode: "10115" },
      lines: [LINE],
    });
    expect(order.payableCents).toBeNull();
    const payments = createPaymentStore({ dbPath: "/tmp/buzzard-test-sqlite/checkout-tax-pay.sqlite" });
    const payment = recordPayment(payments, {
      orderId: order.orderId,
      amountCents: order.lines[0].priceSnapshot.grossCents,
      orderTotalCents: order.lines[0].priceSnapshot.grossCents,
      taxGoverned: true,
      priceSnapshot: order.lines[0].priceSnapshot,
    });
    expect(payment).toMatchObject({ code: "TAX_NOT_CHARGEABLE", moneyMoved: false, captured: false });

    const trade = runImportToEuCustomer({ destination: "FR", net: 80 });
    expect(trade.tax.chargeable).toBe(false);
    expect(trade.finance.ok).toBe(false);

    resetPools();
    expect(postNetIncome({ country: "DE", netIncome: 10 }).code).toBe("DE_USES_PRIOR_APPROVAL_RULE");
  });

  it("does not move a checkout to ready when the VAT snapshot is unverified", () => {
    const crypto = require("node:crypto");
    const productService = require("../lib/productService.js");
    const cartService = require("../lib/commerce/cartService.js");
    const checkoutService = require("../lib/commerce/checkoutService.js");
    const product = productService.createProduct({
      sku: `VAT-${crypto.randomBytes(3).toString("hex")}`,
      title: "Tax boundary item",
      description: "Isolated checkout tax check.",
      price: 21.5,
      stock: 4,
      visibility: "PUBLIC",
      status: "READY",
    }, { actorId: "vat-boundary" });
    const cart = cartService.createCart({ sessionId: "vat-boundary", customerId: "cust_vat_boundary" });
    cartService.addItem(cart.cart.id, { productId: product.id, quantity: 1, customerId: "cust_vat_boundary" });
    const started = checkoutService.startCheckout({
      cartId: cart.cart.id,
      orderType: "DRY_RUN",
      customerId: "cust_vat_boundary",
    });
    const checkoutId = started.id || started.checkout?.id;
    const validated = checkoutService.validateCheckout(checkoutId, {
      billingAddress: { line1: "Teststrasse 1", city: "Berlin", postalCode: "10115", country: "DE" },
      shippingAddress: { line1: "Teststrasse 1", city: "Berlin", postalCode: "10115", country: "DE" },
    }, { customerId: "cust_vat_boundary" });
    expect(validated.code).toBe("RATE_WAITING");
    expect(validated.state).not.toBe("READY");
    expect(validated.totals.payable).toBeNull();
    expect(validated.totals.tax).toBeNull();
    expect(validated.totals.gross).toBeNull();
    expect(validated.chargeable).toBe(false);
  });
});
