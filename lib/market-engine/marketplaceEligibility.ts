import { getMarket } from "./registry";
import { normalizeCountryCode } from "./regions";
import { marketFail, marketOk } from "./result";
import type { MarketEngineResult, MarketplaceEligibility, MarketplaceEligibilityRow } from "./types";
import { resolveLocalVat } from "./vatCatalog";

const CHANNEL_MARKETS: Record<string, { name: string; markets: string[] }> = {
  amazon: { name: "Amazon", markets: ["DE", "FR", "PL", "CZ", "AT", "NL", "BE", "IT", "ES", "SA", "AE", "EG"] },
  ebay: { name: "eBay", markets: ["DE", "FR", "PL", "CZ", "AT", "NL", "BE", "IT", "ES", "TR"] },
  kaufland: { name: "Kaufland", markets: ["DE", "CZ", "SK", "PL", "AT"] },
  allegro: { name: "Allegro", markets: ["PL", "CZ", "SK", "HU"] },
  bol: { name: "bol.com", markets: ["NL", "BE"] },
  cdiscount: { name: "Cdiscount", markets: ["FR"] },
  otto: { name: "OTTO", markets: ["DE"] },
  emag: { name: "eMAG", markets: ["RO", "HU", "BG"] },
  skroutz: { name: "Skroutz", markets: ["GR"] },
};

export function getMarketplaceEligibility(countryCode: string): MarketEngineResult<MarketplaceEligibility> {
  const code = normalizeCountryCode(countryCode);
  const market = getMarket(code);
  if (!market) {
    return marketFail("UNKNOWN_MARKET", `No local marketplace eligibility for ${code || "(empty)"}`);
  }

  const vat = resolveLocalVat(code);
  const listed = new Set(market.marketplaces.map((row) => row.id));
  const channels: MarketplaceEligibilityRow[] = Object.entries(CHANNEL_MARKETS).map(([channel, meta]) => {
    const marketSupported = meta.markets.includes(code);
    const listedLocally = listed.has(channel);
    const reasons: string[] = [];
    if (!marketSupported) reasons.push("MARKET_NOT_SUPPORTED_BY_CHANNEL");
    if (market.featureFlags.marketplaceEnabled === false) reasons.push("MARKETPLACE_FLAG_DISABLED");
    if (vat.sourceConflict) reasons.push("VAT_SOURCE_CONFLICT");
    reasons.push("SALES_CLOSED");
    reasons.push("EXTERNAL ACCESS REQUIRED");
    reasons.push("PRODUCTION_APPROVAL_WITHHELD");
    const eligibleForSandbox =
      marketSupported && market.featureFlags.marketplaceEnabled !== false && !vat.sourceConflict;
    return {
      channel,
      name: meta.name,
      listedLocally,
      marketSupported,
      marketplaceEnabled: market.featureFlags.marketplaceEnabled,
      eligibleForSandbox,
      eligibleForPublish: false,
      live: false,
      published: false,
      accessStatus: "EXTERNAL ACCESS REQUIRED",
      reasons,
    };
  });

  return marketOk({
    countryCode: code,
    marketplaceEnabled: market.featureFlags.marketplaceEnabled,
    channels,
    eligibleForPublish: false,
    live: false,
    published: false,
    salesEnabled: false,
    productionApproved: false,
  });
}
