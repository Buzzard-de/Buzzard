import { getMarket, getMarketShippingRegion } from "./registry";
import { isEuCountry, normalizeCountryCode } from "./regions";
import { marketFail, marketOk } from "./result";
import type { MarketEngineResult, ShippingRule } from "./types";
import { getOverlayDeliveryWindow } from "./vatCatalog";

export type ShippingCapability =
  | "standard"
  | "express"
  | "free"
  | "pickup"
  | "supplier_direct"
  | "dropshipping";

export function getMarketShippingCapabilities(countryCode: string): ShippingCapability[] {
  const market = getMarket(countryCode);
  return (market?.shippingCapabilities ?? ["standard", "supplier_direct", "dropshipping"]) as ShippingCapability[];
}

export function getShippingRegion(countryCode: string): string {
  return getMarketShippingRegion(countryCode);
}

/** Technical routing group label — not a final shipping price. */
export function describeShippingRegion(countryCode: string): {
  region: string;
  capabilities: ShippingCapability[];
} {
  return {
    region: getShippingRegion(countryCode),
    capabilities: getMarketShippingCapabilities(countryCode),
  };
}

export function getShippingRule(countryCode: string, sellerCountry = "DE"): MarketEngineResult<ShippingRule> {
  const code = normalizeCountryCode(countryCode);
  const market = getMarket(code);
  if (!market) {
    return marketFail("UNKNOWN_MARKET", `No local shipping rule for ${code || "(empty)"}`);
  }

  const seller = normalizeCountryCode(sellerCountry);
  const customsRequiredFromDefaultSeller = !(seller === code || (isEuCountry(seller) && isEuCountry(code)));

  return marketOk({
    countryCode: market.countryCode,
    region: market.shippingRegion,
    capabilities: [...market.shippingCapabilities],
    deliveryWindow: getOverlayDeliveryWindow(code),
    shippingEnabled: market.featureFlags.shippingEnabled,
    customsRequiredFromDefaultSeller,
    estimateOnly: true,
    labelPurchased: false,
    live: false,
  });
}
