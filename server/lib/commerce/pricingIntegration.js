/**
 * Pricing quote. A recommendation is not a price write.
 */
const { calculateSalePrice, evaluateNetProfit } = require("../pricing");
const { MODE, label } = require("../integrationMode");

function knownCost(value) {
  if (value == null || value === "") return null;
  if (typeof value === "object") {
    if (value.estimated === true || value.source === "estimate" || value.real === false) return null;
    return knownCost(value.amount);
  }
  const amount = Number(value);
  return Number.isFinite(amount) ? amount : null;
}

function quotePrice({
  supplierCost,
  shippingCost,
  marketplaceFee,
  paymentFee,
  returnReserve,
  operationalCost,
  taxCost,
  minimumProfit = 0.5,
  targetMargin = 0.38,
  currency = "EUR",
} = {}) {
  const purchase = knownCost(supplierCost);
  if (purchase == null || purchase <= 0) {
    return {
      cost: null,
      minimumPrice: null,
      recommendedPrice: null,
      netProfit: null,
      blocked: true,
      code: "purchase_price_unknown",
      recommendationOnly: true,
      written: false,
      taxAdvice: false,
      liveTaxService: false,
      ...label(MODE.DRY_RUN),
    };
  }

  const parts = {
    shippingCost: knownCost(shippingCost),
    marketplaceFee: knownCost(marketplaceFee),
    paymentFee: knownCost(paymentFee),
    returnReserve: knownCost(returnReserve),
    operationalCost: knownCost(operationalCost),
    taxCost: knownCost(taxCost),
  };
  const missing = Object.entries(parts)
    .filter(([, value]) => value == null)
    .map(([key]) => key);
  if (missing.length) {
    return {
      cost: null,
      minimumPrice: null,
      recommendedPrice: null,
      netProfit: null,
      blocked: true,
      code: "cost_unknown",
      missingCosts: missing,
      recommendationOnly: true,
      written: false,
      taxAdvice: false,
      liveTaxService: false,
      ...label(MODE.DRY_RUN),
    };
  }

  const knownSum = Object.values(parts).reduce((sum, value) => sum + value, 0);
  const cost = Math.round((purchase + knownSum) * 100) / 100;
  const markupPercent = Number(targetMargin) <= 1 ? Number(targetMargin) * 100 : Number(targetMargin);
  const recommended = calculateSalePrice({
    supplierPrice: cost,
    markupPercent,
    minimumMarginPercent: 12,
    currency,
  });
  const floor = Math.max(Number(minimumProfit) || 0.5, 0.5);
  const minimumPrice = Math.round(Math.max(cost * 1.12, cost + floor) * 100) / 100;
  const profit = evaluateNetProfit({
    salePrice: recommended.amount,
    purchasePrice: purchase,
    shippingCost: parts.shippingCost,
    paymentFee: parts.paymentFee,
    marketplaceFee: parts.marketplaceFee,
    returnReserve: parts.returnReserve,
    taxCost: parts.taxCost,
    operationalCost: parts.operationalCost,
    currency,
  });

  return {
    cost,
    minimumPrice,
    recommendedPrice: recommended.amount,
    netProfit: profit.netProfit,
    blocked: recommended.blocked === true || profit.ok !== true,
    code: recommended.code || profit.code,
    missingCosts: [],
    recommendationOnly: true,
    written: false,
    taxAdvice: false,
    liveTaxService: false,
    ...label(MODE.DRY_RUN),
  };
}

function applyPriceChange({ actorType = "HUMAN" } = {}) {
  if (actorType === "AI") {
    return { ok: false, code: "AI_PRICE_WRITE_DENIED", written: false, ...label(MODE.DISABLED) };
  }
  return { ok: false, code: "PRICE_WRITE_NOT_LIVE", written: false, ...label(MODE.DISABLED) };
}

module.exports = { quotePrice, applyPriceChange };
