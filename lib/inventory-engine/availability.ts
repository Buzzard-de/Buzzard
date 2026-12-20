import { getProduct, getProductByEan, getProductBySku } from "@/lib/product-engine";
import { computeChannelAvailability } from "./channel";
import { inventoryFail, inventoryOk, type InventoryEngineResult } from "./contract";
import { computeMarketAvailability } from "./market";
import { getStockRecord, listStockRecords, upsertStockRecord } from "./registry";
import { attachReservedQuantity } from "./reservation";
import type { InventoryChannel, StockStatus, SupplierStockRecord } from "./types";

export interface StockAvailabilityQuery {
  productId?: string;
  sku?: string;
  ean?: string;
  supplierId?: string;
  supplierOfferId?: string;
  marketId?: string;
  channel?: InventoryChannel;
  quantity?: number;
}

export interface StockAvailabilityOffer {
  productId: string;
  supplierId: string;
  supplierOfferId: string;
  supplierSku: string;
  quantity: number;
  availableQuantity: number;
  saleableQuantity: number;
  reservedQuantity: number;
  stockStatus: StockStatus;
  isStale: boolean;
  saleable: boolean;
  marketAvailable?: boolean;
  channelAvailable?: boolean;
  reason?: string;
}

export interface StockAvailabilitySnapshot {
  productId?: string;
  sku?: string;
  ean?: string;
  requestedQuantity: number;
  saleableQuantity: number;
  available: boolean;
  offers: StockAvailabilityOffer[];
}

function resolveProductId(query: StockAvailabilityQuery): string | undefined {
  if (query.productId?.trim()) return query.productId.trim();
  if (query.sku?.trim()) {
    const bySku = getProductBySku(query.sku.trim());
    if (bySku) return bySku.productId;
    const bySupplierSku = listStockRecords().find((r) => r.supplierSku === query.sku?.trim());
    if (bySupplierSku) return bySupplierSku.productId;
  }
  if (query.ean?.trim()) {
    const byEan = getProductByEan(query.ean.trim());
    if (byEan) return byEan.productId;
    const byRecordEan = listStockRecords().find((r) => r.ean === query.ean?.trim());
    if (byRecordEan) return byRecordEan.productId;
  }
  return undefined;
}

function liveRecord(record: SupplierStockRecord): SupplierStockRecord {
  const updated = attachReservedQuantity(record);
  upsertStockRecord(updated);
  return updated;
}

function toOffer(
  record: SupplierStockRecord,
  query: StockAvailabilityQuery
): StockAvailabilityOffer {
  const marketId = query.marketId ?? "DE";
  const market = query.marketId ? computeMarketAvailability(record, marketId) : undefined;
  const channel = query.channel
    ? computeChannelAvailability(record, query.channel, marketId)
    : undefined;

  let saleable = record.saleableQuantity > 0 && !record.manuallyPaused && !record.manuallyDiscontinued;
  let reason: string | undefined;
  if (record.manuallyPaused) {
    saleable = false;
    reason = "OFFER_PAUSED";
  } else if (record.manuallyDiscontinued || record.stockStatus === "DISCONTINUED") {
    saleable = false;
    reason = "DISCONTINUED";
  } else if (record.isStale && record.stalePolicy === "BLOCK_SALE") {
    saleable = false;
    reason = "STALE_STOCK";
  } else if (record.saleableQuantity <= 0) {
    saleable = false;
    reason = "NO_SALEABLE_STOCK";
  }
  if (market && !market.available) {
    saleable = false;
    reason = market.reason ?? market.status;
  }
  if (channel && !channel.available) {
    saleable = false;
    reason = channel.reason ?? channel.status;
  }

  return {
    productId: record.productId,
    supplierId: record.supplierId,
    supplierOfferId: record.supplierOfferId,
    supplierSku: record.supplierSku,
    quantity: record.quantity,
    availableQuantity: record.availableQuantity,
    saleableQuantity: record.saleableQuantity,
    reservedQuantity: record.reservedQuantity,
    stockStatus: record.stockStatus,
    isStale: record.isStale,
    saleable,
    marketAvailable: market?.available,
    channelAvailable: channel?.available,
    reason,
  };
}

export function getStockAvailability(
  query: StockAvailabilityQuery
): InventoryEngineResult<StockAvailabilitySnapshot> {
  const requestedQuantity = query.quantity ?? 1;
  if (!Number.isInteger(requestedQuantity) || requestedQuantity <= 0) {
    return inventoryFail("INVALID_QUANTITY", "Availability quantity must be a positive integer.");
  }

  if (query.productId && query.supplierId && query.supplierOfferId) {
    const record = getStockRecord(query.productId, query.supplierId, query.supplierOfferId);
    if (!record) {
      return inventoryFail("STOCK_RECORD_NOT_FOUND", "No local stock record for the requested offer.");
    }
    const offer = toOffer(liveRecord(record), query);
    const snapshot: StockAvailabilitySnapshot = {
      productId: record.productId,
      sku: record.supplierSku,
      ean: record.ean,
      requestedQuantity,
      saleableQuantity: offer.saleable ? offer.saleableQuantity : 0,
      available: offer.saleable && offer.saleableQuantity >= requestedQuantity,
      offers: [offer],
    };
    return inventoryOk(snapshot, snapshot.available ? "AVAILABLE" : "UNAVAILABLE");
  }

  const productId = resolveProductId(query);
  if (!productId) {
    return inventoryFail("PRODUCT_ID_MISSING", "Provide productId, sku, or ean to read stock availability.");
  }

  const product = getProduct(productId);
  const records = listStockRecords({
    productId,
    supplierId: query.supplierId,
  }).map(liveRecord);

  const offers = records.map((record) => toOffer(record, query));
  const saleableQuantity = offers
    .filter((offer) => offer.saleable)
    .reduce((sum, offer) => sum + offer.saleableQuantity, 0);

  const snapshot: StockAvailabilitySnapshot = {
    productId,
    sku: query.sku ?? product?.sku,
    ean: query.ean ?? product?.ean ?? product?.gtin,
    requestedQuantity,
    saleableQuantity,
    available: saleableQuantity >= requestedQuantity,
    offers,
  };

  return inventoryOk(snapshot, snapshot.available ? "AVAILABLE" : "UNAVAILABLE");
}

export function isStockAvailable(query: StockAvailabilityQuery): boolean {
  const result = getStockAvailability(query);
  return Boolean(result.ok && result.data?.available);
}
