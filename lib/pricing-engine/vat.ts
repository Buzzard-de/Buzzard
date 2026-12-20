import marketOverlay from "@/data/global/market_country_overlay.json";
import { getVatContext } from "@/lib/market-engine/vat";
import { getMarket } from "@/lib/market-engine/registry";
import { grossFromNet, netFromGross, roundMoney } from "@/lib/market-engine/money";
import type { VatContext } from "@/lib/market-engine/types";
import { getDefaultSellerCountry } from "./registry";

type OverlayEntry = {
  taxRate?: number;
  vatVerified?: boolean;
  verified?: boolean;
};

const overlayByCode = marketOverlay as Record<string, OverlayEntry>;

export interface LocalVatResolution {
  countryCode: string;
  vatRate: number | null;
  vatVerified: boolean;
  chargeable: false;
  liveTaxService: false;
  source: "VERIFIED_LOCAL" | "UNVERIFIED_LOCAL_SNAPSHOT" | "UNKNOWN";
  reason: string;
}

export interface VatBreakdown {
  taxContext: VatContext;
  customerNetPrice: number;
  customerVat: number;
  customerGrossPrice: number;
  vatVerified: boolean;
  chargeable: false;
  liveTaxService: false;
  vatSource: LocalVatResolution["source"];
}

function normalizeCode(code: string): string {
  return String(code || "").trim().toUpperCase();
}

/**
 * Resolve a VAT rate from existing local data only.
 * Overlay snapshots are estimates. A rate is verified only when local data
 * already marks it verified. This module never calls a live tax authority.
 */
export function resolveLocalVatRate(countryCode: string): LocalVatResolution {
  const code = normalizeCode(countryCode);
  const market = getMarket(code);
  const overlay = overlayByCode[code];
  const localVerified = overlay?.vatVerified === true || overlay?.verified === true;

  if (!market || overlay?.taxRate == null || !Number.isFinite(Number(overlay.taxRate))) {
    return {
      countryCode: code,
      vatRate: null,
      vatVerified: false,
      chargeable: false,
      liveTaxService: false,
      source: "UNKNOWN",
      reason: "VAT_RATE_UNKNOWN",
    };
  }

  return {
    countryCode: code,
    vatRate: Number(overlay.taxRate),
    vatVerified: localVerified,
    chargeable: false,
    liveTaxService: false,
    source: localVerified ? "VERIFIED_LOCAL" : "UNVERIFIED_LOCAL_SNAPSHOT",
    reason: localVerified ? "LOCAL_VERIFIED_RATE" : "UNVERIFIED_SNAPSHOT",
  };
}

export function isVatChargeable(countryCode: string): false {
  void countryCode;
  // Parallel wave contract: quotes stay non-chargeable. Live tax collection is blocked.
  return false;
}

function unverifiedContext(reason: string, rate = 0): VatContext {
  return {
    rate,
    included: false,
    reverseCharge: false,
    reason,
  };
}

/**
 * Apply local VAT context to a net selling price.
 * Estimated VAT may be shown on a quote. It stays non-chargeable unless a
 * verified local rate exists — and this wave still forces chargeable false.
 */
export function applyVatToNetPrice(
  netPrice: number,
  options: {
    marketId: string;
    sellerCountry?: string;
    customerType?: "B2C" | "B2B";
    vatId?: string;
    priceIncludesVat?: boolean;
  }
): VatBreakdown {
  const sellerCountry = options.sellerCountry ?? getDefaultSellerCountry();
  const local = resolveLocalVatRate(options.marketId);
  const sellerLocal = resolveLocalVatRate(sellerCountry);

  if (local.vatRate == null || sellerLocal.vatRate == null) {
    return {
      taxContext: unverifiedContext("VAT_RATE_UNKNOWN"),
      customerNetPrice: roundMoney(netPrice),
      customerVat: 0,
      customerGrossPrice: roundMoney(netPrice),
      vatVerified: false,
      chargeable: false,
      liveTaxService: false,
      vatSource: "UNKNOWN",
    };
  }

  const taxContext = getVatContext({
    sellerCountry,
    buyerCountry: options.marketId,
    customerType: options.customerType ?? "B2C",
    vatId: options.vatId,
  });

  const rate = taxContext.reverseCharge ? 0 : local.vatRate;
  const resolvedContext: VatContext = {
    ...taxContext,
    rate: taxContext.reverseCharge ? 0 : rate,
  };

  if (resolvedContext.reverseCharge || resolvedContext.rate === 0) {
    return {
      taxContext: resolvedContext,
      customerNetPrice: roundMoney(netPrice),
      customerVat: 0,
      customerGrossPrice: roundMoney(netPrice),
      vatVerified: local.vatVerified,
      chargeable: false,
      liveTaxService: false,
      vatSource: local.source,
    };
  }

  const { gross, vat } = grossFromNet(netPrice, resolvedContext.rate);
  return {
    taxContext: resolvedContext,
    customerNetPrice: roundMoney(netPrice),
    customerVat: vat,
    customerGrossPrice: gross,
    vatVerified: local.vatVerified,
    chargeable: false,
    liveTaxService: false,
    vatSource: local.source,
  };
}

/** Derive net from a gross price using local VAT context. */
export function netFromGrossPrice(
  grossPrice: number,
  options: {
    marketId: string;
    sellerCountry?: string;
    customerType?: "B2C" | "B2B";
  }
): VatBreakdown {
  const applied = applyVatToNetPrice(0, options);
  if (applied.taxContext.reverseCharge || applied.taxContext.rate === 0) {
    return {
      ...applied,
      customerNetPrice: roundMoney(grossPrice),
      customerVat: 0,
      customerGrossPrice: roundMoney(grossPrice),
    };
  }

  const { net, vat } = netFromGross(grossPrice, applied.taxContext.rate);
  return {
    ...applied,
    customerNetPrice: net,
    customerVat: vat,
    customerGrossPrice: roundMoney(grossPrice),
  };
}
