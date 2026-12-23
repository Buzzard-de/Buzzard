/**
 * Regional VAT stays fail-closed. Rates are not invented.
 * Canary Islands and Azores are outside the Your Europe standard table.
 */

const REGIONAL_POSTAL_RULES = [
  { country: "ES", region: "Canary Islands", prefixes: ["35", "38"] },
  { country: "PT", region: "Azores", prefixes: ["95", "96", "97", "98", "99"] },
] as const;

function digits(postalCode: string): string {
  return String(postalCode || "").replace(/\D/g, "");
}

export function getRegionalVatStatus(countryCode: string, postalCode = "") {
  const country = String(countryCode || "").trim().toUpperCase();
  const postal = digits(postalCode);
  const match = REGIONAL_POSTAL_RULES.find(
    (rule) => rule.country === country && rule.prefixes.some((prefix) => postal.startsWith(prefix))
  );

  if (!match) {
    return {
      country,
      postalCode: postal || "UNKNOWN",
      regional: false,
      region: null,
      rate: "UNKNOWN" as const,
      saleAllowed: false,
      chargeable: false,
      legalApproval: false,
      inventedRate: false,
    };
  }

  return {
    country,
    postalCode: postal,
    regional: true,
    region: match.region,
    rate: "UNKNOWN" as const,
    saleAllowed: false,
    chargeable: false,
    legalApproval: false,
    inventedRate: false,
    reason: "regional_vat_unapproved",
  };
}

export function listRegionalVatGates() {
  return REGIONAL_POSTAL_RULES.map((rule) => ({
    country: rule.country,
    region: rule.region,
    prefixes: [...rule.prefixes],
    rate: "UNKNOWN" as const,
    saleAllowed: false,
    chargeable: false,
    legalApproval: false,
  }));
}
