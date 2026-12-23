export const EU_CONSUMER_BASELINE = Object.freeze({
  withdrawalDays: 14,
  minimumWarrantyYears: 2,
  source: "previously documented EU baseline; not a national confirmation",
});

export interface CountryConsumerLawStatus {
  country: string;
  euWithdrawalDays: number;
  euMinimumWarrantyYears: number;
  euBaselineDocumented: boolean;
  nationalWithdrawalExtra: "UNKNOWN";
  nationalWarrantyExtra: "UNKNOWN";
  nationalConfirmation: "UNKNOWN";
  legalApproval: false;
  displayNationalAsVerified: false;
  closed: false;
}

const EU27 = [
  "AT", "BE", "BG", "CY", "CZ", "DE", "DK", "EE", "ES", "FI", "FR", "GR", "HR",
  "HU", "IE", "IT", "LT", "LU", "LV", "MT", "NL", "PL", "PT", "RO", "SE", "SI", "SK",
] as const;

export function getCountryConsumerLawStatus(countryCode: string): CountryConsumerLawStatus {
  return {
    country: String(countryCode || "").trim().toUpperCase() || "UNKNOWN",
    euWithdrawalDays: EU_CONSUMER_BASELINE.withdrawalDays,
    euMinimumWarrantyYears: EU_CONSUMER_BASELINE.minimumWarrantyYears,
    euBaselineDocumented: true,
    nationalWithdrawalExtra: "UNKNOWN",
    nationalWarrantyExtra: "UNKNOWN",
    nationalConfirmation: "UNKNOWN",
    legalApproval: false,
    displayNationalAsVerified: false,
    closed: false,
  };
}

export function listEu27ConsumerLawStatus(): CountryConsumerLawStatus[] {
  return EU27.map((code) => getCountryConsumerLawStatus(code));
}
