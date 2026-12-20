import { getCurrencyDecimalDigits } from "./money";
import { getMarket } from "./registry";
import { marketFail, marketOk } from "./result";
import type { CurrencyProfile, MarketEngineResult } from "./types";

export function getCurrencyProfile(countryCode: string): MarketEngineResult<CurrencyProfile> {
  const market = getMarket(countryCode);
  if (!market) {
    return marketFail("UNKNOWN_MARKET", `No local country configuration for ${String(countryCode || "").toUpperCase()}`);
  }
  return marketOk({
    countryCode: market.countryCode,
    currency: market.currency,
    symbol: market.currencySymbol,
    decimalDigits: getCurrencyDecimalDigits(market.currency),
    locale: market.source.locale || market.locales[0] || "de-DE",
  });
}

export function listCurrencyProfiles(countryCodes: string[]): MarketEngineResult<CurrencyProfile[]> {
  const profiles: CurrencyProfile[] = [];
  for (const code of countryCodes) {
    const result = getCurrencyProfile(code);
    if (!result.ok || !result.data) {
      return marketFail(result.code ?? "UNKNOWN_MARKET", result.error ?? "UNKNOWN_MARKET");
    }
    profiles.push(result.data);
  }
  return marketOk(profiles);
}

/** Same-currency identity only. Live FX is not called in this wave. */
export function convertLocalCurrency(
  amount: number,
  fromCurrency: string,
  toCurrency: string
): MarketEngineResult<{ amount: number; currency: string; converted: boolean }> {
  const from = String(fromCurrency || "").toUpperCase();
  const to = String(toCurrency || "").toUpperCase();
  if (!from || !to) {
    return marketFail("CURRENCY_REQUIRED", "Both source and target currency are required");
  }
  if (from === to) {
    return marketOk({ amount, currency: to, converted: false });
  }
  return marketFail(
    "EXTERNAL ACCESS REQUIRED",
    "Live FX is not available; market engine does not invent exchange rates",
    { amount, currency: from, converted: false }
  );
}
