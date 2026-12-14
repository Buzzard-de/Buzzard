import type { MarketCountry } from "./types";
import { marketCountries } from "./source";

/** Pseudo-entry for Arabic language; not a shipping destination. */
export const LANGUAGE_ONLY_COUNTRY_CODES = new Set(["AR"]);

export function getDeliverableMarketCountries(): MarketCountry[] {
  return marketCountries.filter((c) => !LANGUAGE_ONLY_COUNTRY_CODES.has(c.code));
}

export function getMarketCountry(code: string): MarketCountry | undefined {
  return marketCountries.find((c) => c.code === code.toUpperCase());
}

export function getDeliverableMarketCountry(code: string): MarketCountry | undefined {
  const country = getMarketCountry(code);
  if (!country || LANGUAGE_ONLY_COUNTRY_CODES.has(country.code)) return undefined;
  return country;
}

export function defaultMarketCountryCode(): string {
  return "DE";
}

export function detectMarketCountryCode(): string {
  if (typeof navigator === "undefined") return defaultMarketCountryCode();

  const lang = (navigator.language || "de-DE").toLowerCase();
  const region = lang.split("-")[1]?.toUpperCase();
  if (region) {
    const match = getDeliverableMarketCountry(region);
    if (match) return match.code;
  }

  const language = lang.split("-")[0];
  const byLanguage = getDeliverableMarketCountries().find((c) => c.language === language);
  return byLanguage?.code ?? defaultMarketCountryCode();
}

function normalizeDeliverableCountryCode(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toUpperCase();
  if (!normalized) return null;
  return getDeliverableMarketCountry(normalized)?.code ?? null;
}

export function readMarketRouteClass(originCountry: unknown, destinationCountry: unknown) {
  const origin = normalizeDeliverableCountryCode(originCountry);
  const destination = normalizeDeliverableCountryCode(destinationCountry);
  if (!origin || !destination) {
    return {
      routeClass: "UNKNOWN" as const,
      originCountry: origin,
      destinationCountry: destination,
    };
  }
  return {
    routeClass: (origin === destination ? "DOMESTIC" : "CROSS_BORDER") as "DOMESTIC" | "CROSS_BORDER",
    originCountry: origin,
    destinationCountry: destination,
  };
}

export function readCountryEquality(marketCountry: unknown, shippingCountry: unknown) {
  const market = normalizeDeliverableCountryCode(marketCountry);
  const shipping = normalizeDeliverableCountryCode(shippingCountry);
  if (!market || !shipping) {
    return {
      equality: "NOT_COUNTRY" as const,
      marketCountry: market,
      shippingCountry: shipping,
    };
  }
  return {
    equality: (market === shipping ? "SAME" : "DIFFERENT") as "SAME" | "DIFFERENT",
    marketCountry: market,
    shippingCountry: shipping,
  };
}
