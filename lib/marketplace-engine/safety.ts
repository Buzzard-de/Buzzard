import { engineFail, engineOk } from "./result";
import type { MarketplaceEngineResult } from "./types";
import { getMarketplaceChannelStatus, normalizeMarketplaceChannel } from "./channels";

const BLOCKED_LIVE_ACTIONS = [
  "oauth",
  "listing_publish",
  "credentials_purchase",
  "live_api",
] as const;

export function getMarketplaceSafetyLocks(): MarketplaceEngineResult<{
  live: false;
  published: false;
  oauth: false;
  listingPublish: false;
  credentialsPurchase: false;
  networkCalls: false;
  salesEnabled: false;
  blockedActions: readonly string[];
}> {
  return engineOk({
    live: false,
    published: false,
    oauth: false,
    listingPublish: false,
    credentialsPurchase: false,
    networkCalls: false,
    salesEnabled: false,
    blockedActions: BLOCKED_LIVE_ACTIONS,
  });
}

export function startMarketplaceOAuth(channel: string): MarketplaceEngineResult<{
  channel: string;
  oauth: false;
  live: false;
  published: false;
}> {
  const status = getMarketplaceChannelStatus(channel);
  if (!status.ok) return engineFail(status.code ?? "MARKETPLACE_NOT_FOUND", status.error ?? "Unknown channel");
  return engineFail("EXTERNAL_ACCESS_REQUIRED", "OAuth is blocked in the local sandbox wave", {
    channel: status.data!.channel,
    oauth: false,
    live: false,
    published: false,
  });
}

export function publishMarketplaceListing(input: {
  channel: string;
  sku: string;
}): MarketplaceEngineResult<{
  channel: string;
  sku: string;
  live: false;
  published: false;
}> {
  const normalized = normalizeMarketplaceChannel(input.channel);
  if (!normalized) {
    return engineFail("MARKETPLACE_NOT_FOUND", `Unknown marketplace channel: ${input.channel}`);
  }
  return engineFail("LISTING_PUBLISH_BLOCKED", "Listing publish is blocked; sandbox listings stay unpublished", {
    channel: normalized,
    sku: input.sku,
    live: false,
    published: false,
  });
}

export function purchaseMarketplaceCredentials(channel: string): MarketplaceEngineResult<{
  channel: string;
  credentialsPurchase: false;
  live: false;
  published: false;
}> {
  const normalized = normalizeMarketplaceChannel(channel);
  if (!normalized) {
    return engineFail("MARKETPLACE_NOT_FOUND", `Unknown marketplace channel: ${channel}`);
  }
  return engineFail("CREDENTIALS_PURCHASE_BLOCKED", "Credential purchase is blocked", {
    channel: normalized,
    credentialsPurchase: false,
    live: false,
    published: false,
  });
}

export function callLiveMarketplaceApi(channel: string): MarketplaceEngineResult<{
  channel: string;
  live: false;
  published: false;
}> {
  const normalized = normalizeMarketplaceChannel(channel);
  if (!normalized) {
    return engineFail("MARKETPLACE_NOT_FOUND", `Unknown marketplace channel: ${channel}`);
  }
  return engineFail("EXTERNAL_ACCESS_REQUIRED", "Live marketplace APIs are not called in this wave", {
    channel: normalized,
    live: false,
    published: false,
  });
}
