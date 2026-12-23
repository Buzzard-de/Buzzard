import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { searchProducts } from "../../lib/products/service.ts";

const require = createRequire(import.meta.url);
const root = path.resolve(__dirname, "../..");
const { isSalesEnabled, isEmergencyStop } = require("../lib/salesMode");
const { evaluateSalesGate } = require("../lib/salesSafetyGate");
const { assessCheckoutRisk } = require("../lib/commerce/riskEngine");
const { completeCheckout } = require("../lib/commerce/checkoutService");
const { capturePayment } = require("../lib/commerce/paymentService");
const { calculateTax } = require("../lib/commerce/taxProvider");
const { calculateShipping } = require("../lib/commerce/shippingProvider");
const { quotePrice, applyPriceChange } = require("../lib/commerce/pricingIntegration");
const { validateGtin } = require("../lib/supplier/supplierIdentity");
const { submitSupplierOrder, cancelOrder, transitionOrderStatus } = require("../lib/commerce/orderService");
const { db } = require("../lib/db");
const { requestStockBuy } = require("../lib/commerce/stockBuyGate");
const { screen } = require("../lib/compliance/sanctionsAdapter");
const { snapshot } = require("../lib/marketplace/marketplaceConnectorRegistry");
const { publicReadiness } = require("../lib/masterCompletion/readiness");
const { validateMachineryAttributes } = require("../lib/pim/machineryAttributes");
const { status: tecdocStatus } = require("../lib/adapters/tecdocSandboxService");

describe("phases 33-50 local contracts", () => {
  afterEach(() => {
    delete process.env.BUZZARD_EMERGENCY_STOP;
    delete process.env.BUZZARD_SALES_ENABLED;
    delete process.env.BUZZARD_SALES_GATE_BYPASS;
  });

  it("keeps sales locked when the env flag or the unit bypass is set", () => {
    expect(isSalesEnabled()).toBe(false);
    expect(evaluateSalesGate().status).toBe("LOCKED");
    process.env.BUZZARD_SALES_ENABLED = "1";
    expect(isSalesEnabled()).toBe(false);
    process.env.BUZZARD_SALES_GATE_BYPASS = "1";
    expect(isSalesEnabled()).toBe(false);
    process.env.BUZZARD_EMERGENCY_STOP = "1";
    expect(isEmergencyStop()).toBe(true);
    expect(isSalesEnabled()).toBe(false);
  });

  it("stops checkout and capture before money movement", () => {
    process.env.BUZZARD_EMERGENCY_STOP = "1";
    process.env.BUZZARD_SALES_ENABLED = "1";
    const stopped = completeCheckout("chk_missing", {}, {});
    expect(stopped).toMatchObject({
      code: "EMERGENCY_STOP",
      blocked: true,
      salesEnabled: false,
      realMoneyMovement: false,
    });
    expect(capturePayment()).toMatchObject({ code: "EMERGENCY_STOP", realMoneyMovement: false });
  });

  it("cancels an unpaid dry-run order and keeps a paid order unrefunded", () => {
    const unpaid = "ord_phase33_local_cancel";
    db.prepare(
      "INSERT OR REPLACE INTO commerce_orders (id, status, order_type, payment_status) VALUES (?, 'PAYMENT_PENDING', 'DRY_RUN', 'NONE')"
    ).run(unpaid);
    const first = cancelOrder(unpaid, { actorId: "phase33" });
    expect(first).toMatchObject({ code: "DRY_CANCEL", refundIssued: false, realMoneyMovement: false, salesEnabled: false });
    expect(first.order.status).toBe("CANCELLED");
    expect(cancelOrder(unpaid).code).toBe("ALREADY_CANCELLED");
    db.prepare("DELETE FROM commerce_orders WHERE id = ?").run(unpaid);

    const paid = "ord_phase33_local_paid";
    db.prepare(
      "INSERT OR REPLACE INTO commerce_orders (id, status, order_type, payment_status) VALUES (?, 'PAID', 'DRY_RUN', 'NONE')"
    ).run(paid);
    expect(cancelOrder(paid).code).toBe("REFUND_NOT_LIVE");
    expect(transitionOrderStatus(paid, "REFUNDED").code).toBe("REFUND_NOT_LIVE");
    expect(db.prepare("SELECT status FROM commerce_orders WHERE id = ?").get(paid).status).toBe("PAID");
    db.prepare("DELETE FROM commerce_orders WHERE id = ?").run(paid);
  });

  it("keeps capture closed when the emergency stop is off", () => {
    expect(capturePayment()).toMatchObject({ code: "PAYMENT_NOT_LIVE", captured: false, realMoneyMovement: false });
  });

  it("reviews a large dry-run amount without a live fraud provider", () => {
    const risk = assessCheckoutRisk({
      items: [{ productId: "p1", quantity: 1, priceSnapshot: 25000 }],
    });
    expect(risk.fraud.decision).toBe("REVIEW");
    expect(risk.fraud.live).toBe(false);
    expect(risk.liveProvider).toBe(false);
    expect(risk.signals.some((row) => row.type === "amount_review")).toBe(true);
  });

  it("keeps supplier orders, tax filing, and carrier calls closed", () => {
    const supplier = submitSupplierOrder("ord_missing", { actorId: "phase35" });
    expect(supplier.supplierOrderCreated).toBe(false);
    expect(supplier.error || supplier.code).toBeTruthy();
    const invalidGtin = validateGtin("123");
    expect(invalidGtin.ok).toBe(false);
    expect(invalidGtin.fitment).toBeUndefined();
    expect(validateGtin("").ok).toBe(false);
    const tax = calculateTax({ country: "DE", subtotal: 100 });
    expect(tax).toMatchObject({ ok: true, rate: 19, taxAdvice: false, liveService: false, dryRun: true });
    const shipping = calculateShipping({ methodId: "standard", country: "DE", subtotal: 20, itemCount: 1 });
    expect(shipping.shipmentCreated).toBe(false);
    expect(shipping.liveCarrier).toBe(false);
    expect(tecdocStatus().live).toBe(false);
  });

  it("keeps pricing recommendations from writing a price and stock buys from purchasing", () => {
    const quote = quotePrice({
      supplierCost: 40,
      shippingCost: 6,
      marketplaceFee: 4,
      paymentFee: 1,
      returnReserve: 1,
      taxCost: 0,
      operationalCost: 0,
      minimumProfit: 5,
    });
    expect(quote.recommendationOnly).toBe(true);
    expect(quote.written).toBe(false);
    expect(quote.minimumPrice).toBeGreaterThan(quote.cost);
    expect(
      quotePrice({
        supplierCost: 40,
        shippingCost: 6,
        marketplaceFee: 4,
        returnReserve: 1,
      }).recommendedPrice
    ).toBeNull();
    expect(applyPriceChange({ actorType: "AI", approved: true, permission: true }).code).toBe("AI_PRICE_WRITE_DENIED");
    const approved = requestStockBuy({ humanApproved: true });
    expect(approved.code).toBe("APPROVED_DRY_RUN");
    expect(approved.result.purchased).toBe(false);
    expect(requestStockBuy().code).toBe("HUMAN_GATE_REQUIRED");
  });

  it("reports closed sales, unknown sanctions, and absent live connectors", () => {
    expect(screen({}).decision).toBe("UNKNOWN");
    expect(screen({}).clear).toBe(false);
    expect(snapshot().anyLive).toBe(false);
    const readiness = publicReadiness();
    expect(readiness.salesEnabled).toBe(false);
    expect(readiness.marketplaceAnyLive).toBe(false);
    expect(readiness.emailSent).toBe(false);
    expect(readiness.voiceLiveNetwork).toBe(false);
    expect(readiness.supplierDryRun).toBe(true);
    expect(readiness.tecdocLive).toBe(false);
    expect(readiness.carrierAnyLive).toBe(false);
    expect(readiness.liveQueueWrite).toBe(false);
    expect(readiness.runnerStarted).toBe(false);
    expect(JSON.stringify(readiness)).not.toMatch(/apiKey|password|secret|sk_live/i);
  });

  it("checks agricultural attributes without renaming the category", () => {
    const result = validateMachineryAttributes({
      category_id: "cat-20",
      attributes: { power_kw: -1, hitch: "demo" },
    });
    expect(result.idsChanged).toBe(false);
    expect(result.ok).toBe(false);
    expect(result.categoryId).toBe("cat-20");
  });

  it("finds a product from its English name without rewriting the catalog", () => {
    const found = searchProducts("Front Brake Disc", { pageSize: 5 });
    expect(found.items.some((item) => item.id === "bremsscheibe-280")).toBe(true);
    expect(found.items.find((item) => item.id === "bremsscheibe-280").name).toMatch(/Bremsscheibe/);
  });

  it("does not let a workflow open sales from a pull request", () => {
    const dir = path.join(root, ".github/workflows");
    const files = readdirSync(dir).filter((name) => name.endsWith(".yml") || name.endsWith(".yaml"));
    for (const name of files) {
      const text = readFileSync(path.join(dir, name), "utf8");
      expect(text).not.toMatch(/BUZZARD_SALES_ENABLED:\s*["']?1["']?/);
      expect(text).not.toMatch(/NEXT_PUBLIC_SALES_ENABLED:\s*["']?1["']?/);
    }
    const ci = readFileSync(path.join(dir, "ci.yml"), "utf8");
    expect(ci).not.toMatch(/^\s*deploy:/m);
    const pages = readFileSync(path.join(dir, "deploy-pages.yml"), "utf8");
    expect(pages).toMatch(/NEXT_PUBLIC_SALES_ENABLED:\s*"0"/);
    expect(pages).not.toMatch(/pull_request:/);
    const api = readFileSync(path.join(dir, "deploy-api.yml"), "utf8");
    expect(api).not.toMatch(/pull_request:/);
  });
});
