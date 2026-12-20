import { EU_COUNTRY_CODES, getMarket, getMarketVat, isEuCountry } from "./registry";
import { normalizeCountryCode } from "./regions";
import type { VatContext, VatContextInput } from "./types";
import { resolveLocalVat } from "./vatCatalog";

function normalizeCode(code: string): string {
  return normalizeCountryCode(code);
}

function vatFlags(countryCode: string): Pick<VatContext, "vatVerified" | "chargeable" | "rateKnown"> {
  const resolved = resolveLocalVat(countryCode);
  return {
    vatVerified: false,
    chargeable: false,
    rateKnown: resolved.rateKnown,
  };
}

function unknownMarketContext(reason: string): VatContext {
  return {
    rate: 0,
    included: false,
    reverseCharge: false,
    reason,
    vatVerified: false,
    chargeable: false,
    rateKnown: false,
  };
}

function isValidVatIdFormat(vatId?: string): boolean {
  if (!vatId) return false;
  const trimmed = vatId.trim();
  return trimmed.length >= 4 && /^[A-Z]{2}[A-Z0-9]+$/i.test(trimmed);
}

/**
 * Resolve VAT context for a transaction.
 * Architecture placeholder — replace rule base with juridically maintained data later.
 * Not tax advice.
 */
export function getVatContext(input: VatContextInput): VatContext {
  const seller = normalizeCode(input.sellerCountry);
  const buyer = normalizeCode(input.buyerCountry);
  const customerType = input.customerType;
  const sellerMarket = getMarket(seller);
  const buyerMarket = getMarket(buyer);
  if (!sellerMarket || !buyerMarket) {
    return unknownMarketContext("UNKNOWN_MARKET");
  }

  const buyerVat = getMarketVat(buyer);
  const sellerVat = getMarketVat(seller);
  const sellerEu = isEuCountry(seller);
  const buyerEu = isEuCountry(buyer);
  const domestic = seller === buyer;
  const intraEu = sellerEu && buyerEu && !domestic;
  const exportSale = sellerEu && !buyerEu;
  const importToEu = !sellerEu && buyerEu;
  const buyerFlags = vatFlags(buyer);
  const sellerFlags = vatFlags(seller);

  if (customerType === "B2B") {
    if (intraEu && isValidVatIdFormat(input.vatId)) {
      return {
        rate: 0,
        included: false,
        reverseCharge: true,
        reason: "B2B_INTRA_EU_REVERSE_CHARGE",
        vatVerified: false,
        chargeable: false,
        rateKnown: true,
      };
    }
    if (exportSale) {
      return {
        rate: 0,
        included: false,
        reverseCharge: false,
        reason: "B2B_EXPORT_ZERO_RATED",
        vatVerified: false,
        chargeable: false,
        rateKnown: true,
      };
    }
    if (importToEu && isValidVatIdFormat(input.vatId)) {
      return {
        rate: buyerVat.standardRate,
        included: false,
        reverseCharge: true,
        reason: "B2B_IMPORT_REVERSE_CHARGE",
        ...buyerFlags,
      };
    }
    if (domestic) {
      return {
        rate: sellerVat.standardRate,
        included: false,
        reverseCharge: false,
        reason: "B2B_DOMESTIC_NET",
        ...sellerFlags,
      };
    }
    return {
      rate: buyerVat.standardRate,
      included: buyerVat.pricesIncludeVat,
      reverseCharge: false,
      reason: "B2B_CROSS_BORDER_DEFAULT",
      ...buyerFlags,
    };
  }

  // B2C
  if (domestic) {
    return {
      rate: sellerVat.standardRate,
      included: sellerVat.pricesIncludeVat,
      reverseCharge: false,
      reason: "B2C_DOMESTIC",
      ...sellerFlags,
    };
  }
  if (intraEu) {
    return {
      rate: buyerVat.standardRate,
      included: buyerVat.pricesIncludeVat,
      reverseCharge: false,
      reason: "B2C_INTRA_EU_DESTINATION",
      ...buyerFlags,
    };
  }
  if (exportSale || importToEu || !sellerEu || !buyerEu) {
    return {
      rate: buyerVat.standardRate,
      included: buyerVat.pricesIncludeVat,
      reverseCharge: false,
      reason: exportSale ? "B2C_EXPORT" : "B2C_CROSS_BORDER",
      ...buyerFlags,
    };
  }

  return {
    rate: buyerVat.standardRate,
    included: buyerVat.pricesIncludeVat,
    reverseCharge: false,
    reason: "B2C_DEFAULT",
    ...buyerFlags,
  };
}

export function getEuCountryCodes(): string[] {
  return [...EU_COUNTRY_CODES];
}
