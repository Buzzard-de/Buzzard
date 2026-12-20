import { getMarket } from "@/lib/market-engine/registry";
import { getShippingRegion } from "@/lib/market-engine/shipping";
import { convertCurrency, roundMoney } from "./currency";
import {
  getDefaultShippingCost,
  getDefaultShippingCurrency,
  getFixtureShippingCost,
  getShippingCostByRegion,
} from "./registry";

export interface ResolvedShippingCost {
  shippingCost: number;
  shippingCurrency: string;
  region: string;
  source: "override" | "fixture" | "region" | "default" | "unknown";
  valid: boolean;
  reason?: string;
}

function isKnownAmount(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function regionCostForMarket(marketId: string, region: string): number | undefined {
  const direct = getShippingCostByRegion(region);
  if (direct != null) return direct;
  const market = getMarket(marketId);
  if (market?.countryCode === "TR" || region === "NON_EU" || region === "TR") {
    return getShippingCostByRegion("TR");
  }
  return undefined;
}

/**
 * Resolve supplier-direct dropshipping cost from local tables only.
 * Does not call live carrier APIs and does not open the supplier database.
 * Unknown shipping cost is invalid and must block price calculation.
 */
export function resolveShippingCost(options: {
  productId: string;
  marketId: string;
  supplierId: string;
  targetCurrency: string;
  override?: number;
}): ResolvedShippingCost {
  const shippingCurrency = getDefaultShippingCurrency();
  const region = getShippingRegion(options.marketId);
  void options.supplierId;

  const convertKnown = (amount: number, source: ResolvedShippingCost["source"]): ResolvedShippingCost => {
    const converted = convertCurrency(amount, shippingCurrency, options.targetCurrency);
    if (converted == null) {
      return {
        shippingCost: 0,
        shippingCurrency: options.targetCurrency,
        region,
        source: "unknown",
        valid: false,
        reason: "MISSING_CURRENCY",
      };
    }
    return {
      shippingCost: roundMoney(converted),
      shippingCurrency: options.targetCurrency,
      region,
      source,
      valid: true,
    };
  };

  if (options.override != null) {
    if (!isKnownAmount(options.override)) {
      return {
        shippingCost: 0,
        shippingCurrency: options.targetCurrency,
        region,
        source: "unknown",
        valid: false,
        reason: "MISSING_SHIPPING_COST",
      };
    }
    return convertKnown(options.override, "override");
  }

  const fixtureCost = getFixtureShippingCost(options.productId);
  if (fixtureCost != null) {
    if (!isKnownAmount(fixtureCost)) {
      return {
        shippingCost: 0,
        shippingCurrency: options.targetCurrency,
        region,
        source: "unknown",
        valid: false,
        reason: "MISSING_SHIPPING_COST",
      };
    }
    return convertKnown(fixtureCost, "fixture");
  }

  const mappedRegionCost = regionCostForMarket(options.marketId, region);
  if (mappedRegionCost != null && isKnownAmount(mappedRegionCost)) {
    return convertKnown(mappedRegionCost, "region");
  }

  const defaultCost = getDefaultShippingCost();
  if (isKnownAmount(defaultCost) && getMarket(options.marketId)) {
    return convertKnown(defaultCost, "default");
  }

  return {
    shippingCost: 0,
    shippingCurrency: options.targetCurrency,
    region,
    source: "unknown",
    valid: false,
    reason: "MISSING_SHIPPING_COST",
  };
}
