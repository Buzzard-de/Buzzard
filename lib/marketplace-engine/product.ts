import { getMarketplace, hasCapability } from "./registry";
import { getMarket } from "@/lib/market-engine/registry";
import { engineFail, engineOk } from "./result";
import type { MarketplaceEngineResult, PublishEligibilityInput, PublishEligibilityResult } from "./types";

export function evaluatePublishEligibility(input: PublishEligibilityInput): PublishEligibilityResult {
  const reasons: string[] = ["LISTING_PUBLISH_BLOCKED", "EXTERNAL_ACCESS_REQUIRED"];
  const mp = getMarketplace(input.marketplaceId);
  if (!mp) {
    return { eligible: false, reasons: ["MARKETPLACE_NOT_FOUND"] };
  }

  if (!hasCapability(input.marketplaceId, "productListing")) {
    reasons.push("CAPABILITY_NOT_SUPPORTED:productListing");
  }

  const market = getMarket(input.marketId);
  if (!market) {
    reasons.push("MARKET_NOT_FOUND");
  } else if (!mp.supportedMarkets.includes(input.marketId) && !mp.marketplaceId.startsWith("TEST_")) {
    reasons.push("MARKET_NOT_SUPPORTED_BY_MARKETPLACE");
  }

  return { eligible: false, reasons };
}

export function listPublishableProducts(_marketId: string, _marketplaceId: string): string[] {
  return [];
}

export function evaluateSandboxListingEligibility(input: {
  channel: string;
  sku: string;
  marketId?: string;
}): MarketplaceEngineResult<{
  eligibleForSandboxDraft: boolean;
  eligibleForPublish: false;
  reasons: string[];
  live: false;
  published: false;
}> {
  const mp = getMarketplace(input.channel);
  if (!mp) return engineFail("MARKETPLACE_NOT_FOUND", `Marketplace not found: ${input.channel}`);
  if (!input.sku?.trim()) return engineFail("VALIDATION_FAILED", "sku is required");

  const reasons = ["SANDBOX_DRAFT_ONLY", "LISTING_PUBLISH_BLOCKED"];
  if (input.marketId && !mp.supportedMarkets.includes(input.marketId) && !mp.marketplaceId.startsWith("TEST_")) {
    reasons.push("MARKET_NOT_SUPPORTED_BY_MARKETPLACE");
  }

  return engineOk({
    eligibleForSandboxDraft: reasons.includes("MARKET_NOT_SUPPORTED_BY_MARKETPLACE") ? false : true,
    eligibleForPublish: false,
    reasons,
    live: false,
    published: false,
  });
}
