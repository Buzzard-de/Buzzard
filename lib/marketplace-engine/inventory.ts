import { getStockRecord } from "@/lib/inventory-engine";
import { calculateSaleableQuantity } from "@/lib/inventory-engine/stock";
import { getStockPolicy } from "./registry";
import { engineOk } from "./result";
import type { ListingStatus, MarketplaceEngineResult } from "./types";

export interface MarketplaceStockResult {
  saleableQuantity: number;
  publishedQuantity: number;
  listingStatus: ListingStatus;
  live: false;
  published: false;
}

export function getMarketplaceStock(input: {
  productId: string;
  supplierId: string;
  supplierOfferId: string;
  marketplaceId: string;
}): MarketplaceStockResult {
  const record = getStockRecord(input.productId, input.supplierId, input.supplierOfferId);
  if (!record) {
    return {
      saleableQuantity: 0,
      publishedQuantity: 0,
      listingStatus: "OUT_OF_STOCK",
      live: false,
      published: false,
    };
  }

  const saleable = calculateSaleableQuantity({
    availableQuantity: record.quantity,
    stockBuffer: record.stockBuffer ?? { type: "absolute", value: 0 },
    reservedQuantity: record.reservedQuantity ?? 0,
    isStale: record.stockStatus === "STALE",
    manuallyDiscontinued: record.manuallyDiscontinued,
    stockStatus: record.stockStatus,
  });

  const policy = getStockPolicy(input.marketplaceId);
  let sandboxQuantity = saleable;

  if (policy.stockBuffer != null) {
    sandboxQuantity = Math.max(0, sandboxQuantity - policy.stockBuffer);
  }
  if (policy.maxPublishedQuantity != null) {
    sandboxQuantity = Math.min(sandboxQuantity, policy.maxPublishedQuantity);
  }
  if (policy.minPublishedQuantity != null && sandboxQuantity > 0) {
    sandboxQuantity = Math.max(sandboxQuantity, policy.minPublishedQuantity);
  }

  const listingStatus: ListingStatus = sandboxQuantity <= 0 ? "OUT_OF_STOCK" : "READY";

  return {
    saleableQuantity: saleable,
    publishedQuantity: 0,
    listingStatus,
    live: false,
    published: false,
  };
}

export function syncSandboxStock(input: {
  channel: string;
  sku: string;
  quantity: number;
}): MarketplaceEngineResult<{
  channel: string;
  sku: string;
  quantity: number;
  live: false;
  published: false;
}> {
  return engineOk({
    channel: input.channel,
    sku: input.sku,
    quantity: Math.max(0, input.quantity),
    live: false,
    published: false,
  });
}
