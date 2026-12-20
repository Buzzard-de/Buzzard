import marketOverlay from "@/data/global/market_country_overlay.json";
import standardVat from "@/data/standard-vat.json";
import { normalizeCountryCode, toStandardVatKey } from "./regions";
import type { LocalVatResolution } from "./types";

type OverlayEntry = {
  taxRate: number;
  taxModel: string;
  rtl: boolean;
  deliveryDays?: string;
};

const overlayByCode = marketOverlay as Record<string, OverlayEntry>;
const standardVatByCode = standardVat as Record<string, number>;

function finiteRate(value: unknown): number | null {
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function ratesAgree(a: number, b: number): boolean {
  return Math.abs(a - b) < 1e-9;
}

/**
 * Resolve a local VAT snapshot. Never invents a rate.
 * Local overlay and standard-vat.json values stay unverified and non-chargeable.
 */
export function resolveLocalVat(countryCode: string): LocalVatResolution {
  const code = normalizeCountryCode(countryCode);
  const overlay = overlayByCode[code];
  const overlayRate = overlay ? finiteRate(overlay.taxRate) : null;
  const standardPercent = finiteRate(standardVatByCode[toStandardVatKey(code)]);
  const standardVatRate = standardPercent == null ? null : standardPercent / 100;
  const sourceConflict =
    overlayRate != null && standardVatRate != null && !ratesAgree(overlayRate, standardVatRate);

  let vatRate: number | null = overlayRate;
  let source = "NONE";
  if (overlayRate != null && standardVatRate != null && !sourceConflict) {
    vatRate = overlayRate;
    source = "LOCAL_OVERLAY_AND_STANDARD_VAT";
  } else if (overlayRate != null && standardVatRate != null && sourceConflict) {
    vatRate = null;
    source = "LOCAL_SOURCE_CONFLICT";
  } else if (overlayRate != null) {
    vatRate = overlayRate;
    source = "LOCAL_MARKET_OVERLAY";
  } else if (standardVatRate != null) {
    vatRate = standardVatRate;
    source = "LOCAL_STANDARD_VAT";
  }

  return {
    countryCode: code,
    vatRate,
    overlayRate,
    standardVatRate,
    vatVerified: false,
    chargeable: false,
    rateKnown: vatRate != null,
    sourceConflict,
    source,
    taxModel: overlay?.taxModel ?? "VAT",
  };
}

export function getOverlayDeliveryWindow(countryCode: string): string | null {
  const overlay = overlayByCode[normalizeCountryCode(countryCode)];
  return overlay?.deliveryDays ?? null;
}

export function listOverlayCountryCodes(): string[] {
  return Object.keys(overlayByCode);
}
