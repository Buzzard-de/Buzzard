import { describe, it, expect, beforeEach } from "vitest";
import {
  calculatePrice,
  quotePrice,
  resolveSupplierCost,
  resolveShippingCost,
  resolveFees,
  calculateReturnReserves,
  calculateContributionMargin,
  applyDynamicPricing,
  resolveLocalVatRate,
  isVatChargeable,
  applyVatToNetPrice,
  createPriceSnapshot,
  rejectClientPricingModification,
  getPricingEngineSafetyStatus,
  buildFixturePricingInput,
  clearPricingAuditLog,
} from "./index";

describe("Pricing Engine completion", () => {
  beforeEach(() => {
    clearPricingAuditLog();
  });

  describe("shared result shape and live lock", () => {
    it("returns live false dry-run quotes and never marks VAT chargeable", () => {
      const quoted = quotePrice(buildFixturePricingInput("reifen-pilot-sport"));
      expect(quoted.ok).toBe(true);
      expect(quoted.live).toBe(false);
      expect(quoted.dryRun).toBe(true);
      expect(quoted.data?.chargeable).toBe(false);
      expect(quoted.data?.liveTaxService).toBe(false);
      expect(quoted.data?.vatVerified).toBe(false);
      expect(quoted.data?.currency).toBe("EUR");
      expect(quoted.data?.net).toBeGreaterThan(0);
      expect(quoted.data?.gross).toBeGreaterThan(quoted.data!.net);
      expect(quoted.data?.breakdown.live).toBe(false);
      expect(quoted.data?.breakdown.chargeable).toBe(false);
    });

    it("exposes a blocked commercial safety status", () => {
      const status = getPricingEngineSafetyStatus();
      expect(status.live).toBe(false);
      expect(status.dryRun).toBe(true);
      expect(status.data?.salesEnabled).toBe(false);
      expect(status.data?.stockBuy).toBe("BLOCKED");
      expect(status.data?.livePriceWrite).toBe(false);
      expect(status.data?.vatChargeable).toBe(false);
    });
  });

  describe("supplier cost", () => {
    it("resolves a trusted supplier offer into market currency", () => {
      const input = buildFixturePricingInput("motoroel-5w30");
      const cost = resolveSupplierCost(input, "EUR");
      expect(cost.valid).toBe(true);
      expect(cost.convertedNetPrice).toBe(30);
    });

    it("blocks quoting when supplier cost is unknown", () => {
      const input = buildFixturePricingInput("reifen-pilot-sport");
      input.supplierOffer.supplierPrice = 0;
      const result = calculatePrice(input);
      expect(result.pricingStatus).toBe("MISSING_COST");
      expect(result.customerGrossPrice).toBe(0);
      const quoted = quotePrice(input);
      expect(quoted.ok).toBe(false);
      expect(quoted.code).toBe("MISSING_COST");
      expect(quoted.live).toBe(false);
    });

    it("blocks quoting when supplier currency cannot be converted", () => {
      const input = buildFixturePricingInput("reifen-pilot-sport", { supplierCurrency: "XXX" });
      const result = calculatePrice(input);
      expect(result.pricingStatus).toBe("MISSING_CURRENCY");
    });
  });

  describe("shipping cost", () => {
    it("uses local fixture shipping costs", () => {
      const tire = resolveShippingCost({
        productId: "reifen-pilot-sport",
        marketId: "DE",
        supplierId: "TEST_SUPPLIER_A",
        targetCurrency: "EUR",
      });
      expect(tire.valid).toBe(true);
      expect(tire.shippingCost).toBe(10);
      expect(tire.source).toBe("fixture");
    });

    it("uses the local Turkey table instead of inventing a live carrier rate", () => {
      const quote = resolveShippingCost({
        productId: "unknown-sku",
        marketId: "TR",
        supplierId: "TEST_SUPPLIER_A",
        targetCurrency: "TRY",
      });
      expect(quote.valid).toBe(true);
      expect(quote.source).toBe("region");
      expect(quote.shippingCost).toBeGreaterThan(15);
    });

    it("blocks quoting when shipping cost is unknown", () => {
      const input = buildFixturePricingInput("reifen-pilot-sport", {
        _testOverrides: { shippingCost: Number.NaN },
      });
      const result = calculatePrice(input);
      expect(result.pricingStatus).toBe("MISSING_SHIPPING_COST");
      expect(quotePrice(input).ok).toBe(false);
    });
  });

  describe("marketplace fees", () => {
    it("applies local Amazon fees above the direct channel", () => {
      const direct = calculatePrice(buildFixturePricingInput("reifen-pilot-sport", { channel: "direct" }));
      const amazon = calculatePrice(buildFixturePricingInput("reifen-pilot-sport", { channel: "amazon" }));
      expect(direct.pricingStatus).toBe("VALID");
      expect(amazon.pricingStatus).toBe("VALID");
      expect(amazon.marketplaceFee).toBeGreaterThan(direct.marketplaceFee);
      expect(amazon.customerGrossPrice).toBeGreaterThan(direct.customerGrossPrice);
    });

    it("blocks quoting when the marketplace fee schedule is unknown", () => {
      const fees = resolveFees({
        channel: "unknown-market",
        marketId: "DE",
        feeBaseAmount: 70,
        currency: "EUR",
      });
      expect(fees.valid).toBe(false);
      expect(fees.reason).toBe("MISSING_FEES");

      const input = buildFixturePricingInput("reifen-pilot-sport");
      (input as { channel: string }).channel = "unknown-market";
      const result = calculatePrice(input);
      expect(result.pricingStatus).toBe("MISSING_FEES");
    });
  });

  describe("VAT calculation", () => {
    it("estimates German VAT from the local overlay and keeps it non-chargeable", () => {
      const local = resolveLocalVatRate("DE");
      expect(local.vatRate).toBe(0.19);
      expect(local.vatVerified).toBe(false);
      expect(local.chargeable).toBe(false);
      expect(local.liveTaxService).toBe(false);
      expect(isVatChargeable("DE")).toBe(false);

      const vat = applyVatToNetPrice(100, { marketId: "DE", customerType: "B2C" });
      expect(vat.customerVat).toBe(19);
      expect(vat.customerGrossPrice).toBe(119);
      expect(vat.chargeable).toBe(false);
      expect(vat.vatVerified).toBe(false);
      expect(vat.liveTaxService).toBe(false);
    });

    it("does not invent a VAT rate for an unknown country", () => {
      const local = resolveLocalVatRate("XX");
      expect(local.vatRate).toBeNull();
      expect(local.source).toBe("UNKNOWN");
      const vat = applyVatToNetPrice(100, { marketId: "XX" });
      expect(vat.customerVat).toBe(0);
      expect(vat.chargeable).toBe(false);
      expect(vat.taxContext.reason).toBe("VAT_RATE_UNKNOWN");
    });
  });

  describe("return reserve", () => {
    it("includes local return and refund reserves in variable cost", () => {
      const reserves = calculateReturnReserves(60, "automotive-tires", "EUR");
      expect(reserves.valid).toBe(true);
      expect(reserves.returnCostReserve).toBeGreaterThan(0);
      expect(reserves.refundCostReserve).toBeGreaterThan(0);

      const result = calculatePrice(buildFixturePricingInput("reifen-pilot-sport"));
      expect(result.returnCostReserve).toBeGreaterThan(0);
      expect(result.totalVariableCost).toBeGreaterThan(result.supplierNetPrice + result.shippingCost);
    });
  });

  describe("minimum profit rules", () => {
    it("uses contribution margin rather than markup", () => {
      const calc = calculateContributionMargin(80, {
        targetMarginPercent: 0.2,
        minimumMarginPercent: 0.05,
        minimumProfitAmount: 0.5,
      });
      expect(calc.customerNetPrice).toBe(100);
      expect(calc.buzzardContributionMargin).toBeCloseTo(0.2, 2);
      expect(calc.customerNetPrice).not.toBe(96);
    });

    it("rejects a price below the minimum margin", () => {
      const input = buildFixturePricingInput("reifen-pilot-sport", {
        _testOverrides: { targetMarginPercent: 0.01, minimumMarginPercent: 0.5 },
      });
      const result = calculatePrice(input);
      expect(result.pricingStatus).toBe("BELOW_MINIMUM_MARGIN");
    });

    it("rejects a price below the absolute minimum profit", () => {
      const input = buildFixturePricingInput("reifen-pilot-sport", {
        _testOverrides: {
          targetMarginPercent: 0.11,
          minimumMarginPercent: 0,
          minimumProfitAmount: 1000,
        },
      });
      const result = calculatePrice(input);
      expect(result.pricingStatus).toBe("BELOW_MINIMUM_PROFIT");
      expect(result.netProfit).toBeLessThan(1000);
    });
  });

  describe("dynamic pricing", () => {
    it("recommends a local undercut without writing a live price", () => {
      const baseline = calculatePrice(buildFixturePricingInput("reifen-pilot-sport"));
      const dynamic = calculatePrice({
        ...buildFixturePricingInput("reifen-pilot-sport"),
        lowestMarketPrice: baseline.customerNetPrice - 5,
      });
      expect(dynamic.live).toBe(false);
      expect(dynamic.competitivePricing?.applied).toBe(true);
      expect(dynamic.live).toBe(false);
      expect(dynamic.customerNetPrice).toBeLessThan(baseline.customerNetPrice);
      expect(dynamic.netProfit).toBeGreaterThanOrEqual(dynamic.minimumProfitAmount);
    });

    it("does not undercut through the minimum profit floor", () => {
      const recommendation = applyDynamicPricing({
        baseNetPrice: 100,
        totalVariableCost: 90,
        minimumMarginPercent: 0.05,
        minimumProfitAmount: 8,
        minimumPrice: 1,
        maximumPrice: 99999,
        lowestMarketPrice: 91,
      });
      expect(recommendation.applied).toBe(true);
      expect(recommendation.customerNetPrice).toBeGreaterThanOrEqual(98);
      expect(recommendation.reason).toBe("MINIMUM_PROFIT_FLOOR");
      expect(recommendation.livePriceWrite).toBe(false);
    });
  });

  describe("snapshot and client writes", () => {
    it("captures a non-chargeable snapshot and rejects client price writes", () => {
      const result = calculatePrice(buildFixturePricingInput("bremsscheibe-280"));
      const snapshot = createPriceSnapshot(result);
      expect(snapshot.chargeable).toBe(false);
      expect(snapshot.vatVerified).toBe(false);
      expect(rejectClientPricingModification({ customerGrossPrice: 1 }).allowed).toBe(false);
    });
  });
});
