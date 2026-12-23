const MIN_NET_PROFIT_EUR = 0.5;

function roundMoney(value) {
  return Math.round(Number(value) * 100) / 100;
}

function readKnownAmount(value) {
  if (value == null || value === "") return null;
  if (typeof value === "object") {
    if (value.estimated === true || value.source === "estimate" || value.real === false) return null;
    return readKnownAmount(value.amount);
  }
  const amount = Number(value);
  if (!Number.isFinite(amount)) return null;
  return amount;
}

function calculateSalePrice({
  supplierPrice,
  markupPercent = 38,
  minimumMarginPercent = 12,
  currency = "EUR",
} = {}) {
  const purchase = readKnownAmount(supplierPrice);
  if (purchase == null || purchase <= 0) {
    return {
      amount: null,
      currency,
      blocked: true,
      code: "purchase_price_unknown",
      netProfit: null,
      calculated: false,
    };
  }

  let sale = purchase * (1 + markupPercent / 100);
  const minSale = purchase * (1 + minimumMarginPercent / 100);
  if (sale < minSale) sale = minSale;
  sale = roundMoney(sale);

  const markupProfit = roundMoney(sale - purchase);
  if (markupProfit < MIN_NET_PROFIT_EUR) {
    return {
      amount: null,
      currency,
      blocked: true,
      code: "net_profit_below_minimum",
      netProfit: markupProfit,
      calculated: false,
      purchasePrice: purchase,
    };
  }

  return {
    amount: sale,
    currency,
    blocked: false,
    code: null,
    netProfit: null,
    calculated: true,
    purchasePrice: purchase,
    markupProfit,
  };
}

function evaluateNetProfit({
  salePrice,
  purchasePrice,
  shippingCost,
  paymentFee,
  marketplaceFee,
  returnReserve,
  taxCost,
  operationalCost,
  currency = "EUR",
} = {}) {
  const sale = readKnownAmount(salePrice);
  const purchase = readKnownAmount(purchasePrice);
  const costs = {
    shippingCost: readKnownAmount(shippingCost),
    paymentFee: readKnownAmount(paymentFee),
    marketplaceFee: readKnownAmount(marketplaceFee),
    returnReserve: readKnownAmount(returnReserve),
    taxCost: readKnownAmount(taxCost),
    operationalCost: readKnownAmount(operationalCost),
  };
  const missing = Object.entries(costs)
    .filter(([, value]) => value == null)
    .map(([key]) => key);

  if (sale == null || sale <= 0 || purchase == null || purchase <= 0) {
    return {
      ok: false,
      blocked: true,
      code: "cost_unknown",
      netProfit: null,
      currency,
      missing: [
        ...(sale == null || sale <= 0 ? ["salePrice"] : []),
        ...(purchase == null || purchase <= 0 ? ["purchasePrice"] : []),
        ...missing,
      ],
    };
  }

  if (missing.length) {
    return {
      ok: false,
      blocked: true,
      code: "cost_unknown",
      netProfit: null,
      currency,
      missing,
    };
  }

  const totalCost = roundMoney(
    purchase +
      costs.shippingCost +
      costs.paymentFee +
      costs.marketplaceFee +
      costs.returnReserve +
      costs.taxCost +
      costs.operationalCost
  );
  const netProfit = roundMoney(sale - totalCost);
  if (netProfit < MIN_NET_PROFIT_EUR) {
    return {
      ok: false,
      blocked: true,
      code: "net_profit_below_minimum",
      netProfit,
      totalCost,
      currency,
      missing: [],
    };
  }

  return {
    ok: true,
    blocked: false,
    code: null,
    netProfit,
    totalCost,
    currency,
    missing: [],
  };
}

function applySafetyStock(stock, safetyStock = 0) {
  if (stock == null || stock === "") {
    return { stock: null, stock_status: "UNKNOWN", stockKnown: false };
  }
  const available = Math.max(0, Number(stock) - Number(safetyStock));
  let stockStatus = "in_stock";
  if (available <= 0) stockStatus = "out_of_stock";
  else if (available < 10) stockStatus = "low_stock";
  return { stock: available, stock_status: stockStatus, stockKnown: true };
}

function validatePrice(price, options = {}) {
  const amount = Number(price?.amount ?? price);
  if (Number.isNaN(amount) || amount < 0) return { ok: false, error: "invalid_price" };
  const minAmount = Number(options.minAmount ?? 0);
  if (amount < minAmount) return { ok: false, error: "price_below_minimum" };
  if (amount > 999999) return { ok: false, error: "price_too_high" };
  return {
    ok: true,
    value: { amount: Math.round(amount * 100) / 100, currency: price?.currency || "EUR" },
  };
}

function marginPercent(salePrice, purchasePrice) {
  const sale = Number(salePrice) || 0;
  const purchase = Number(purchasePrice) || 0;
  if (sale <= 0 || purchase <= 0) return 0;
  return Math.round(((sale - purchase) / sale) * 10000) / 100;
}

function meetsMinimumMargin({ salePrice, purchasePrice, minimumMarginPercent = 12 }) {
  return marginPercent(salePrice, purchasePrice) >= minimumMarginPercent;
}

module.exports = {
  MIN_NET_PROFIT_EUR,
  calculateSalePrice,
  evaluateNetProfit,
  applySafetyStock,
  validatePrice,
  marginPercent,
  meetsMinimumMargin,
};
