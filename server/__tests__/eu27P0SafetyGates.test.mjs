import { describe, it, expect, beforeEach } from "vitest";
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import marketCountries from "../../data/buzzard_europe_countries.json";
import shippingRules from "../../data/buzzard_europe_shipping.json";
import standardVat from "../../data/standard-vat.json";
import { getMarketTaxQuote, getMarketTaxRate } from "../../lib/market/tax.ts";
import { getShippingCoverage, quoteMarketShipping } from "../../lib/market/shipping.ts";
import { getDeliveryEstimate } from "../../lib/market/delivery.ts";
import { isDemoOrTestCatalogProduct } from "../../lib/products/demoGuard.ts";
import { getProductById } from "../../lib/products/service.ts";

const require = createRequire(import.meta.url);
const gates = require("../lib/commerce/eu27ReadinessGates.js");
const taxProvider = require("../lib/commerce/taxProvider.js");
const shippingProvider = require("../lib/commerce/shippingProvider.js");
const returnsRma = require("../lib/returnsRma.js");
const privacy = require("../lib/customer/customerPrivacyReadiness.js");
const support = require("../lib/customer/customerSupportReadiness.js");
const { getEffectiveFlags } = require("../lib/commerce/commerceFeatureFlags.js");
const orderManagement = require("../lib/orderManagement.js");
const p1Platform = require("../lib/p1CatalogPlatform.js");
const customerCheckout = require("../lib/customerCheckout.js");
const cartCheckout = require("../lib/cartCheckout.js");

const here = path.dirname(fileURLToPath(import.meta.url));
const renderYaml = fs.readFileSync(path.join(here, "..", "..", "render.yaml"), "utf8");

describe("EU-27 P0 safety gates", () => {
  beforeEach(() => {
    process.env.BUZZARD_SALES_ENABLED = "0";
    process.env.BUZZARD_PAYMENT_ENABLED = "0";
    process.env.BUZZARD_STRIPE_ENABLED = "0";
    process.env.BUZZARD_PAYPAL_ENABLED = "0";
    process.env.BUZZARD_SUPPLIER_ORDERS_ENABLED = "0";
    process.env.BUZZARD_REFUND_LIVE = "0";
  });

  it("keeps the sales lock, payment, and supplier orders off", () => {
    expect(renderYaml).toContain('BUZZARD_SALES_ENABLED\n        value: "0"');
    const flags = getEffectiveFlags();
    expect(flags.salesEnabled).toBe(false);
    expect(flags.paymentEnabled).toBe(false);
    expect(flags.supplierOrdersEnabled).toBe(false);
    expect(gates.getSalesSafetySnapshot().realMoneyMovement).toBe(false);
  });

  it("sets Bulgaria market currency to EUR without enabling sales", () => {
    const bg = marketCountries.find((row) => row.code === "BG");
    expect(bg.currency).toBe("EUR");
    expect(gates.getCountryCurrencyStatus("BG")).toMatchObject({
      configuredCurrency: "EUR",
      officialCurrency: "EUR",
      aligned: true,
      salesEnabled: false,
    });
  });

  it("records RO/SK/EE storefront VAT mismatches and keeps tax unchargeable", () => {
    expect(standardVat.RO).toBe(21);
    expect(standardVat.SK).toBe(23);
    expect(standardVat.EE).toBe(24);
    expect(gates.getCountryTaxStatus("RO")).toMatchObject({
      officialStandardRate: 21,
      storefrontRatePercent: 21,
      storefrontMatchesOfficial: true,
      chargeable: false,
      appliedAsChargeableRate: false,
      legalApproval: false,
    });
    expect(gates.getCountryTaxStatus("SK").storefrontRatePercent).toBe(23);
    expect(gates.getCountryTaxStatus("EE").storefrontRatePercent).toBe(24);
    expect(getMarketTaxRate("RO")).toBe(0.21);
    expect(getMarketTaxRate("SK")).toBe(0.23);
    expect(getMarketTaxRate("EE")).toBe(0.24);
    expect(getMarketTaxQuote("RO").chargeable).toBe(false);
    expect(taxProvider.calculateTax({ country: "RO", subtotal: 100 }).chargeable).toBe(false);
    expect(taxProvider.calculateTax({ country: "XX", subtotal: 100 }).code).toBe("tax_rate_unknown");
    expect(getMarketTaxRate("XX")).toBeNull();
    expect(getMarketTaxQuote("XX").blocked).toBe(true);
  });

  it("detects missing country shipping tables and does not promise delivery", () => {
    expect(shippingRules.IT).toBeUndefined();
    expect(getShippingCoverage("IT")).toMatchObject({
      countryTablePresent: false,
      usedDefaultFallback: true,
      deliveryPromise: false,
      liveCarrier: false,
    });
    expect(getShippingCoverage("DE").countryTablePresent).toBe(true);
    const deQuote = shippingProvider.calculateShipping({ country: "DE", subtotal: 20 });
    expect(deQuote.estimatedDelivery).toBe("UNKNOWN");
    expect(deQuote.liveCarrier).toBe(false);
    expect(deQuote.realCarrierPrice).toBe("UNKNOWN");
    const quote = shippingProvider.calculateShipping({ country: "IT", subtotal: 20 });
    expect(quote.deliveryPromise).toBe(false);
    expect(quote.liveCarrier).toBe(false);
    expect(quote.trackingNumber).toBeNull();
    expect(quote.usedDefaultFallback).toBe(true);
    expect(quote.blocked).toBe(true);
    expect(quote.price).toBeNull();
    expect(quote.estimatedDelivery).toBe("UNKNOWN");
    expect(gates.listEu27ShippingCoverage().filter((row) => !row.countryTablePresent)).toHaveLength(23);
  });

  it("blocks demo catalog products from buy-now and sale", () => {
    expect(isDemoOrTestCatalogProduct({ sku: "BUZ-AUTO-000002", supplier_id: "SUP-DEMO-001" })).toBe(true);
    const product = getProductById("bremsscheibe-280");
    expect(product?.sku).toBe("BUZ-AUTO-000002");
    expect(product?.buyNowEnabled).toBe(false);
    expect(gates.evaluateProductSaleGate({ sku: "BUZ-AUTO-000002", supplier_id: "SUP-DEMO-001" }).sellable).toBe(false);
  });

  it("keeps GDPR deletion human-reviewed and support staff unclaimed", () => {
    const privacyStatus = privacy.getPrivacyReadiness();
    expect(privacyStatus.requiresHumanApproval).toBe(true);
    expect(privacyStatus.autoErasurePipeline).toBe(false);
    expect(privacyStatus.operationalClosure).toBe(false);
    expect(privacyStatus.eu27Scope).toHaveLength(27);
    const supportStatus = support.getSupportReadiness();
    expect(supportStatus.liveStaff).toBe(false);
    expect(supportStatus.responseSla).toBe("UNKNOWN");
    expect(supportStatus.missingOfficialLocales.map((row) => row.locale)).toEqual([]);
    expect(privacyStatus.retentionPolicy).toBe("UNKNOWN");
    expect(gates.evaluateCountrySupportGate("IE")).toMatchObject({
      liveStaff: false,
      officialLocaleMissing: false,
      saleAllowed: false,
    });
    expect(gates.evaluateCountryComplianceGate("DE")).toMatchObject({
      sanctionsChecked: false,
      productSafetyEvidence: "UNKNOWN",
      saleAllowed: false,
    });
  });

  it("blocks refund execution and fake return tracking while sales are off", () => {
    const refund = returnsRma.processRefund(1, { amount: 10 });
    expect(refund.code).toBe("REFUND_NOT_LIVE");
    expect(refund.realMoneyMovement).toBe(false);
    const label = returnsRma.createReturnLabel(1, {});
    expect(label.code).toBe("sales_disabled");
    expect(label.trackingNumber).toBeNull();
    expect(label.created).toBe(false);
  });

  it("keeps all 27 market currencies aligned and delivery estimates unpromised", () => {
    for (const code of gates.EU27) {
      expect(gates.getCountryCurrencyStatus(code).aligned).toBe(true);
      expect(getDeliveryEstimate(code)).toBe("UNKNOWN");
    }
    expect(quoteMarketShipping("IT", 2, 20)).toMatchObject({
      countryTablePresent: false,
      usedDefaultFallback: true,
      blocked: true,
      deliveryPromise: false,
      amount: null,
    });
    expect(quoteMarketShipping("DE", 2, 20).countryTablePresent).toBe(true);
  });

  it("blocks fake orders, demo cart lines, and missing-country shipping fallbacks", () => {
    expect(orderManagement.createOrder({ items: [{ sku: "X", quantity: 1, unitPrice: 1 }] })).toMatchObject({
      code: "sales_disabled",
      created: false,
    });
    expect(p1Platform.seedMockOrder({})).toMatchObject({
      code: "sales_disabled",
      created: false,
    });
    const cart = cartCheckout.createCart({ country: "IT", currency: "EUR" });
    expect(cartCheckout.addCartItem(cart.cartToken, { sku: "BUZ-AUTO-000002", quantity: 1, unitPrice: 10 })).toMatchObject({
      code: "demo_product_blocked",
    });
    const quote = customerCheckout.calculateCheckoutQuote({ countryCode: "IT", subtotal: 20 });
    expect(quote.deliveryPromise).toBe(false);
    expect(quote.chargeable).toBe(false);
    expect(quote.shippingBlocked).toBe(true);
    expect(quote.shipping).toBeNull();
    expect(quote.total).toBeNull();
  });
});
