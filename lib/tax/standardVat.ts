import rates from "../../data/standard-vat.json";

export const STANDARD_VAT: Record<string, number> = rates;

export function standardVatPercent(country: string): number | null {
  const code = String(country || "").toUpperCase();
  const mapped = code === "GR" ? "EL" : code;
  const rate = STANDARD_VAT[mapped];
  return typeof rate === "number" ? rate : null;
}

export function requiredStandardVat(country: string): number {
  const rate = standardVatPercent(country);
  if (rate == null) throw new Error(`standard VAT missing for ${country}`);
  return rate;
}
