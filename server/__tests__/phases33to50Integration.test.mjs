import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const root = path.resolve(__dirname, "../..");
const { isSalesEnabled, isEmergencyStop } = require("../lib/salesMode");
const { assessCheckoutRisk } = require("../lib/commerce/riskEngine");
const { completeCheckout } = require("../lib/commerce/checkoutService");
const { calculateTax } = require("../lib/commerce/taxProvider");
const { calculateShipping } = require("../lib/commerce/shippingProvider");
const { quotePrice, applyPriceChange } = require("../lib/commerce/pricingIntegration");
const { validateGtin } = require("../lib/supplier/supplierIdentity");
const { submitSupplierOrder } = require("../lib/commerce/orderService");
const { dispatch } = require("../lib/buzzardNative/core/specialistDispatch");
const { screen } = require("../lib/compliance/sanctionsAdapter");
const { snapshot } = require("../lib/marketplace/marketplaceConnectorRegistry");
const { dispatchEmail } = require("../lib/notificationEngine");
const { publicReadiness } = require("../lib/masterCompletion/readiness");

describe("phases 33-50 internal integration", () => {
  afterEach(() => {
    delete process.env.BUZZARD_EMERGENCY_STOP;
    delete process.env.BUZZARD_SALES_ENABLED;
  });

  it("keeps an emergency stop closed over the sales gate", () => {
    process.env.BUZZARD_EMERGENCY_STOP = "1";
    process.env.BUZZARD_SALES_ENABLED = "1";
    expect(isEmergencyStop()).toBe(true);
    expect(isSalesEnabled()).toBe(false);
    const stopped = completeCheckout("chk_missing", {}, {});
    expect(stopped).toMatchObject({
      code: "EMERGENCY_STOP",
      blocked: true,
      salesEnabled: false,
      realMoneyMovement: false,
    });
  });

  it("records a review for a large dry-run amount and does not call a live fraud provider", () => {
    const risk = assessCheckoutRisk({
      items: [{ productId: "p1", quantity: 1, priceSnapshot: 25000 }],
    });
    expect(risk.fraud.decision).toBe("REVIEW");
    expect(risk.fraud.live).toBe(false);
    expect(risk.liveProvider).toBe(false);
    expect(risk.blocked).toBe(false);
    expect(risk.signals.some((row) => row.type === "amount_review")).toBe(true);
  });

  it("keeps supplier orders, tax advice, and carrier calls closed", () => {
    const supplier = submitSupplierOrder("ord_missing", { actorId: "phase35" });
    expect(supplier.code).toBe("supplier_order_disabled");
    expect(supplier.supplierOrderCreated).toBe(false);
    const invalidGtin = validateGtin("123");
    expect(invalidGtin.ok).toBe(false);
    expect(invalidGtin.fitment).toBeUndefined();
    expect(validateGtin("").ok).toBe(false);
    const tax = calculateTax({ country: "DE", subtotal: 100 });
    expect(tax).toMatchObject({ ok: true, rate: 19, taxAdvice: false, liveService: false, dryRun: true });
    const shipping = calculateShipping({ methodId: "standard", country: "DE", subtotal: 20, itemCount: 1 });
    expect(shipping.shipmentCreated).toBe(false);
    expect(shipping.liveCarrier).toBe(false);
  });

  it("keeps pricing recommendations from writing a price", () => {
    const quote = quotePrice({
      supplierCost: 40,
      shippingCost: 6,
      marketplaceFee: 4,
      vatRate: 0.19,
      returnReserve: 1,
      minimumProfit: 5,
    });
    expect(quote.recommendationOnly).toBe(true);
    expect(quote.minimumPrice).toBeGreaterThan(quote.cost);
    expect(
      applyPriceChange({
        productId: "missing",
        amount: 10,
        actorType: "AI",
        actorId: "pricing_ai",
        approved: true,
        permission: true,
      }).code
    ).toBe("AI_PRICE_WRITE_DENIED");
  });

  it("keeps an approved stock buy from purchasing inventory", () => {
    const approved = dispatch({
      agentId: "stock_ai",
      kind: "STOCK_BUY",
      input: { humanApproved: true, orderId: "ord_phase41" },
    });
    expect(approved.code).toBe("APPROVED_DRY_RUN");
    expect(approved.result.purchased).toBe(false);
    expect(approved.result.purchaseGate).toMatchObject({ ok: false, purchased: false });
    expect(dispatch({ agentId: "stock_ai", kind: "STOCK_BUY" }).code).toBe("HUMAN_GATE_REQUIRED");
  });

  it("reports sandbox marketplace, held email, unknown sanctions, and closed sales", () => {
    const market = snapshot();
    expect(market.channelCount).toBe(11);
    expect(market.anyLive).toBe(false);
    expect(dispatchEmail()).toMatchObject({ status: "held", providerCalled: false });
    expect(screen({}).decision).toBe("UNKNOWN");
    expect(screen({}).clear).toBe(false);
    const readiness = publicReadiness();
    expect(readiness.salesEnabled).toBe(false);
    expect(readiness.marketplaceAnyLive).toBe(false);
    expect(readiness.emailSent).toBe(false);
    expect(readiness.voiceLiveNetwork).toBe(false);
    expect(readiness.supplierDryRun).toBe(true);
  });

  it("does not let a workflow open sales or deploy from a pull request", () => {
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
