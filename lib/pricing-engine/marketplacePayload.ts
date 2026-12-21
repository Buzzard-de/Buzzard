import type { PriceQuote, PricingChannel, PricingResult } from "./types";

export interface MarketplacePricePayload {
  productId: string;
  sku: string;
  channel: PricingChannel | string;
  marketId: string;
  countryCode: string;
  currency: string;
  net: number;
  vat: number;
  gross: number;
  vatRate: number;
  vatVerified: false;
  chargeable: false;
  published: false;
  live: false;
  dryRun: true;
  pricingStatus: string;
}

/**
 * Marketplace listing payload for a dry-run quote.
 * Publication stays blocked: published is always false.
 */
export function buildMarketplacePricePayload(
  quote: PriceQuote | PricingResult,
  extras?: { sku?: string; countryCode?: string }
): MarketplacePricePayload {
  const breakdown = "breakdown" in quote ? quote.breakdown : quote;
  const net = "net" in quote ? quote.net : quote.customerNetPrice;
  const vat = "vat" in quote ? quote.vat : quote.customerVat;
  const gross = "gross" in quote ? quote.gross : quote.customerGrossPrice;
  const vatRate = "vatRate" in quote ? quote.vatRate : quote.taxContext.rate;

  return {
    productId: breakdown.productId,
    sku: extras?.sku ?? breakdown.supplierOfferId ?? breakdown.productId,
    channel: breakdown.channel,
    marketId: breakdown.marketId,
    countryCode: extras?.countryCode ?? breakdown.marketId,
    currency: breakdown.currency,
    net,
    vat,
    gross,
    vatRate,
    vatVerified: false,
    chargeable: false,
    published: false,
    live: false,
    dryRun: true,
    pricingStatus: breakdown.pricingStatus,
  };
}
