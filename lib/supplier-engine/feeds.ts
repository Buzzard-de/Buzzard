/**
 * Dry-run supplier stock and price feeds. Fixture/local parsers only.
 */

import { applyFieldMapping } from "./fieldMapping";
import { createConnector } from "./connectors/factory";
import { getSupplier } from "./registry";
import { supplierFail, supplierOk, type SupplierEngineResult } from "./result";
import type { IntegrationType } from "./types";
import { isSupplierNetworkEnabled } from "./network";

export interface SupplierOfferSnapshot {
  supplierId: string;
  sku: string;
  cost: number;
  stock: number;
  source: string;
  ean?: string;
  currency?: string;
}

function skuOf(record: Record<string, unknown>): string {
  return String(
    record.supplierSku || record.supplier_sku || record.article_number || record.sku || record.articleNumber || ""
  );
}

function costOf(record: Record<string, unknown>): number {
  const nested = record.supplier_price as { amount?: number } | undefined;
  const raw = record.supplierPrice ?? record.price_net ?? record.purchase_price ?? nested?.amount ?? record.cost ?? 0;
  return Number(raw) || 0;
}

function stockOf(record: Record<string, unknown>): number {
  return Number(record.stock ?? record.stock_qty ?? 0) || 0;
}

function toOffer(
  supplierId: string,
  record: Record<string, unknown>,
  source: string,
  currency?: string
): SupplierOfferSnapshot | null {
  const mapped = applyFieldMapping(record);
  const sku = skuOf(mapped);
  if (!sku) return null;
  return {
    supplierId,
    sku,
    cost: costOf(mapped),
    stock: stockOf(mapped),
    source,
    ean: mapped.ean ? String(mapped.ean) : undefined,
    currency: currency || (mapped.currency ? String(mapped.currency) : undefined),
  };
}

async function fetchMappedRecords(
  supplierId: string,
  integrationType?: IntegrationType
): Promise<
  | { ok: true; records: Record<string, unknown>[]; source: string; currency: string }
  | { ok: false; code: string; error: string }
> {
  if (isSupplierNetworkEnabled()) {
    return { ok: false, code: "LIVE_SUPPLIER_CALL_BLOCKED", error: "Live supplier network is blocked in this wave" };
  }
  const supplier = getSupplier(supplierId);
  if (!supplier) return { ok: false, code: "UNKNOWN_SUPPLIER", error: "UNKNOWN_SUPPLIER" };
  const type = integrationType ?? supplier.integrationTypes[0] ?? "api";
  const connector = createConnector(supplier, type);
  await connector.connect();
  const fetched = await connector.fetchProducts();
  if (!fetched.ok) {
    return { ok: false, code: fetched.error || "FEED_FETCH_FAILED", error: fetched.error || "FEED_FETCH_FAILED" };
  }
  return {
    ok: true,
    records: fetched.records,
    source: `${type}:dry-run`,
    currency: supplier.currency,
  };
}

export async function fetchSupplierStockFeed(
  supplierId: string,
  options?: { integrationType?: IntegrationType; skus?: string[] }
): Promise<SupplierEngineResult<{ offers: SupplierOfferSnapshot[]; source: string }>> {
  const loaded = await fetchMappedRecords(supplierId, options?.integrationType);
  if (!loaded.ok) return supplierFail(loaded.code, loaded.error);
  const offers = loaded.records
    .map((record) => toOffer(supplierId, record, loaded.source, loaded.currency))
    .filter((row): row is SupplierOfferSnapshot => Boolean(row))
    .filter((row) => !options?.skus?.length || options.skus.includes(row.sku))
    .map((row) => ({ ...row, cost: row.cost }));
  return supplierOk({ offers, source: loaded.source }, "STOCK_FEED_DRY_RUN");
}

export async function fetchSupplierPriceFeed(
  supplierId: string,
  options?: { integrationType?: IntegrationType; skus?: string[] }
): Promise<SupplierEngineResult<{ offers: SupplierOfferSnapshot[]; source: string; chargeable: false }>> {
  const loaded = await fetchMappedRecords(supplierId, options?.integrationType);
  if (!loaded.ok) return supplierFail(loaded.code, loaded.error);
  const offers = loaded.records
    .map((record) => toOffer(supplierId, record, loaded.source, loaded.currency))
    .filter((row): row is SupplierOfferSnapshot => Boolean(row))
    .filter((row) => !options?.skus?.length || options.skus.includes(row.sku));
  return supplierOk({ offers, source: loaded.source, chargeable: false }, "PRICE_FEED_DRY_RUN");
}

export async function fetchSupplierStockAndPriceFeeds(
  supplierId: string,
  options?: { integrationType?: IntegrationType; skus?: string[] }
): Promise<
  SupplierEngineResult<{
    stock: SupplierOfferSnapshot[];
    prices: SupplierOfferSnapshot[];
    source: string;
    chargeable: false;
  }>
> {
  const stock = await fetchSupplierStockFeed(supplierId, options);
  if (!stock.ok || !stock.data) return supplierFail(stock.code || "STOCK_FEED_FAILED", stock.error);
  const prices = await fetchSupplierPriceFeed(supplierId, options);
  if (!prices.ok || !prices.data) return supplierFail(prices.code || "PRICE_FEED_FAILED", prices.error);
  return supplierOk(
    {
      stock: stock.data.offers,
      prices: prices.data.offers,
      source: stock.data.source,
      chargeable: false,
    },
    "STOCK_PRICE_FEED_DRY_RUN"
  );
}
