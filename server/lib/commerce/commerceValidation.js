/**
 * Part 8 — Commerce input validation (server-authoritative pricing)
 */
const { MAX_CART_QUANTITY, MAX_CART_ITEMS } = require("../../core/commerceConstants");

function roundMoney(n) {
  return Math.round(Number(n) * 100) / 100;
}

function readMoneyCents(amount) {
  if (typeof amount !== "number" || !Number.isFinite(amount)) return null;
  return Math.round(roundMoney(amount) * 100);
}

function validateQuantity(qty) {
  const n = Number(qty);
  if (!Number.isFinite(n) || !Number.isInteger(n) || n < 1) {
    return { ok: false, code: "quantity_invalid", message: "Quantity must be a positive integer" };
  }
  if (n > MAX_CART_QUANTITY) {
    return { ok: false, code: "quantity_too_high", message: `Quantity cannot exceed ${MAX_CART_QUANTITY}` };
  }
  return { ok: true, quantity: n };
}

function validatePrice(price) {
  const n = Number(price);
  if (!Number.isFinite(n) || n < 0) {
    return { ok: false, code: "price_invalid", message: "Price must be a non-negative number" };
  }
  return { ok: true, price: roundMoney(n) };
}

function validateDiscount(discount, subtotal) {
  const n = Number(discount);
  if (!Number.isFinite(n) || n < 0) {
    return { ok: false, code: "discount_invalid", message: "Discount cannot be negative" };
  }
  if (n > subtotal) {
    return { ok: false, code: "discount_exceeds_subtotal", message: "Discount exceeds subtotal" };
  }
  return { ok: true, discount: roundMoney(n) };
}

function rejectClientTotals(clientTotals = {}) {
  if (
    clientTotals.subtotal !== undefined ||
    clientTotals.total !== undefined ||
    clientTotals.tax !== undefined ||
    clientTotals.shipping !== undefined ||
    clientTotals.discount !== undefined ||
    clientTotals.paymentStatus !== undefined ||
    clientTotals.supplierCost !== undefined ||
    clientTotals.supplierId !== undefined ||
    clientTotals.margin !== undefined ||
    clientTotals.items !== undefined
  ) {
    return {
      ok: false,
      code: "client_totals_rejected",
      message: "Client-provided totals are ignored; server recalculates all amounts",
    };
  }
  return { ok: true };
}

function detectPriceTampering(clientPrice, serverPrice, tolerance = 0.01) {
  const client = Number(clientPrice);
  const server = Number(serverPrice);
  if (!Number.isFinite(client)) return { tampered: false };
  if (Math.abs(client - server) > tolerance) {
    return {
      tampered: true,
      code: "price_tampering",
      message: "Client price does not match authoritative server price",
      clientPrice: client,
      serverPrice: server,
    };
  }
  return { tampered: false };
}

function computeLineTotal(price, quantity) {
  return roundMoney(Number(price) * Number(quantity));
}

function computeOrderTotals({
  items = [],
  shipping = 0,
  taxRate,
  discount = 0,
  currency = "EUR",
  country,
  taxClass,
  taxChargeable,
  vatRateVerified,
  rateStatus,
} = {}) {
  const subtotal = roundMoney(items.reduce((sum, item) => sum + computeLineTotal(item.priceSnapshot, item.quantity), 0));
  const discountAmt = roundMoney(Math.min(Number(discount) || 0, subtotal));
  const taxBase = roundMoney(Math.max(0, subtotal - discountAmt));
  const shippingAmt = roundMoney(Math.max(0, Number(shipping) || 0));
  const rate = taxRate == null || taxRate === "" ? null : Number(taxRate);
  const verified =
    taxChargeable === true &&
    vatRateVerified === true &&
    rateStatus === "VERIFIED" &&
    Boolean(country) &&
    Boolean(taxClass) &&
    Number.isFinite(rate) &&
    rate >= 0;
  const estimate = Number.isFinite(rate)
    ? {
        label: "UNVERIFIED_SNAPSHOT",
        taxRate: rate,
        tax: roundMoney((taxBase * rate) / 100),
        total: roundMoney(taxBase + roundMoney((taxBase * rate) / 100) + shippingAmt),
        chargeable: false,
      }
    : null;
  if (!verified) {
    return {
      ok: false,
      code: "RATE_WAITING",
      subtotal,
      discount: discountAmt,
      shipping: shippingAmt,
      tax: null,
      taxRate: null,
      total: null,
      payable: null,
      gross: null,
      currency,
      chargeable: false,
      vatRateVerified: false,
      treatedMissingAsZero: false,
      estimate,
    };
  }
  const tax = roundMoney((taxBase * rate) / 100);
  const total = roundMoney(taxBase + tax + shippingAmt);
  return {
    ok: true,
    code: "VERIFIED",
    subtotal,
    discount: discountAmt,
    shipping: shippingAmt,
    tax,
    taxRate: rate,
    total,
    payable: total,
    gross: total,
    currency,
    chargeable: true,
    vatRateVerified: true,
    treatedMissingAsZero: false,
    estimate: null,
  };
}

function validateCartItemCount(count) {
  if (count > MAX_CART_ITEMS) {
    return { ok: false, code: "cart_too_large", message: `Cart cannot exceed ${MAX_CART_ITEMS} items` };
  }
  return { ok: true };
}

function readCountryCodeStatus(country) {
  if (typeof country !== "string") {
    if (country === undefined || country === null) {
      return { status: "MISSING", country: null };
    }
    return { status: "INVALID_TYPE", country: null };
  }
  const normalized = country.trim().toUpperCase();
  if (!normalized) {
    return { status: "MISSING", country: null };
  }
  return { status: "PROVIDED", country: normalized };
}

function validateAddress(address = {}, { requireFields = false } = {}) {
  const errors = [];
  if (requireFields) {
    for (const field of ["line1", "city", "postalCode", "country"]) {
      if (!address[field] || String(address[field]).trim().length < 2) {
        errors.push({ field, code: "address_field_required" });
      }
    }
  }
  if (address.country && String(address.country).length !== 2) {
    errors.push({ field: "country", code: "address_country_invalid" });
  }
  return errors.length ? { ok: false, errors } : { ok: true };
}

module.exports = {
  roundMoney,
  readMoneyCents,
  validateQuantity,
  validatePrice,
  validateDiscount,
  rejectClientTotals,
  detectPriceTampering,
  computeLineTotal,
  computeOrderTotals,
  validateCartItemCount,
  validateAddress,
  readCountryCodeStatus,
};
