import { getMarketplace, listListings, saveSyncJob, getSyncJob, listSyncJobs } from "./registry";
import { updateListing } from "./listing";
import { fetchMarketplaceOrders } from "./order";
import { emitMarketplaceEvent } from "./events";
import { engineFail, engineOk } from "./result";
import {
  REQUIRED_MARKETPLACE_CHANNELS,
  getMarketplaceChannelStatus,
  normalizeMarketplaceChannel,
} from "./channels";
import type { MarketplaceEngineResult, SyncJob, SyncJobType } from "./types";

function generateJobId(): string {
  return `sync_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export async function runSyncJob(input: {
  marketplaceId: string;
  type: SyncJobType;
}): Promise<MarketplaceEngineResult<{ job: SyncJob; live: false; published: false }>> {
  const marketplaceId = normalizeMarketplaceChannel(input.marketplaceId) ?? input.marketplaceId;
  const mp = getMarketplace(marketplaceId);
  if (!mp) {
    return engineFail("MARKETPLACE_NOT_FOUND", `Marketplace not found: ${input.marketplaceId}`);
  }

  const job: SyncJob = {
    jobId: generateJobId(),
    marketplaceId,
    type: input.type,
    status: "RUNNING",
    startedAt: new Date().toISOString(),
    itemsProcessed: 0,
    createdAt: new Date().toISOString(),
  };
  saveSyncJob(job);

  emitMarketplaceEvent({
    marketplaceId,
    type: "SYNC_STARTED",
    source: "marketplace-engine",
    metadata: { jobId: job.jobId, syncType: input.type, live: false },
  });

  try {
    let processed = 0;
    const listings = listListings(marketplaceId);

    switch (input.type) {
      case "FULL_PRODUCT_SYNC":
      case "INCREMENTAL_PRODUCT_SYNC":
      case "PRICE_SYNC":
      case "STOCK_SYNC": {
        for (const listing of listings) {
          await updateListing(listing.listingId);
          processed += 1;
        }
        break;
      }
      case "ORDER_SYNC": {
        await fetchMarketplaceOrders(marketplaceId);
        processed += 1;
        break;
      }
      case "SHIPMENT_SYNC":
      case "RETURN_SYNC": {
        processed += 1;
        break;
      }
    }

    const completed: SyncJob = {
      ...job,
      status: "COMPLETED",
      completedAt: new Date().toISOString(),
      itemsProcessed: processed,
    };
    saveSyncJob(completed);

    emitMarketplaceEvent({
      marketplaceId,
      type: "SYNC_COMPLETED",
      source: "marketplace-engine",
      metadata: { jobId: job.jobId, itemsProcessed: processed, live: false, published: false },
    });

    return engineOk({ job: completed, live: false, published: false }, "SANDBOX_SYNC_COMPLETED");
  } catch (err) {
    const failed: SyncJob = {
      ...job,
      status: "FAILED",
      completedAt: new Date().toISOString(),
      error: err instanceof Error ? err.message : "SYNC_FAILED",
    };
    saveSyncJob(failed);

    emitMarketplaceEvent({
      marketplaceId,
      type: "SYNC_FAILED",
      source: "marketplace-engine",
      metadata: { jobId: job.jobId, error: failed.error },
    });

    return engineFail("CONNECTOR_ERROR", failed.error ?? "SYNC_FAILED", {
      job: failed,
      live: false,
      published: false,
    });
  }
}

export async function synchronizeMarketplace(input: {
  channel: string;
  type?: SyncJobType;
}): Promise<
  MarketplaceEngineResult<{
    channel: string;
    job: SyncJob;
    channelStatus: ReturnType<typeof getMarketplaceChannelStatus> extends MarketplaceEngineResult<infer T>
      ? T
      : never;
    live: false;
    published: false;
  }>
> {
  const channel = normalizeMarketplaceChannel(input.channel);
  if (!channel) {
    return engineFail("MARKETPLACE_NOT_FOUND", `Unknown marketplace channel: ${input.channel}`);
  }

  const status = getMarketplaceChannelStatus(channel);
  const sync = await runSyncJob({
    marketplaceId: channel,
    type: input.type ?? "FULL_PRODUCT_SYNC",
  });

  if (!sync.ok || !sync.data) {
    return engineFail(sync.code ?? "CONNECTOR_ERROR", sync.error ?? "Synchronization failed");
  }

  return engineOk({
    channel,
    job: sync.data.job,
    channelStatus: status.data!,
    live: false,
    published: false,
  });
}

export async function synchronizeAllMarketplaces(
  type: SyncJobType = "FULL_PRODUCT_SYNC"
): Promise<
  MarketplaceEngineResult<{
    results: Array<{ channel: string; jobId: string; live: false; published: false }>;
    live: false;
    published: false;
  }>
> {
  const results: Array<{ channel: string; jobId: string; live: false; published: false }> = [];
  for (const channel of REQUIRED_MARKETPLACE_CHANNELS) {
    const sync = await synchronizeMarketplace({ channel, type });
    if (!sync.ok || !sync.data) {
      return engineFail(sync.code ?? "CONNECTOR_ERROR", sync.error ?? `Sync failed for ${channel}`);
    }
    results.push({
      channel,
      jobId: sync.data.job.jobId,
      live: false,
      published: false,
    });
  }
  return engineOk({ results, live: false, published: false }, "SANDBOX_SYNC_ALL_COMPLETED");
}

export { getSyncJob, listSyncJobs };
