import { healthCheckMarketplace } from "./connector";
import { getMarketplace, listListings, listOrderMappings, listSyncJobs } from "./registry";
import { getMarketplaceEvents as getEvents } from "./events";
import { engineFail, engineOk } from "./result";
import type { MarketplaceEngineResult, MarketplaceHealth } from "./types";

export async function checkMarketplaceHealth(
  marketplaceId: string
): Promise<MarketplaceEngineResult<MarketplaceHealth & { live: false; published: false }>> {
  const mp = getMarketplace(marketplaceId);
  if (!mp) {
    return engineFail("MARKETPLACE_NOT_FOUND", `Marketplace not found: ${marketplaceId}`);
  }

  const healthResult = await healthCheckMarketplace({
    marketplaceId,
    marketId: mp.supportedMarkets[0],
  });
  const listings = listListings(marketplaceId);
  const orders = listOrderMappings(marketplaceId);
  const syncJobs = listSyncJobs(marketplaceId);
  const lastCompleted = syncJobs
    .filter((j) => j.status === "COMPLETED")
    .sort((a, b) => (b.completedAt ?? "").localeCompare(a.completedAt ?? ""))[0];
  const lastFailed = syncJobs.find((j) => j.status === "FAILED");
  const webhookEvents = getEvents(marketplaceId).filter((e) => e.type === "WEBHOOK_RECEIVED");

  return engineOk({
    marketplaceId,
    connector: mp.connectorType,
    status: mp.status,
    latencyMs: healthResult.data?.latencyMs ?? 0,
    lastSuccessfulSync: lastCompleted?.completedAt,
    lastError: lastFailed?.error,
    productsSynced: listings.length,
    pricesSynced: listings.filter((l) => l.lastSyncedAt).length,
    stockSynced: listings.filter((l) => l.stock >= 0).length,
    ordersSynced: orders.length,
    webhooksProcessed: webhookEvents.length,
    checkedAt: new Date().toISOString(),
    live: false,
    published: false,
  });
}

export async function checkAllMarketplaceHealth(): Promise<
  MarketplaceEngineResult<Array<MarketplaceHealth & { live: false; published: false }>>
> {
  const { listMarketplaces } = await import("./registry");
  const rows = [];
  for (const mp of listMarketplaces()) {
    const health = await checkMarketplaceHealth(mp.marketplaceId);
    if (health.data) rows.push(health.data);
  }
  return engineOk(rows);
}
