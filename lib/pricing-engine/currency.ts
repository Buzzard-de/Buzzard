import {
  getCurrencyDecimalDigits,
  multiplyMoney,
  roundMoney,
  toMinorUnits,
  fromMinorUnits,
} from "@/lib/market-engine/money";
import { getExchangeRate } from "./registry";

/**
 * Deterministic test exchange rates — no live FX APIs.
 * Converts amount from source currency to target currency using integer minor units.
 */
export function convertCurrency(
  amount: number,
  fromCurrency: string,
  toCurrency: string
): number | null {
  const from = String(fromCurrency).toUpperCase();
  const to = String(toCurrency).toUpperCase();
  if (from === to) return roundMoney(amount, getCurrencyDecimalDigits(to));

  const rate = getExchangeRate(from, to);
  if (rate == null) return null;

  const decimalDigits = getCurrencyDecimalDigits(to);
  const minor = toMinorUnits(amount, getCurrencyDecimalDigits(from));
  const convertedMinor = Math.round(minor * rate);
  return fromMinorUnits(convertedMinor, decimalDigits);
}

export function addInCurrency(
  a: number,
  aCurrency: string,
  b: number,
  bCurrency: string,
  targetCurrency: string
): number | null {
  const aConverted = convertCurrency(a, aCurrency, targetCurrency);
  const bConverted = convertCurrency(b, bCurrency, targetCurrency);
  if (aConverted == null || bConverted == null) return null;
  return roundMoney(aConverted + bConverted, getCurrencyDecimalDigits(targetCurrency));
}

export const LIVE_FX_ENABLED = false as const;

export interface LocalCurrencyConversion {
  ok: boolean;
  amount: number | null;
  fromCurrency: string;
  toCurrency: string;
  liveFx: false;
  source: "LOCAL_FIXTURE_RATES" | "IDENTITY" | "REFUSED";
  code?: string;
  error?: string;
}

/**
 * Convert using local fixture rates only. Live FX is refused.
 * Missing local rates block conversion instead of inventing a market rate.
 */
export function convertCurrencyRefusingLiveFx(
  amount: number,
  fromCurrency: string,
  toCurrency: string,
  options?: { liveFx?: boolean }
): LocalCurrencyConversion {
  const from = String(fromCurrency || "").toUpperCase();
  const to = String(toCurrency || "").toUpperCase();

  if (options?.liveFx === true || LIVE_FX_ENABLED) {
    return {
      ok: false,
      amount: null,
      fromCurrency: from,
      toCurrency: to,
      liveFx: false,
      source: "REFUSED",
      code: "EXTERNAL ACCESS REQUIRED",
      error: "Live FX is refused; pricing engine uses local fixture rates only",
    };
  }

  if (!from || !to) {
    return {
      ok: false,
      amount: null,
      fromCurrency: from,
      toCurrency: to,
      liveFx: false,
      source: "REFUSED",
      code: "MISSING_CURRENCY",
      error: "MISSING_CURRENCY",
    };
  }

  const converted = convertCurrency(amount, from, to);
  if (converted == null) {
    return {
      ok: false,
      amount: null,
      fromCurrency: from,
      toCurrency: to,
      liveFx: false,
      source: "REFUSED",
      code: "MISSING_CURRENCY",
      error: "No local fixture rate; live FX is not called",
    };
  }

  return {
    ok: true,
    amount: converted,
    fromCurrency: from,
    toCurrency: to,
    liveFx: false,
    source: from === to ? "IDENTITY" : "LOCAL_FIXTURE_RATES",
  };
}

export function refuseLiveFx(fromCurrency = "", toCurrency = ""): LocalCurrencyConversion {
  return convertCurrencyRefusingLiveFx(0, fromCurrency, toCurrency, { liveFx: true });
}

export { multiplyMoney, roundMoney, getCurrencyDecimalDigits };
