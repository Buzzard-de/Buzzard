import type { MarketplaceChannel, MarketplaceEngineResult } from "./types";
import { engineFail, engineOk } from "./result";
import { getMarketplace, listMarketplaces } from "./registry";

export const REQUIRED_MARKETPLACE_CHANNELS = [
  "amazon",
  "ebay",
  "kaufland",
  "allegro",
  "bol",
  "cdiscount",
  "otto",
  "emag",
  "skroutz",
] as const;

export type RequiredMarketplaceChannel = (typeof REQUIRED_MARKETPLACE_CHANNELS)[number];

export interface MarketplaceChannelStatus {
  channel: RequiredMarketplaceChannel;
  marketplaceId: string;
  displayName: string;
  live: false;
  published: false;
  dryRun: true;
  accessStatus: "EXTERNAL ACCESS REQUIRED";
  sandbox: true;
  oauth: false;
  listingPublish: false;
  credentialsPurchase: false;
  markets: string[];
  currencies: string[];
}

const CHANNEL_ALIASES: Record<string, RequiredMarketplaceChannel> = {
  amazon: "amazon",
  ebay: "ebay",
  kaufland: "kaufland",
  allegro: "allegro",
  bol: "bol",
  "bol.com": "bol",
  cdiscount: "cdiscount",
  otto: "otto",
  emag: "emag",
  skroutz: "skroutz",
};

export function normalizeMarketplaceChannel(channel: string): RequiredMarketplaceChannel | undefined {
  return CHANNEL_ALIASES[String(channel || "").trim().toLowerCase()];
}

export function isRequiredMarketplaceChannel(channel: string): channel is RequiredMarketplaceChannel {
  return Boolean(normalizeMarketplaceChannel(channel));
}

export function getMarketplaceChannelStatus(
  channel: string
): MarketplaceEngineResult<MarketplaceChannelStatus> {
  const normalized = normalizeMarketplaceChannel(channel);
  if (!normalized) {
    return engineFail("MARKETPLACE_NOT_FOUND", `Unknown marketplace channel: ${channel}`);
  }

  const mp = getMarketplace(normalized);
  if (!mp) {
    return engineFail("MARKETPLACE_NOT_FOUND", `Marketplace is not registered: ${normalized}`);
  }

  return engineOk({
    channel: normalized,
    marketplaceId: mp.marketplaceId,
    displayName: mp.displayName,
    live: false,
    published: false,
    dryRun: true,
    accessStatus: "EXTERNAL ACCESS REQUIRED",
    sandbox: true,
    oauth: false,
    listingPublish: false,
    credentialsPurchase: false,
    markets: [...mp.supportedMarkets],
    currencies: [...mp.supportedCurrencies],
  });
}

export function listMarketplaceChannelStatuses(): MarketplaceEngineResult<MarketplaceChannelStatus[]> {
  const statuses = REQUIRED_MARKETPLACE_CHANNELS.map((channel) => {
    const result = getMarketplaceChannelStatus(channel);
    return result.data!;
  });
  return engineOk(statuses);
}

export function listRegisteredSandboxMarketplaces(): MarketplaceEngineResult<
  Array<{
    marketplaceId: string;
    displayName: string;
    live: false;
    published: false;
    accessStatus: "EXTERNAL ACCESS REQUIRED";
  }>
> {
  const rows = listMarketplaces().map((mp) => ({
    marketplaceId: mp.marketplaceId,
    displayName: mp.displayName,
    live: false as const,
    published: false as const,
    accessStatus: "EXTERNAL ACCESS REQUIRED" as const,
  }));
  return engineOk(rows);
}

export function resolvePricingChannel(
  channel: MarketplaceChannel | string
): "direct" | "amazon" | "ebay" | "kaufland" | "allegro" | "bol" | "cdiscount" | "otto" {
  const normalized = String(channel || "").toLowerCase();
  if (
    normalized === "amazon" ||
    normalized === "ebay" ||
    normalized === "kaufland" ||
    normalized === "allegro" ||
    normalized === "bol" ||
    normalized === "cdiscount" ||
    normalized === "otto"
  ) {
    return normalized;
  }
  return "direct";
}
