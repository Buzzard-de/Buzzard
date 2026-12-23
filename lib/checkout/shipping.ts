import {
  freeShippingRemaining as marketFreeShippingRemaining,
  getFreeShippingThreshold,
  quoteMarketShipping,
} from "@/lib/market/shipping";
import { calculateLinesWeightKg } from "@/lib/market/weight";
import { defaultMarketCountryCode } from "@/lib/market/countries";
import type { CheckoutCartLineInput } from "./types";
import type { ShippingMethodOption } from "./types";

export const FREE_SHIPPING_THRESHOLD = 79;
export const STANDARD_SHIPPING_COST = 5.99;

export const SHIPPING_METHODS: ShippingMethodOption[] = [
  {
    id: "standard",
    labelKey: "checkout.shippingStandard",
    descriptionKey: "checkout.shippingStandardDesc",
    baseCost: null,
    etaDays: "UNKNOWN",
  },
  {
    id: "express",
    labelKey: "checkout.shippingExpress",
    descriptionKey: "checkout.shippingExpressDesc",
    baseCost: null,
    etaDays: "UNKNOWN",
  },
];

export function getShippingMethod(id: string): ShippingMethodOption | undefined {
  return SHIPPING_METHODS.find((m) => m.id === id);
}

export function quoteShippingCost(
  subtotal: number,
  methodId: string,
  countryCode = defaultMarketCountryCode(),
  weightKg = 2
) {
  const method = String(methodId || "standard").toLowerCase();
  if (method === "express") {
    return {
      amount: null,
      blocked: true,
      reason: "express_tariff_unknown",
      deliveryPromise: false,
      liveCarrier: false,
      currency: quoteMarketShipping(countryCode, weightKg, subtotal).currency,
    };
  }

  const quote = quoteMarketShipping(countryCode, weightKg, subtotal);
  if (quote.blocked || quote.amount == null) {
    return {
      amount: null,
      blocked: true,
      reason: quote.reason || "country_shipping_table_missing",
      deliveryPromise: false,
      liveCarrier: false,
      currency: quote.currency,
    };
  }
  if (subtotal <= 0) {
    return {
      amount: 0,
      blocked: false,
      reason: null,
      deliveryPromise: false,
      liveCarrier: false,
      currency: quote.currency,
    };
  }

  if (method === "standard") {
    return {
      amount: quote.amount,
      blocked: false,
      reason: null,
      deliveryPromise: false,
      liveCarrier: false,
      currency: quote.currency,
    };
  }

  return {
    amount: null,
    blocked: true,
    reason: "shipping_method_unknown",
    deliveryPromise: false,
    liveCarrier: false,
    currency: quote.currency,
  };
}

export function calculateShippingCost(
  subtotal: number,
  methodId: string,
  countryCode = defaultMarketCountryCode(),
  weightKg = 2
): number {
  const quote = quoteShippingCost(subtotal, methodId, countryCode, weightKg);
  if (quote.blocked || quote.amount == null) return Number.NaN;
  return quote.amount;
}

export function quoteShippingCostForLines(
  subtotal: number,
  methodId: string,
  countryCode = defaultMarketCountryCode(),
  lines: CheckoutCartLineInput[] = []
) {
  const weightKg = lines.length ? calculateLinesWeightKg(lines) : 2;
  return quoteShippingCost(subtotal, methodId, countryCode, weightKg);
}

export function calculateShippingCostForLines(
  subtotal: number,
  methodId: string,
  countryCode = defaultMarketCountryCode(),
  lines: CheckoutCartLineInput[] = []
): number {
  const weightKg = lines.length ? calculateLinesWeightKg(lines) : 2;
  return calculateShippingCost(subtotal, methodId, countryCode, weightKg);
}

export function freeShippingRemaining(
  subtotal: number,
  countryCode = defaultMarketCountryCode()
): number {
  return marketFreeShippingRemaining(subtotal, countryCode);
}

export { getFreeShippingThreshold };
