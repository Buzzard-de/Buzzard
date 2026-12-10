/**
 * Pricing quote. A recommendation is not a price write.
 */
const { calculateSalePrice } = require("../pricing");
const { MODE, label } = require("../integrationMode");

function quotePrice({
  supplierCost = 0,
  shippingCost = 0,
  marketplaceFee = 0,
  paymentFee = 0,
  returnReserve = 0,
  operationalCost = 0,
  minimumProfit = 0,
  targetMargin = 0.38,
  currency = "EUR",
} = {}) {
  const cost =
    Number(supplierCost) +
    Number(shippingCost) +
    Number(marketplaceFee) +
    Number(paymentFee) +
    Number(returnReserve) +
    Number(operationalCost);
  const markupPercent = Number(targetMargin) <= 1 ? Number(targetMargin) * 100 : Number(targetMargin);
  const recommended = calculateSalePrice({
    supplierPrice: cost,
    markupPercent,
    minimumMarginPercent: 12,
    currency,
  });
  const minimumPrice = Math.round(Math.max(cost * 1.12, cost + Number(minimumProfit)) * 100) / 100;
  return {
    cost: Math.round(cost * 100) / 100,
    minimumPrice,
    recommendedPrice: recommended.amount,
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
