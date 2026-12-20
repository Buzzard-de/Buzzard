import { checkMarketplaceHealth } from "./health";
import {
  getMarketplace,
  listListings,
  listMarketplaces,
  listOrderMappings,
  listReturnRecords,
  listSyncJobs,
} from "./registry";
import { engineFail, engineOk } from "./result";
import type { MarketplaceEngineAdminRow, MarketplaceEngineResult } from "./types";

export async function buildMarketplaceAdminRow(
  marketplaceId: string
): Promise<(MarketplaceEngineAdminRow & { live: false; published: false }) | undefined> {
  const mp = getMarketplace(marketplaceId);
  if (!mp) return undefined;

  const listings = listListings(marketplaceId);
  const health = await checkMarketplaceHealth(marketplaceId);
  const syncJobs = listSyncJobs(marketplaceId);
  const lastSync = syncJobs
    .filter((j) => j.status === "COMPLETED")
    .sort((a, b) => (b.completedAt ?? "").localeCompare(a.completedAt ?? ""))[0];

  const capabilities = Object.entries(mp.capabilities)
    .filter(([, v]) => v)
    .map(([k]) => k);

  return {
    marketplaceId: mp.marketplaceId,
    displayName: mp.displayName,
    status: mp.status,
    markets: mp.supportedMarkets,
    capabilities,
    activeListings: 0,
    errorListings: listings.filter((l) => l.status === "ERROR" || l.status === "REVIEW_REQUIRED").length,
    lastSync: lastSync?.completedAt,
    healthStatus: health.data?.lastError ? "DEGRADED" : "SANDBOX",
    ordersImported: listOrderMappings(marketplaceId).length,
    returnsPending: listReturnRecords(marketplaceId).filter((r) => r.status === "REQUESTED").length,
    live: false,
    published: false,
  };
}

export async function getMarketplaceAdminOverview(): Promise<
  MarketplaceEngineResult<Array<MarketplaceEngineAdminRow & { live: false; published: false }>>
> {
  const rows = await Promise.all(listMarketplaces().map((mp) => buildMarketplaceAdminRow(mp.marketplaceId)));
  return engineOk(rows.filter((r): r is MarketplaceEngineAdminRow & { live: false; published: false } => r != null));
}

export function getMarketplaceAdminDetail(marketplaceId: string): MarketplaceEngineResult<{
  marketplaceId: string;
  live: false;
  published: false;
  listings: ReturnType<typeof listListings>;
  orders: ReturnType<typeof listOrderMappings>;
  returns: ReturnType<typeof listReturnRecords>;
  syncJobs: ReturnType<typeof listSyncJobs>;
}> {
  const mp = getMarketplace(marketplaceId);
  if (!mp) return engineFail("MARKETPLACE_NOT_FOUND", `Marketplace not found: ${marketplaceId}`);
  return engineOk({
    marketplaceId,
    live: false,
    published: false,
    listings: listListings(marketplaceId),
    orders: listOrderMappings(marketplaceId),
    returns: listReturnRecords(marketplaceId),
    syncJobs: listSyncJobs(marketplaceId),
  });
}
