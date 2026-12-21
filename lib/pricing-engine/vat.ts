import { resolveLocalVat } from "@/lib/market-engine/vatCatalog";
import { getVatContext } from "@/lib/market-engine/vat";
import { getMarket } from "@/lib/market-engine/registry";
import { grossFromNet, netFromGross, roundMoney } from "@/lib/market-engine/money";
import type { VatContext } from "@/lib/market-engine/types";
import { getDefaultSellerCountry } from "./registry";

export interface LocalVatResolution {
  countryCode: string;
  vatRate: number | null;
  vatVerified: false;
  chargeable: false;
  liveTaxService: false;
  source: "UNVERIFIED_LOCAL_SNAPSHOT" | "UNKNOWN" | "LOCAL_SOURCE_CONFLICT";
  sourceConflict: boolean;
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
 * Overlay and standard-vat snapshots stay unverified. EE/RO/SK source
 * conflicts stay unresolved: neither local rate is selected or approved.
 * This module never calls a live tax authority.
 */
export function resolveLocalVatRate(countryCode: string): LocalVatResolution {
  const code = normalizeCode(countryCode);
  const market = getMarket(code);
  const resolved = resolveLocalVat(code);

  if (resolved.sourceConflict) {
    return {
      countryCode: code,
      vatRate: null,
      vatVerified: false,
      chargeable: false,
      liveTaxService: false,
      source: "LOCAL_SOURCE_CONFLICT",
      sourceConflict: true,
      reason: "VAT_SOURCE_CONFLICT_UNRESOLVED",
    };
  }

  if (!market || resolved.vatRate == null || !Number.isFinite(Number(resolved.vatRate))) {
    return {
      countryCode: code,
      vatRate: null,
      vatVerified: false,
      chargeable: false,
      liveTaxService: false,
      source: "UNKNOWN",
      sourceConflict: false,
      reason: "VAT_RATE_UNKNOWN",
    };
  }

  return {
    countryCode: code,
    vatRate: Number(resolved.vatRate),
    vatVerified: false,
    chargeable: false,
    liveTaxService: false,
    source: "UNVERIFIED_LOCAL_SNAPSHOT",
    sourceConflict: false,
    reason: "UNVERIFIED_SNAPSHOT",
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
    vatVerified: false,
    chargeable: false,
    rateKnown: false,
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
    const conflict = local.sourceConflict || sellerLocal.sourceConflict;
    return {
      taxContext: unverifiedContext(conflict ? "VAT_SOURCE_CONFLICT_UNRESOLVED" : "VAT_RATE_UNKNOWN"),
      customerNetPrice: roundMoney(netPrice),
      customerVat: 0,
      customerGrossPrice: roundMoney(netPrice),
      vatVerified: false,
      chargeable: false,
      liveTaxService: false,
      vatSource: conflict ? "LOCAL_SOURCE_CONFLICT" : "UNKNOWN",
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
    vatVerified: false,
    chargeable: false,
  };

  if (resolvedContext.reverseCharge || resolvedContext.rate === 0) {
    return {
      taxContext: resolvedContext,
      customerNetPrice: roundMoney(netPrice),
      customerVat: 0,
      customerGrossPrice: roundMoney(netPrice),
      vatVerified: false,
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
    vatVerified: false,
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
