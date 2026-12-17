/**
 * Emergency reserve is 25% of net profit, not turnover and not a tax rate.
 * Tax reserve is a separate bucket. Germany is not in the 26-country pool.
 * This module does not move money.
 */
const EMERGENCY_RATE_ON_NET_PROFIT = 0.25;

function cents(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return 0;
  return Math.round((number + Number.EPSILON) * 100);
}

function fromCents(value) {
  return value / 100;
}

function split({ netProfit = 0, taxEstimate = 0, country = "FR" } = {}) {
  const net = Math.max(0, Number(netProfit) || 0);
  const tax = Math.max(0, Number(taxEstimate) || 0);
  const de = String(country).toUpperCase() === "DE";
  return {
    country: String(country).toUpperCase(),
    germanySeparate: de,
    emergencyReserve: de ? 0 : Number((net * EMERGENCY_RATE_ON_NET_PROFIT).toFixed(2)),
    taxReserve: tax,
    mixed: false,
    paymentAuthority: false,
    elsterLive: false,
  };
}

function quoteReserve({
  gross = 0,
  discounts = 0,
  costs = 0,
  taxEstimate = 0,
  country = "FR",
  currency = "EUR",
  idempotencyKey,
  ledger,
} = {}) {
  if (currency !== "EUR") {
    return {
      ok: false,
      code: "currency_not_converted",
      paymentAuthority: false,
      transferred: false,
    };
  }
  if (ledger && idempotencyKey && ledger.has(idempotencyKey)) {
    return { ...ledger.get(idempotencyKey), duplicate: true, transferred: false };
  }
  const grossCents = cents(gross);
  const discountCents = cents(discounts);
  const costCents = cents(costs);
  const netCents = grossCents - discountCents - costCents;
  const quoted = split({
    netProfit: fromCents(netCents),
    taxEstimate,
    country,
  });
  const record = {
    ok: true,
    ...quoted,
    currency: "EUR",
    gross: fromCents(grossCents),
    discounts: fromCents(discountCents),
    costs: fromCents(costCents),
    netProfit: fromCents(Math.max(0, netCents)),
    negativeNetClamped: netCents < 0,
    duplicate: false,
    transferred: false,
    paymentAuthority: false,
    audit: {
      event: "reserve.quoted",
      idempotencyKey: idempotencyKey || null,
      rate: EMERGENCY_RATE_ON_NET_PROFIT,
    },
  };
  if (ledger && idempotencyKey) ledger.set(idempotencyKey, record);
  return record;
}

module.exports = { EMERGENCY_RATE_ON_NET_PROFIT, split, quoteReserve };
