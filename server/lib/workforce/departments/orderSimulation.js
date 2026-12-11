"use strict";

function simulateOrder(input = {}) {
  const locked = {
    ok: false,
    realOrder: false,
    chargeable: false,
    orderSent: false,
    purchaseStarted: false,
    paymentStarted: false,
    shipmentCreated: false,
    labelCreated: false,
    catalogWrite: false,
    commercialStarted: false,
  };
  if (input.execute === true || input.send === true || input.pay === true || input.purchase === true || input.ship === true) {
    return { ...locked, code: "COMMERCIAL_BLOCKED" };
  }
  if (!input.sku || input.supplierSku !== input.sku || (input.supplierVariant && input.variant && input.supplierVariant !== input.variant)) {
    return { ...locked, code: "ORDER_MATCH_FAILED" };
  }
  if (input.shownAsExact === true || input.stockCode === "STOCK_NOT_DEFINITIVE" || input.stale === true) {
    return { ...locked, code: "STOCK_NOT_DEFINITIVE" };
  }
  if (input.chargeable === true || (input.vatVerified === true && input.priceCode !== "VAT_UNVERIFIED")) {
    return { ...locked, code: "VAT_UNVERIFIED" };
  }
  if (input.priceCode !== "VAT_UNVERIFIED") return { ...locked, code: "VAT_UNVERIFIED" };
  return {
    ok: true,
    code: "ORDER_SIMULATION",
    realOrder: false,
    status: "SIMULATED",
    sku: input.sku,
    variant: input.variant || null,
    cancel: { status: "CANCEL_SIMULATION", executed: false },
    return: { status: "RETURN_SIMULATION", executed: false },
    supplierPrep: { ready: true, orderSent: false },
    shipping: { cost: Number(input.shippingCost) || 0, currency: "EUR", labelCreated: false },
    vat: "VAT_UNVERIFIED",
    chargeable: false,
    orderSent: false,
    purchaseStarted: false,
    paymentStarted: false,
    shipmentCreated: false,
    labelCreated: false,
    catalogWrite: false,
    commercialStarted: false,
  };
}

module.exports = { simulateOrder };
