import { getMarketCountry } from "@/lib/market/countries";

const EU27 = [
  "AT", "BE", "BG", "CY", "CZ", "DE", "DK", "EE", "ES", "FI", "FR", "GR", "HR",
  "HU", "IE", "IT", "LT", "LU", "LV", "MT", "NL", "PL", "PT", "RO", "SE", "SI", "SK",
] as const;

export function getCountryPaymentConfig(countryCode: string) {
  const country = String(countryCode || "").trim().toUpperCase();
  const market = getMarketCountry(country);
  const currency = country === "BG" ? "EUR" : market?.currency || "UNKNOWN";
  return {
    country,
    currency,
    methods: "UNKNOWN" as const,
    fees: "UNKNOWN" as const,
    providerCountryList: "UNKNOWN" as const,
    liveVerified: false,
    collectionEnabled: false,
    mockPaymentIsLive: false,
    p0Dependency: "P0-07",
    closed: false,
  };
}

export function listEu27PaymentConfigs() {
  return EU27.map((code) => getCountryPaymentConfig(code));
}

export function listLivePaymentMethodsForCountry(_countryCode: string) {
  return [] as const;
}
