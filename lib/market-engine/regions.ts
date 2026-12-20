/** EU-27 ISO codes used by Buzzard. Greece is GR in market data and EL in standard-vat.json. */
export const EU27_COUNTRY_CODES = [
  "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR",
  "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE",
] as const;

export const GCC_COUNTRY_CODES = ["SA", "AE", "QA", "KW", "BH", "OM"] as const;

export const EGYPT_COUNTRY_CODE = "EG" as const;

export const EU_COUNTRY_CODES = new Set<string>(EU27_COUNTRY_CODES);
export const GCC_COUNTRY_CODE_SET = new Set<string>(GCC_COUNTRY_CODES);

export function normalizeCountryCode(countryCode: string): string {
  return String(countryCode || "").trim().toUpperCase();
}

/** Map Buzzard GR to the EL key used by data/standard-vat.json. */
export function toStandardVatKey(countryCode: string): string {
  const code = normalizeCountryCode(countryCode);
  return code === "GR" ? "EL" : code;
}

export function isEuCountry(countryCode: string): boolean {
  return EU_COUNTRY_CODES.has(normalizeCountryCode(countryCode));
}

export function isGccCountry(countryCode: string): boolean {
  return GCC_COUNTRY_CODE_SET.has(normalizeCountryCode(countryCode));
}

export function isEgyptCountry(countryCode: string): boolean {
  return normalizeCountryCode(countryCode) === EGYPT_COUNTRY_CODE;
}

export function getMarketBloc(countryCode: string): "EU27" | "GCC" | "EGYPT" | "TR" | "OTHER" {
  const code = normalizeCountryCode(countryCode);
  if (isEuCountry(code)) return "EU27";
  if (isGccCountry(code)) return "GCC";
  if (isEgyptCountry(code)) return "EGYPT";
  if (code === "TR") return "TR";
  return "OTHER";
}
