import standardVat from "@/data/standard-vat.json";
import { getDeliverableMarketCountry } from "./countries";
import { getRegionalVatStatus } from "./regionalVat";

const STANDARD_VAT = standardVat as Record<string, number>;

function canonicalVatCountry(countryCode: string): string {
  const code = String(countryCode || "").trim().toUpperCase();
  return code === "GR" ? "EL" : code;
}

/** Destination VAT snapshot from data/standard-vat.json. Not a chargeable rate. */
export function getMarketTaxRate(countryCode: string): number | null {
  const country = getDeliverableMarketCountry(countryCode);
  if (!country) return null;
  const percent = STANDARD_VAT[canonicalVatCountry(country.code)];
  if (typeof percent === "number") return percent / 100;
  return typeof country.taxRate === "number" ? country.taxRate : null;
}

export function getMarketTaxQuote(countryCode: string, postalCode = "") {
  const regional = getRegionalVatStatus(countryCode, postalCode);
  if (regional.regional) {
    return {
      countryCode: String(countryCode || "").toUpperCase(),
      rate: null,
      chargeable: false,
      vatRateVerified: false,
      legalApproval: false,
      appliedAsChargeableRate: false,
      source: "regional-vat-fail-closed",
      blocked: true,
      code: "regional_vat_unapproved",
      region: regional.region,
    };
  }
  const rate = getMarketTaxRate(countryCode);
  return {
    countryCode: String(countryCode || "").toUpperCase(),
    rate,
    chargeable: false,
    vatRateVerified: false,
    legalApproval: false,
    appliedAsChargeableRate: false,
    source: "data/standard-vat.json",
    blocked: rate == null,
    code: rate == null ? "tax_rate_unknown" : "UNVERIFIED_SNAPSHOT",
  };
}

/** Display estimate for destination VAT layer (v0.2 commerce model). Not a chargeable amount. */
export function estimateDestinationTax(subtotal: number, countryCode: string): number | null {
  if (subtotal <= 0) return 0;
  const rate = getMarketTaxRate(countryCode);
  if (rate == null) return null;
  return Math.round(subtotal * rate * 100) / 100;
}

export function formatTaxRatePercent(countryCode: string): string {
  const rate = getMarketTaxRate(countryCode);
  if (rate == null) return "UNKNOWN";
  return `${Math.round(rate * 1000) / 10}%`;
}
