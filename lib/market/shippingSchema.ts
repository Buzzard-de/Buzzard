import shipping from "@/data/buzzard_europe_shipping.json";
import { getMarketCountry } from "./countries";

const EU27 = [
  "AT", "BE", "BG", "CY", "CZ", "DE", "DK", "EE", "ES", "FI", "FR", "GR", "HR",
  "HU", "IE", "IT", "LT", "LU", "LV", "MT", "NL", "PL", "PT", "RO", "SE", "SI", "SK",
] as const;

type ShippingTable = {
  currency?: string;
  freeShippingFrom?: number;
  rates?: Array<{ maxKg: number; price: number }>;
};

const shippingRules = shipping as Record<string, ShippingTable>;

function hasSourcedTariff(table: ShippingTable | undefined): boolean {
  if (!table || !Array.isArray(table.rates) || table.rates.length === 0) return false;
  return table.rates.every((rate) => typeof rate?.price === "number" && Number.isFinite(rate.price));
}

export function getCountryShippingSchema(countryCode: string) {
  const country = String(countryCode || "").trim().toUpperCase();
  const table = country && country !== "DEFAULT" ? shippingRules[country] : undefined;
  const sourcedTariff = hasSourcedTariff(table);
  const market = getMarketCountry(country);
  const marketCurrency = country === "BG" ? "EUR" : market?.currency || "UNKNOWN";
  const tableCurrency = table?.currency ? String(table.currency).toUpperCase() : null;
  return {
    country,
    schemaComplete: (EU27 as readonly string[]).includes(country),
    currency: tableCurrency || marketCurrency,
    marketCurrency,
    currencyAligned: (tableCurrency || marketCurrency) === marketCurrency,
    sourcedTariff,
    countryTablePresent: sourcedTariff,
    methods: sourcedTariff ? (["standard"] as const) : ("UNKNOWN" as const),
    expressMethod: "UNKNOWN" as const,
    price: sourcedTariff ? ("TABLE" as const) : ("UNKNOWN" as const),
    estimatedDelivery: "UNKNOWN" as const,
    liveCarrier: false,
    deliveryCalculationBlocked: true,
    deliveryPromise: false,
    defaultIsCountryTariff: false,
    invented: false,
  };
}

export function listEu27ShippingSchemas() {
  return EU27.map((code) => getCountryShippingSchema(code));
}
