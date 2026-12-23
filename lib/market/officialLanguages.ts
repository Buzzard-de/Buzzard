import { SUPPORTED_LOCALES, type BuzzardLocale } from "@/lib/i18n/types";
import { getMarketCountry } from "./countries";
import type { MarketCountry } from "./types";

type MarketCountryWithLanguages = MarketCountry & { languages?: string[] };

export function getMarketOfficialLanguages(countryCode: string): string[] {
  const country = getMarketCountry(countryCode) as MarketCountryWithLanguages | undefined;
  if (!country) return [];
  const listed = Array.isArray(country.languages) && country.languages.length > 0
    ? country.languages
    : [String(country.language || "")];
  return listed.filter(Boolean);
}

export function isOfficialLanguageSelectable(countryCode: string, locale: string): boolean {
  return (
    getMarketOfficialLanguages(countryCode).includes(locale) &&
    SUPPORTED_LOCALES.includes(locale as BuzzardLocale)
  );
}

export function listMultilingualMarketStatus() {
  return ["BE", "LU", "FI", "CY"].map((code) => {
    const languages = getMarketOfficialLanguages(code);
    return {
      country: code,
      languages,
      selectable: languages.filter((locale) => SUPPORTED_LOCALES.includes(locale as BuzzardLocale)),
      missingLocales: languages.filter((locale) => !SUPPORTED_LOCALES.includes(locale as BuzzardLocale)),
    };
  });
}
