import { getMarket } from "@/lib/market-engine/registry";
import { roundMoney } from "@/lib/market-engine/money";
import { convertCurrency } from "./currency";
import { resolveSupplierCost } from "./cost";
import { resolveShippingCost } from "./shipping";
import { resolveFees } from "./fees";
import { calculateReturnReserves } from "./returns";
import { calculateContributionMargin } from "./margin";
import { applyVatToNetPrice } from "./vat";
import { applyRoundingAndValidate } from "./rules";
import { applyDynamicPricing } from "./dynamic";
import { getMinimumProfitAmount, getPriceBounds } from "./registry";
import { recordPricingAudit } from "./observability";
import { pricingFail, pricingOk, type PricingEngineResult } from "./result";
import type { PriceQuote, PricingInput, PricingResult, PricingStatus } from "./types";

function failedTaxContext() {
  return { rate: 0, included: false, reverseCharge: false, reason: "FAILED", vatVerified: false, chargeable: false, rateKnown: false };
}

/**
 * Central deterministic price calculation.
 *
 * Formula:
 * totalVariableCost = supplierCost + shipping + marketplaceFee + paymentFee + returnReserve + refundReserve
 * customerNetPrice = totalVariableCost / (1 - targetMargin)
 * optional local dynamic recommendation
 * VAT estimated from local unverified snapshots; chargeable stays false
 * Rounding applied to gross, margin recalculated
 *
 * Unknown cost blocks calculation. Live writes stay disabled.
 */
export function calculatePrice(input: PricingInput): PricingResult {
  const started = Date.now();
  const calculatedAt = new Date().toISOString();

  const market = getMarket(input.marketId);
  if (!market) {
    const result = buildFailedResult(input, "MISSING_MARKET", calculatedAt);
    recordPricingAudit(input, result, Date.now() - started);
    return result;
  }

  const marketCurrency = input.currency ?? market.currency;
  const bounds = getPriceBounds();
  const minimumProfitEur =
    input._testOverrides?.minimumProfitAmount ?? getMinimumProfitAmount();
  const convertedMinimumProfit = convertCurrency(minimumProfitEur, "EUR", marketCurrency);
  if (convertedMinimumProfit == null) {
    const result = buildFailedResult(input, "MISSING_CURRENCY", calculatedAt, marketCurrency);
    recordPricingAudit(input, result, Date.now() - started);
    return result;
  }
  const minimumProfitAmount = convertedMinimumProfit;

  if (!input.supplierOffer) {
    const result = buildFailedResult(input, "NO_SUPPLIER_OFFER", calculatedAt, marketCurrency);
    recordPricingAudit(input, result, Date.now() - started);
    return result;
  }

  if (input.supplierOffer.stock <= 0) {
    const result = buildFailedResult(input, "OUT_OF_STOCK", calculatedAt, marketCurrency);
    recordPricingAudit(input, result, Date.now() - started);
    return result;
  }

  const supplierCost = resolveSupplierCost(input, marketCurrency);
  if (!supplierCost.valid) {
    const status = supplierCost.reason === "MISSING_CURRENCY" ? "MISSING_CURRENCY" : "MISSING_COST";
    const result = buildFailedResult(input, status, calculatedAt, marketCurrency);
    recordPricingAudit(input, result, Date.now() - started);
    return result;
  }

  const shipping = resolveShippingCost({
    productId: input.productId,
    marketId: input.marketId,
    supplierId: input.supplierId,
    targetCurrency: marketCurrency,
    override: input.knownShippingCost ?? input._testOverrides?.shippingCost,
  });
  if (!shipping.valid) {
    const status =
      shipping.reason === "MISSING_CURRENCY" ? "MISSING_CURRENCY" : "MISSING_SHIPPING_COST";
    const result = buildFailedResult(input, status, calculatedAt, marketCurrency);
    recordPricingAudit(input, result, Date.now() - started);
    return result;
  }

  const feeBase = roundMoney(supplierCost.convertedNetPrice + shipping.shippingCost);
  const fees = resolveFees({
    channel: input.channel,
    marketId: input.marketId,
    categoryId: input.categoryId,
    paymentMethod: input.paymentMethod,
    feeBaseAmount: feeBase,
    currency: marketCurrency,
  });
  if (!fees.valid) {
    const status = fees.reason === "MISSING_CURRENCY" ? "MISSING_CURRENCY" : "MISSING_FEES";
    const result = buildFailedResult(input, status, calculatedAt, marketCurrency);
    recordPricingAudit(input, result, Date.now() - started);
    return result;
  }

  const reserves = calculateReturnReserves(
    supplierCost.convertedNetPrice,
    input.categoryId,
    marketCurrency
  );
  if (!reserves.valid) {
    const status =
      reserves.reason === "MISSING_CURRENCY" ? "MISSING_CURRENCY" : "MISSING_RETURN_RESERVE";
    const result = buildFailedResult(input, status, calculatedAt, marketCurrency);
    recordPricingAudit(input, result, Date.now() - started);
    return result;
  }

  const totalVariableCost = roundMoney(
    feeBase + fees.totalFees + reserves.returnCostReserve + reserves.refundCostReserve
  );

  const marginCalc = calculateContributionMargin(totalVariableCost, {
    marketId: input.marketId,
    categoryId: input.categoryId,
    channel: input.channel,
    marketplaceId: input.channel,
    supplierId: input.supplierId,
    targetMarginPercent: input._testOverrides?.targetMarginPercent,
    minimumMarginPercent: input._testOverrides?.minimumMarginPercent,
    minimumProfitAmount,
    minimumPrice: bounds.minimumPrice,
    maximumPrice: bounds.maximumPrice,
  });

  const dynamic = applyDynamicPricing({
    baseNetPrice: marginCalc.customerNetPrice,
    totalVariableCost,
    minimumMarginPercent: marginCalc.minimumMarginPercent,
    minimumProfitAmount,
    minimumPrice: bounds.minimumPrice,
    maximumPrice: bounds.maximumPrice,
    competitorPrice: input.competitorPrice,
    marketAveragePrice: input.marketAveragePrice,
    lowestMarketPrice: input.lowestMarketPrice,
  });

  const vatBreakdown = applyVatToNetPrice(dynamic.customerNetPrice, {
    marketId: input.marketId,
    sellerCountry: input.sellerCountry,
    customerType: input.customerType,
  });

  const postRound = applyRoundingAndValidate(
    vatBreakdown,
    totalVariableCost,
    marginCalc.minimumMarginPercent,
    {
      marketId: input.marketId,
      channel: input.channel,
      currency: marketCurrency,
      minimumProfitAmount,
    }
  );

  let pricingStatus = marginCalc.pricingStatus;
  if (pricingStatus === "VALID" && postRound.pricingStatus !== "VALID") {
    pricingStatus = postRound.pricingStatus;
  } else if (postRound.pricingStatus !== "VALID") {
    pricingStatus = postRound.pricingStatus;
  }

  if (dynamic.applied && pricingStatus === "VALID") {
    if (postRound.netProfit < minimumProfitAmount) pricingStatus = "BELOW_MINIMUM_PROFIT";
    if (postRound.buzzardContributionMargin < marginCalc.minimumMarginPercent) {
      pricingStatus = "BELOW_MINIMUM_MARGIN";
    }
  }

  const result: PricingResult = {
    productId: input.productId,
    supplierId: input.supplierId,
    supplierOfferId: input.supplierOfferId ?? input.supplierOffer.supplierSku,
    marketId: input.marketId,
    channel: input.channel,
    currency: marketCurrency,

    supplierNetPrice: supplierCost.supplierNetPrice,
    supplierGrossPrice: supplierCost.supplierGrossPrice,
    supplierCurrency: supplierCost.supplierCurrency,

    shippingCost: shipping.shippingCost,
    shippingCurrency: shipping.shippingCurrency,

    paymentFee: fees.paymentFee,
    marketplaceFee: fees.marketplaceFee,
    marketplaceFixedFee: fees.marketplaceFixedFee,

    returnCostReserve: reserves.returnCostReserve,
    refundCostReserve: reserves.refundCostReserve,
    otherVariableCosts: 0,

    taxContext: vatBreakdown.taxContext,
    vatVerified: vatBreakdown.vatVerified,
    chargeable: false,
    live: false,
    dryRun: true,
    targetMarginPercent: marginCalc.targetMarginPercent,
    minimumMarginPercent: marginCalc.minimumMarginPercent,
    minimumProfitAmount,
    maximumPrice: bounds.maximumPrice,
    minimumPrice: bounds.minimumPrice,

    customerNetPrice: postRound.customerNetPrice,
    customerVat: postRound.customerVat,
    customerGrossPrice: postRound.customerGrossPrice,

    buzzardContributionMargin: postRound.buzzardContributionMargin,
    netProfit: postRound.netProfit,
    pricingStatus,
    calculatedAt,
    totalVariableCost,
    competitivePricing: {
      competitorPrice: input.competitorPrice,
      marketAveragePrice: input.marketAveragePrice,
      lowestMarketPrice: input.lowestMarketPrice,
      recommendedCompetitivePrice: dynamic.recommendedCompetitivePrice,
      applied: dynamic.applied,
      reason: dynamic.reason,
    },
  };

  recordPricingAudit(input, result, Date.now() - started);
  return result;
}

function buildFailedResult(
  input: PricingInput,
  status: PricingStatus,
  calculatedAt: string,
  currency = "EUR"
): PricingResult {
  return {
    productId: input.productId,
    supplierId: input.supplierId,
    supplierOfferId: input.supplierOfferId,
    marketId: input.marketId,
    channel: input.channel,
    currency,
    supplierNetPrice: 0,
    supplierGrossPrice: 0,
    supplierCurrency: input.supplierOffer?.currency ?? "",
    shippingCost: 0,
    shippingCurrency: currency,
    paymentFee: 0,
    marketplaceFee: 0,
    marketplaceFixedFee: 0,
    returnCostReserve: 0,
    refundCostReserve: 0,
    otherVariableCosts: 0,
    taxContext: failedTaxContext(),
    vatVerified: false,
    chargeable: false,
    live: false,
    dryRun: true,
    targetMarginPercent: 0,
    minimumMarginPercent: 0,
    minimumProfitAmount: getMinimumProfitAmount(),
    maximumPrice: 0,
    minimumPrice: 0,
    customerNetPrice: 0,
    customerVat: 0,
    customerGrossPrice: 0,
    buzzardContributionMargin: 0,
    netProfit: 0,
    pricingStatus: status,
    calculatedAt,
    totalVariableCost: 0,
  };
}

/** Recalculate price after supplier price update — does not affect existing order snapshots. */
export function recalculatePriceAfterSupplierUpdate(input: PricingInput): PricingResult {
  return calculatePrice(input);
}

function toQuote(result: PricingResult): PriceQuote {
  return {
    currency: result.currency,
    net: result.customerNetPrice,
    vat: result.customerVat,
    gross: result.customerGrossPrice,
    chargeable: false,
    vatVerified: result.vatVerified,
    vatRate: result.taxContext.rate,
    liveTaxService: false,
    pricingStatus: result.pricingStatus,
    breakdown: result,
  };
}

/** Public quote API — shared result shape, live false, VAT non-chargeable. */
export function quotePrice(input: PricingInput): PricingEngineResult<PriceQuote> {
  const result = calculatePrice(input);
  const quote = toQuote(result);
  if (result.pricingStatus !== "VALID") {
    return pricingFail(result.pricingStatus, result.pricingStatus, quote);
  }
  return pricingOk(quote, "QUOTE_READY");
}
