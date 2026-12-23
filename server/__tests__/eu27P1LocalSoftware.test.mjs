import { describe, it, expect, beforeEach } from "vitest";
import { createRequire } from "node:module";
import { getMarketTaxQuote, getMarketTaxRate, estimateDestinationTax } from "../../lib/market/tax.ts";
import { quoteShippingCost } from "../../lib/checkout/shipping.ts";
import { getCountry } from "../../lib/checkout/countries.ts";
import { getSellerIdentityStatus } from "../../lib/site/company.ts";
import { processPayment } from "../../lib/payments/providers.ts";
import { getCategoryLabelStatus } from "../../lib/categories/i18n.ts";
import { getCountryConsumerLawStatus, listEu27ConsumerLawStatus } from "../../lib/market/consumerLaw.ts";
import { listEu27ShippingSchemas } from "../../lib/market/shippingSchema.ts";
import { getDeliveryEstimate } from "../../lib/market/delivery.ts";
import { listEu27PaymentConfigs, listLivePaymentMethodsForCountry } from "../../lib/payments/countryConfig.ts";
import { calculateOrderQuote } from "../../lib/checkout/totals.ts";
import marketCountries from "../../data/buzzard_europe_countries.json";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const require = createRequire(import.meta.url);
const pricing = require("../lib/pricing.js");
const { quotePrice } = require("../lib/commerce/pricingIntegration.js");
const shippingProvider = require("../lib/commerce/shippingProvider.js");
const taxProvider = require("../lib/commerce/taxProvider.js");
const gates = require("../lib/commerce/eu27P1LocalGates.js");
const p0 = require("../lib/commerce/eu27ReadinessGates.js");
const priceStock = require("../lib/pim/priceStockSafety.js");
const { BaseSupplierAdapter } = require("../lib/supplier/baseAdapter.js");
const { DryRunSupplierAdapter } = require("../lib/supplier/dryRunSupplierAdapter.js");
const { canTransitionOrder, ORDER_STATUS } = require("../core/commerceConstants.js");
const orderService = require("../lib/commerce/orderService.js");
const shippingRules = require("../../data/buzzard_europe_shipping.json");
const support = require("../lib/customerSupport.js");
const returnsRma = require("../lib/returnsRma.js");
const supplierReturnTerms = require("../lib/commerce/supplierReturnTerms.js");
const dbShipping = require("../lib/dbShipping.js");
const shippingEngine = require("../lib/shippingEngine.js");
const standardVat = require("../../data/standard-vat.json");
const { db } = require("../lib/db.js");

const EU27 = p0.EU27;
const TABLE_COUNTRIES = ["DE", "FR", "NL", "PL"];

describe("EU-27 P1 local software", () => {
  beforeEach(() => {
    process.env.BUZZARD_SALES_ENABLED = "0";
  });

  it("keeps 27 country language, currency, VAT and shipping links consistent", () => {
    const rows = gates.listEu27CountryConfigStatus();
    expect(rows).toHaveLength(27);
    for (const row of rows) {
      expect(row.configured).toBe(true);
      expect(row.language).not.toBe("UNKNOWN");
      expect(row.currency).not.toBe("UNKNOWN");
      expect(row.taxBlocked).toBe(false);
      expect(row.taxCurrency).toBe(row.currency);
      expect(p0.getCountryCurrencyStatus(row.country).aligned).toBe(true);
      expect(p0.getCountryTaxStatus(row.country).mismatch).toBe(false);
    }
    expect(gates.getCountryConfigStatus("BG").currency).toBe("EUR");
    expect(gates.getCountryConfigStatus("PL").currency).toBe("PLN");
    expect(gates.getP1SafetySnapshot().salesEnabled).toBe(false);
  });

  it("does not calculate a sale price or net profit without real costs", () => {
    expect(pricing.calculateSalePrice({ supplierPrice: null })).toMatchObject({
      amount: null,
      blocked: true,
      code: "purchase_price_unknown",
    });
    expect(pricing.calculateSalePrice({ supplierPrice: 0 }).amount).toBeNull();
    expect(pricing.calculateSalePrice({ supplierPrice: 1 })).toMatchObject({
      blocked: true,
      code: "net_profit_below_minimum",
    });
    expect(pricing.calculateSalePrice({ supplierPrice: 40 }).amount).toBe(55.2);
    expect(
      pricing.evaluateNetProfit({
        salePrice: 55.2,
        purchasePrice: 40,
      })
    ).toMatchObject({ ok: false, code: "cost_unknown", netProfit: null });
    expect(
      pricing.evaluateNetProfit({
        salePrice: 55.2,
        purchasePrice: 40,
        shippingCost: 10,
        paymentFee: 3,
        marketplaceFee: 2,
        returnReserve: 1,
        taxCost: 0,
        operationalCost: 0,
      })
    ).toMatchObject({ ok: false, code: "net_profit_below_minimum" });
    expect(
      quotePrice({
        supplierCost: 40,
        shippingCost: 6,
        marketplaceFee: 4,
        returnReserve: 1,
      }).code
    ).toBe("cost_unknown");
  });

  it("quotes the same storefront and server shipping fee for the same country and cart", () => {
    for (const country of TABLE_COUNTRIES) {
      const storefront = quoteShippingCost(20, "standard", country, 2);
      const server = shippingProvider.calculateShipping({
        methodId: "standard",
        country,
        subtotal: 20,
        weightKg: 2,
      });
      expect(storefront.blocked).toBe(false);
      expect(server.blocked).toBe(false);
      expect(storefront.amount).toBe(server.price);
      expect(storefront.currency).toBe(server.currency);
    }
    expect(shippingRules.PL.currency).toBe("PLN");
    expect(quoteShippingCost(20, "standard", "PL", 2).currency).toBe("PLN");
    expect(quoteShippingCost(20, "express", "DE", 2)).toMatchObject({
      blocked: true,
      amount: null,
      reason: "express_tariff_unknown",
    });
    expect(shippingProvider.calculateShipping({ methodId: "express", country: "DE", subtotal: 20, weightKg: 2 })).toMatchObject({
      blocked: true,
      price: null,
      reason: "express_tariff_unknown",
    });
    expect(quoteShippingCost(20, "standard", "IT", 2).blocked).toBe(true);
    expect(shippingProvider.calculateShipping({ country: "IT", subtotal: 20, weightKg: 2 }).price).toBeNull();
    expect(gates.listMissingEu27ShippingTables()).toHaveLength(23);
  });

  it("blocks unknown-country tax on storefront and server without inventing 19 percent", () => {
    expect(getMarketTaxRate("XX")).toBeNull();
    expect(getMarketTaxQuote("XX").blocked).toBe(true);
    expect(estimateDestinationTax(100, "XX")).toBeNull();
    expect(taxProvider.calculateTax({ country: "XX", subtotal: 100 }).code).toBe("tax_rate_unknown");
    expect(getCountry("XX")).toBeUndefined();
    expect(getMarketTaxRate("DE")).toBe(0.19);
    expect(estimateDestinationTax(100, "DE")).toBe(19);
    expect(taxProvider.calculateTax({ country: "PL", subtotal: 100 }).currency).toBe("PLN");
    expect(taxProvider.calculateTax({ country: "HU", subtotal: 100 }).currency).toBe("HUF");
    expect(taxProvider.calculateTax({ country: "DE", subtotal: 100 }).chargeable).toBe(false);
  });

  it("records EU consumer baseline and leaves national extras UNKNOWN", () => {
    const rows = gates.listEu27ConsumerLawStatus();
    expect(rows).toHaveLength(27);
    for (const row of rows) {
      expect(row.euWithdrawalDays).toBe(14);
      expect(row.euMinimumWarrantyYears).toBe(2);
      expect(row.nationalWithdrawalExtra).toBe("UNKNOWN");
      expect(row.nationalWarrantyExtra).toBe("UNKNOWN");
      expect(row.nationalConfirmation).toBe("UNKNOWN");
      expect(row.closed).toBe(false);
    }
  });

  it("keeps the 27-country payment matrix UNKNOWN and refuses mock paid success", async () => {
    const rows = gates.listEu27PaymentMethodMatrix();
    expect(rows).toHaveLength(27);
    for (const row of rows) {
      expect(row.methods).toBe("UNKNOWN");
      expect(row.fees).toBe("UNKNOWN");
      expect(row.collectionEnabled).toBe(false);
      expect(row.mockPaymentIsLive).toBe(false);
    }
    const paid = await processPayment("stripe", {
      orderId: "dry",
      orderNumber: "DRY-1",
      amount: 20,
      currency: "EUR",
      customerEmail: "buyer@example.test",
      returnUrl: "https://example.test/return",
    });
    expect(paid.success).toBe(false);
    expect(paid.status).toBe("failed");
  });

  it("does not invent seller street or VAT identity", () => {
    const identity = getSellerIdentityStatus();
    expect(identity.invented).toBe(false);
    if (!identity.complete) {
      expect(identity.street === "UNKNOWN" || identity.vatId === "UNKNOWN").toBe(true);
    }
    expect(gates.getSellerIdentityStatus({ street: "", vatId: "" }).complete).toBe(false);
  });

  it("labels non-EUR tax quotes in market currency and keeps collection off", () => {
    for (const row of gates.listNonEurCollectionStatus()) {
      expect(row.alignedQuoteCurrency).toBe(true);
      expect(row.collectionEnabled).toBe(false);
      expect(row.fxSource).toBe("UNKNOWN");
      expect(row.roundingRule).toBe("UNKNOWN");
      expect(row.liveCollectionVerified).toBe(false);
    }
    expect(priceStock.validateCurrency("HUF").ok).toBe(true);
    expect(priceStock.validateCurrency("RON").ok).toBe(true);
    expect(priceStock.validateCurrency("DKK").ok).toBe(true);
    expect(priceStock.validateCurrency("SEK").ok).toBe(true);
    expect(priceStock.validatePriceStockRecord({ currency: "HUF", purchasePrice: 10, stock: null })).toMatchObject({
      warnings: expect.arrayContaining(["STOCK_UNKNOWN"]),
    });
    expect(priceStock.validatePriceStockRecord({ currency: "HUF", purchasePrice: 10, stock: null }).normalized.stock).toBeNull();
  });

  it("fails closed on supplier auth, health and dry-run stock presentation", async () => {
    const base = new BaseSupplierAdapter({ id: "base", name: "Base" });
    await expect(base.authenticate()).resolves.toMatchObject({ ok: false, live: false });
    await expect(base.healthCheck()).resolves.toMatchObject({ ok: false, integrationSuccess: false });
    await expect(base.submitOrder()).rejects.toThrow(/BUZZARD_SALES_ENABLED=0/);
    const dry = new DryRunSupplierAdapter({ id: "dry", name: "Dry" });
    await expect(dry.healthCheck()).resolves.toMatchObject({
      ok: false,
      live: false,
      dryRun: true,
      integrationSuccess: false,
    });
    const stock = await dry.fetchStock();
    expect(stock[0].live).toBe(false);
    expect(stock[0].source).toBe("dry_run_sample");
  });

  it("keeps supplier return terms unbound and support operations UNKNOWN", () => {
    expect(gates.getSupplierReturnAlignment()).toMatchObject({
      supplierReturnWindow: "UNKNOWN",
      writtenSupplierConfirmation: false,
      aligned: false,
      closed: false,
    });
    const support = gates.listEu27SupportOperations();
    expect(support).toHaveLength(27);
    expect(support.every((row) => row.hours === "UNKNOWN" && row.owner === "UNKNOWN" && row.liveStaff === false)).toBe(true);
  });

  it("rejects illegal order transitions and live paid or shipped states while sales stay off", () => {
    expect(canTransitionOrder(ORDER_STATUS.PENDING, ORDER_STATUS.DELIVERED)).toBe(false);
    expect(canTransitionOrder(ORDER_STATUS.CANCELLED, ORDER_STATUS.PAID)).toBe(false);
    const illegal = orderService.transitionOrderStatus("missing-order", ORDER_STATUS.PAID);
    expect(illegal.error).toBe("order_not_found");
    const consistency = orderService.readOrderTransitionConsistency("NOT_A_STATUS");
    expect(consistency.known).toBe(false);
  });

  it("does not treat a missing category translation as a confirmed locale label", () => {
    const status = getCategoryLabelStatus({ id: "cat-missing", name: "Bremsen" }, "pl");
    expect(status.fallbackUsed).toBe(true);
    expect(status.languageStatus).toBe("UNKNOWN");
    expect(EU27).toHaveLength(27);
  });

  it("binds EU consumer baseline to every country and keeps national extras unverified", () => {
    const rows = listEu27ConsumerLawStatus();
    expect(rows).toHaveLength(27);
    for (const row of rows) {
      const gate = gates.getConsumerLawStatus(row.country);
      expect(row.euWithdrawalDays).toBe(14);
      expect(row.euMinimumWarrantyYears).toBe(2);
      expect(gate.euWithdrawalDays).toBe(row.euWithdrawalDays);
      expect(row.nationalWithdrawalExtra).toBe("UNKNOWN");
      expect(row.nationalWarrantyExtra).toBe("UNKNOWN");
      expect(row.legalApproval).toBe(false);
      expect(row.displayNationalAsVerified).toBe(false);
    }
    expect(getCountryConsumerLawStatus("DE").nationalConfirmation).toBe("UNKNOWN");
  });

  it("completes a 27-country shipping schema without turning DEFAULT into a tariff", () => {
    const schemas = listEu27ShippingSchemas();
    expect(schemas).toHaveLength(27);
    expect(gates.listEu27ShippingSchemas()).toHaveLength(27);
    for (const schema of schemas) {
      expect(schema.schemaComplete).toBe(true);
      expect(schema.estimatedDelivery).toBe("UNKNOWN");
      expect(schema.liveCarrier).toBe(false);
      expect(schema.deliveryCalculationBlocked).toBe(true);
      expect(schema.defaultIsCountryTariff).toBe(false);
      expect(schema.currency).toBe(schema.marketCurrency);
      expect(getDeliveryEstimate(schema.country)).toBe("UNKNOWN");
      const market = marketCountries.find((row) => row.code === schema.country);
      expect(market?.deliveryDays).toBe("UNKNOWN");
      expect(market?.currency).toBe(schema.marketCurrency);
    }
    expect(schemas.find((row) => row.country === "PL")?.currency).toBe("PLN");
    expect(schemas.find((row) => row.country === "IT")).toMatchObject({
      sourcedTariff: false,
      price: "UNKNOWN",
      methods: "UNKNOWN",
    });
    expect(quoteShippingCost(20, "standard", "DEFAULT", 2).blocked).toBe(true);
    expect(shippingEngine.calculateShipping({ country: "IT", subtotal: 20 }).shipping).toBeNull();
    expect(dbShipping.calculateShipping("IT", 2, 20)).toBeNull();
    expect(dbShipping.calculateShipping("DE", 2, 20)).toBe(4.99);
  });

  it("routes all 27 countries without inventing staff, hours, or SLA", () => {
    for (const code of EU27) {
      const routed = support.routeSupportRequest({ country: code });
      expect(routed.country).toBe(code);
      expect(routed.hours).toBe("UNKNOWN");
      expect(routed.owner).toBe("UNKNOWN");
      expect(routed.staff).toBe("UNKNOWN");
      expect(routed.supportAddress).toBe("UNKNOWN");
      expect(routed.liveStaff).toBe(false);
      expect(routed.responseSla).toBe("UNKNOWN");
    }
    expect(support.routeSupportRequest({ country: "IE" }).officialLocaleMissing).toBe(false);
    expect(gates.listEu27SupportOperations().every((row) => row.supportAddress === "UNKNOWN")).toBe(true);
  });

  it("rejects estimated costs and lists each missing profit component", () => {
    expect(
      pricing.evaluateNetProfit({
        salePrice: 55.2,
        purchasePrice: 40,
        shippingCost: { amount: 4, estimated: true },
        paymentFee: 1,
        marketplaceFee: 1,
        returnReserve: 1,
        taxCost: 0,
        operationalCost: 0,
      })
    ).toMatchObject({ ok: false, code: "cost_unknown", missing: ["shippingCost"] });
    expect(
      quotePrice({
        supplierCost: 40,
        shippingCost: 6,
        marketplaceFee: 4,
        paymentFee: 1,
        returnReserve: 1,
        taxCost: 0,
        operationalCost: { amount: 2, source: "estimate" },
      })
    ).toMatchObject({ blocked: true, code: "cost_unknown", recommendedPrice: null, missingCosts: ["operationalCost"] });
  });

  it("keeps country payment configs UNKNOWN and never marks collection paid", async () => {
    const rows = listEu27PaymentConfigs();
    expect(rows).toHaveLength(27);
    for (const row of rows) {
      expect(row.methods).toBe("UNKNOWN");
      expect(row.p0Dependency).toBe("P0-07");
      expect(row.collectionEnabled).toBe(false);
      expect(listLivePaymentMethodsForCountry(row.country)).toEqual([]);
    }
    const paid = await processPayment("paypal", {
      orderId: "dry",
      orderNumber: "DRY-2",
      amount: 20,
      currency: "PLN",
      customerEmail: "buyer@example.test",
      returnUrl: "https://example.test/return",
    });
    expect(paid.success).toBe(false);
    expect(paid.status).not.toBe("paid");
  });

  it("keeps missing seller registration UNKNOWN", () => {
    const identity = getSellerIdentityStatus();
    expect(identity.registerNumber === "UNKNOWN" || identity.registerNumberPublished).toBe(true);
    expect(identity.invented).toBe(false);
    expect(gates.getSellerIdentityStatus({ street: "", vatId: "", registerNumber: "" })).toMatchObject({
      street: "UNKNOWN",
      vatId: "UNKNOWN",
      registerNumber: "UNKNOWN",
      complete: false,
    });
  });

  it("keeps quote currency aligned and refuses paid collection for non-EUR markets", async () => {
    for (const row of gates.listNonEurCollectionStatus()) {
      expect(row.alignedQuoteCurrency).toBe(true);
      expect(row.collectionEnabled).toBe(false);
    }
    const quote = calculateOrderQuote(
      [{ productId: "missing-product", variantIds: [], qty: 1 }],
      "standard",
      undefined,
      "PL"
    );
    expect(quote).toBeNull();
    const paid = await processPayment("stripe", {
      orderId: "dry",
      orderNumber: "DRY-3",
      amount: 20,
      currency: "UNKNOWN",
      customerEmail: "buyer@example.test",
      returnUrl: "https://example.test/return",
    });
    expect(paid.status).toBe("failed");
  });

  it("keeps supplier terms configurable and tracks customer return apart from supplier credit", () => {
    supplierReturnTerms.resetSupplierReturnTerms();
    expect(supplierReturnTerms.getSupplierReturnTerms()).toMatchObject({
      returnWindow: "UNKNOWN",
      warranty: "UNKNOWN",
      writtenSupplierConfirmation: false,
    });
    supplierReturnTerms.configureSupplierReturnTerms({
      supplierId: "SUP-TEST",
      returnWindow: "3 days",
      warranty: "3 months",
      writtenSupplierConfirmation: false,
    });
    expect(supplierReturnTerms.getSupplierReturnTerms().returnWindow).toBe("UNKNOWN");
    const existing = db.prepare("SELECT id, status FROM rma_returns ORDER BY id LIMIT 1").get();
    expect(existing).toBeTruthy();
    expect(returnsRma.updateReturnStatus(existing.id, { status: "approved" })).toMatchObject({
      code: "supplier_return_confirmation_missing",
      accepted: false,
      supplierCreditCreated: false,
    });
    const credit = returnsRma.recordSupplierCredit(existing.id, { supplierId: "SUP-TEST" });
    expect(credit.created).toBe(false);
    expect(credit.supplierCreditTrackedSeparately).toBe(true);
    expect(credit.customerReturnStatus).toBe(existing.status);
    expect(returnsRma.listSupplierCredits(existing.id).every((row) => row.status === "blocked")).toBe(true);
    supplierReturnTerms.resetSupplierReturnTerms();
  });

  it("keeps AB-27 country, language, VAT, shipping, law, and support data aligned", () => {
    const rows = gates.listEu27CountryConfigStatus();
    expect(rows).toHaveLength(27);
    for (const row of rows) {
      const market = marketCountries.find((item) => item.code === row.country);
      const vatKey = row.country === "GR" ? "EL" : row.country;
      expect(market).toBeTruthy();
      expect(row.language).toBe(market.language);
      expect(row.currency).toBe(market.currency);
      expect(row.taxRate).toBe(standardVat[vatKey]);
      expect(Math.round(Number(market.taxRate) * 1000) / 10).toBe(standardVat[vatKey]);
      expect(row.shippingSchema.currency).toBe(row.currency);
      expect(row.consumerLaw.euWithdrawalDays).toBe(14);
      expect(row.consumerLaw.nationalConfirmation).toBe("UNKNOWN");
      expect(row.payment.currency).toBe(row.currency);
      expect(row.payment.methods).toBe("UNKNOWN");
      expect(row.support.language).toBe(row.language);
      expect(row.support.hours).toBe("UNKNOWN");
      expect(row.salesEnabled).toBe(false);
    }
    expect(gates.getP1SafetySnapshot().salesEnabled).toBe(false);
  });

  it("does not publish invented shipping, delivery, or 30-day return promises in locale catalogs", () => {
    const localeFiles = [
      "lib/i18n/locales/de.ts",
      "lib/i18n/locales/en.ts",
      "lib/i18n/locales/tr.ts",
      "lib/i18n/locales/ar.ts",
      ...readdirSync("lib/i18n/locales/messages")
        .filter((name) => name.endsWith(".json"))
        .map((name) => join("lib/i18n/locales/messages", name)),
    ];
    const banned = [
      /30[- ]?(day|Tage|gün|dni|jours|giorni|dagar)/i,
      /€\s*79|79\s*€|79€/,
      /1[–-]3\s*(Werktag|business|iş gün|dni roboc|jours ouvr|giorni lavor)/i,
      /SCHNELLE LIEFERUNG|KOSTENLOSER VERSAND|FAST DELIVERY|FREE SHIPPING/,
    ];
    for (const file of localeFiles) {
      const text = readFileSync(file, "utf8");
      for (const pattern of banned) {
        expect(text, `${file} still matches ${pattern}`).not.toMatch(pattern);
      }
    }
  });
});
