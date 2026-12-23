import { marketShippingRules } from "./source";
import { defaultMarketCountryCode, getMarketCountry } from "./countries";

export function getMarketShippingRules(countryCode: string) {
  const country = String(countryCode || "").toUpperCase();
  if (!country || country === "DEFAULT") return null;
  const rules = marketShippingRules[country] ?? null;
  if (!rules || !Array.isArray(rules.rates) || rules.rates.length === 0) return null;
  if (!rules.rates.every((rate) => typeof rate?.price === "number")) return null;
  return rules;
}

export function getShippingCoverage(countryCode: string) {
  const country = String(countryCode || "").toUpperCase();
  const countryTablePresent = Boolean(getMarketShippingRules(country));
  return {
    country,
    countryTablePresent,
    usedDefaultFallback: !countryTablePresent,
    defaultIsCountryTariff: false,
    liveCarrier: false,
    deliveryPromise: false,
    deliveryCalculationBlocked: true,
    trackingNumber: null,
    realCarrierPrice: "UNKNOWN" as const,
  };
}

function tableCurrency(countryCode: string): string {
  const rules = getMarketShippingRules(countryCode);
  if (rules?.currency) return rules.currency;
  const market = getMarketCountry(countryCode);
  if (String(countryCode || "").toUpperCase() === "BG") return "EUR";
  return market?.currency || "UNKNOWN";
}

export function getFreeShippingThreshold(countryCode = defaultMarketCountryCode()): number | null {
  const rules = getMarketShippingRules(countryCode);
  if (!rules) return null;
  return typeof rules.freeShippingFrom === "number" ? rules.freeShippingFrom : null;
}

export function quoteMarketShipping(
  countryCode: string,
  weightKg: number,
  subtotal: number
) {
  const coverage = getShippingCoverage(countryCode);
  const currency = tableCurrency(countryCode);
  if (!coverage.countryTablePresent) {
    return {
      ...coverage,
      amount: null,
      currency,
      blocked: true,
      reason: "country_shipping_table_missing",
    };
  }

  const rules = getMarketShippingRules(countryCode);
  if (!rules) {
    return {
      ...coverage,
      amount: null,
      currency,
      blocked: true,
      reason: "country_shipping_table_missing",
    };
  }
  if (subtotal <= 0) {
    return { ...coverage, amount: 0, currency, blocked: false, reason: null };
  }
  if (rules.freeShippingFrom && subtotal >= rules.freeShippingFrom) {
    return { ...coverage, amount: 0, currency, blocked: false, reason: null };
  }
  const tier = rules.rates.find((rate) => weightKg <= rate.maxKg) ?? rules.rates.at(-1);
  return {
    ...coverage,
    amount: tier?.price ?? null,
    currency,
    blocked: tier?.price == null,
    reason: tier?.price == null ? "country_shipping_rate_missing" : null,
  };
}

export function calculateMarketShipping(
  countryCode: string,
  weightKg: number,
  subtotal: number
): number {
  const quote = quoteMarketShipping(countryCode, weightKg, subtotal);
  if (quote.blocked || quote.amount == null) return Number.NaN;
  return quote.amount;
}

export function freeShippingRemaining(subtotal: number, countryCode = defaultMarketCountryCode()): number {
  const threshold = getFreeShippingThreshold(countryCode);
  if (threshold == null) return 0;
  if (subtotal >= threshold) return 0;
  return Math.max(0, threshold - subtotal);
}
