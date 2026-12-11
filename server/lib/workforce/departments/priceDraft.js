"use strict";

const { quote } = require("../../buzzardNative/core/specialists/pricingEngine");

function matchMarket({ sku, variant, condition, market }) {
  if (!market) return { comparable: false, code: "NO_MARKET_PRICE", price: null };
  const same = market.sku === sku && market.variant === variant && market.condition === condition;
  if (!same) return { comparable: false, code: "MARKET_IDENTITY_MISMATCH", price: null };
  const price = Number(market.price);
  if (!Number.isFinite(price)) return { comparable: false, code: "MARKET_PRICE_INVALID", price: null };
  return { comparable: true, code: "MARKET_MATCHED", price };
}

function draftPrice(input = {}) {
  const identity = matchMarket(input);
  if (input.market && !identity.comparable) {
    return {
      ok: false,
      code: identity.code,
      chargeable: false,
      vatChargeable: false,
      salesEnabled: false,
      livePublish: false,
      catalogWrite: false,
      commercialStarted: false,
    };
  }
  const priced = quote({
    supplierCost: input.supplierCost,
    shipping: input.shippingCost,
    marketplaceCommission: input.marketplaceFee,
    vat: input.vat,
    returnReserve: input.returnReserve,
    paymentFees: input.paymentFees,
    fx: input.fx == null ? 1 : input.fx,
    marketPrice: identity.comparable ? identity.price : undefined,
    category: input.category || "other",
  });
  const vatVerified = input.vatVerified === true;
  return {
    ok: priced.ok === true,
    code: priced.ok ? (vatVerified ? "PRICE_DRAFT" : "VAT_UNVERIFIED") : priced.code,
    quote: priced,
    market: identity,
    currency: input.currency || "EUR",
    chargeable: false,
    vatChargeable: false,
    salesEnabled: false,
    livePublish: false,
    autoSale: false,
    catalogWrite: false,
    commercialStarted: false,
  };
}

module.exports = { draftPrice, matchMarket };
