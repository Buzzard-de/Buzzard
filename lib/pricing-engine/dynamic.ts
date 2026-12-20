import { roundMoney } from "@/lib/market-engine/money";
import { getMarketUndercutAmount } from "./registry";

export interface DynamicPricingInput {
  baseNetPrice: number;
  totalVariableCost: number;
  minimumMarginPercent: number;
  minimumProfitAmount: number;
  minimumPrice: number;
  maximumPrice: number;
  competitorPrice?: number;
  marketAveragePrice?: number;
  lowestMarketPrice?: number;
}

export interface DynamicPricingResult {
  customerNetPrice: number;
  applied: boolean;
  reason: string;
  competitorPrice?: number;
  marketAveragePrice?: number;
  lowestMarketPrice?: number;
  recommendedCompetitivePrice?: number;
  livePriceWrite: false;
}

function isKnownPrice(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

function floorNetPrice(input: DynamicPricingInput): number {
  const marginFloor =
    input.minimumMarginPercent < 1
      ? input.totalVariableCost / (1 - input.minimumMarginPercent)
      : input.totalVariableCost;
  const profitFloor = input.totalVariableCost + input.minimumProfitAmount;
  return roundMoney(Math.max(marginFloor, profitFloor, input.minimumPrice));
}

/**
 * Local dynamic pricing recommendation.
 * Uses caller-supplied competitor observations only. Never crawls markets
 * and never writes a live selling price.
 */
export function applyDynamicPricing(input: DynamicPricingInput): DynamicPricingResult {
  const base = roundMoney(input.baseNetPrice);
  const floor = floorNetPrice(input);
  const competitiveAnchor = isKnownPrice(input.lowestMarketPrice)
    ? input.lowestMarketPrice
    : isKnownPrice(input.competitorPrice)
      ? input.competitorPrice
      : isKnownPrice(input.marketAveragePrice)
        ? input.marketAveragePrice
        : undefined;

  if (competitiveAnchor == null) {
    return {
      customerNetPrice: base,
      applied: false,
      reason: "NO_LOCAL_COMPETITOR_OBSERVATION",
      competitorPrice: input.competitorPrice,
      marketAveragePrice: input.marketAveragePrice,
      lowestMarketPrice: input.lowestMarketPrice,
      livePriceWrite: false,
    };
  }

  const undercutTarget = roundMoney(Math.max(0, competitiveAnchor - getMarketUndercutAmount()));
  let recommended = base;
  let reason = "BASE_PRICE_ALREADY_COMPETITIVE";

  if (undercutTarget < base) {
    recommended = undercutTarget;
    reason = "LOCAL_UNDERCUT_RECOMMENDATION";
  }

  if (recommended < floor) {
    recommended = floor;
    reason = "MINIMUM_PROFIT_FLOOR";
  }

  if (recommended > input.maximumPrice) {
    recommended = input.maximumPrice;
    reason = "MAXIMUM_PRICE_CAP";
  }

  recommended = roundMoney(recommended);

  return {
    customerNetPrice: recommended,
    applied: recommended !== base,
    reason,
    competitorPrice: input.competitorPrice,
    marketAveragePrice: input.marketAveragePrice,
    lowestMarketPrice: input.lowestMarketPrice,
    recommendedCompetitivePrice: recommended,
    livePriceWrite: false,
  };
}
