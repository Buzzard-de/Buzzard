import { getMarket } from "@/lib/market-engine/registry";
import { convertCurrencyRefusingLiveFx } from "./currency";
import { buildMarketplacePricePayload, type MarketplacePricePayload } from "./marketplacePayload";
import { quotePrice } from "./price";
import { pricingFail, pricingOk, type PricingEngineResult } from "./result";
import { resolveLocalVatRate } from "./vat";
import type { PriceQuote, PricingInput } from "./types";

export interface CountryQuoteInput extends PricingInput {
  countryCode?: string;
  liveFx?: boolean;
}

export interface CountryPriceQuote extends PriceQuote {
  countryCode: string;
  localCurrency: string;
  liveFx: false;
  fxSource: "LOCAL_FIXTURE_RATES" | "IDENTITY";
  vatSourceConflict: boolean;
  marketplacePayload: MarketplacePricePayload;
}

/**
 * Country-based dry-run quote.
 * Uses the market's local currency and local fixture FX only.
 * Live FX requests are refused. Unknown costs still block quoting.
 */
export function quotePriceForCountry(
  input: CountryQuoteInput
): PricingEngineResult<CountryPriceQuote> {
  if (input.liveFx === true) {
    return pricingFail(
      "EXTERNAL ACCESS REQUIRED",
      "Live FX is refused; pricing engine uses local fixture rates only"
    );
  }

  const countryCode = String(input.countryCode || input.marketId || "")
    .trim()
    .toUpperCase();
  const market = getMarket(countryCode);
  if (!market) {
    return pricingFail("MISSING_MARKET", "MISSING_MARKET");
  }

  const localCurrency = market.currency;
  const requestedCurrency = String(input.currency || localCurrency).toUpperCase();
  const supplierCurrency = String(input.supplierOffer?.currency || "").toUpperCase();

  if (supplierCurrency) {
    const supplierFx = convertCurrencyRefusingLiveFx(
      Number(input.supplierOffer.supplierPrice) || 0,
      supplierCurrency,
      requestedCurrency
    );
    if (!supplierFx.ok) {
      return pricingFail(supplierFx.code ?? "MISSING_CURRENCY", supplierFx.error ?? "MISSING_CURRENCY");
    }
  }

  if (requestedCurrency !== localCurrency) {
    const marketFx = convertCurrencyRefusingLiveFx(1, localCurrency, requestedCurrency);
    if (!marketFx.ok) {
      return pricingFail(marketFx.code ?? "MISSING_CURRENCY", marketFx.error ?? "MISSING_CURRENCY");
    }
  }

  const quoted = quotePrice({
    ...input,
    marketId: countryCode,
    currency: requestedCurrency,
  });

  const vat = resolveLocalVatRate(countryCode);
  const quote = quoted.data;
  if (!quote) {
    return pricingFail(quoted.code ?? "QUOTE_FAILED", quoted.error ?? "QUOTE_FAILED");
  }

  const countryQuote: CountryPriceQuote = {
    ...quote,
    vatVerified: false,
    chargeable: false,
    countryCode,
    localCurrency,
    liveFx: false,
    fxSource: requestedCurrency === (supplierCurrency || requestedCurrency) && requestedCurrency === localCurrency
      ? "IDENTITY"
      : "LOCAL_FIXTURE_RATES",
    vatSourceConflict: vat.sourceConflict,
    marketplacePayload: buildMarketplacePricePayload(quote, {
      sku: input.supplierOfferId ?? input.supplierOffer?.supplierSku,
      countryCode,
    }),
  };

  if (!quoted.ok) {
    return pricingFail(quoted.code ?? quote.pricingStatus, quoted.error ?? quote.pricingStatus, countryQuote);
  }

  return pricingOk(countryQuote, "QUOTE_READY");
}
