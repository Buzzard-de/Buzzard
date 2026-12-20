/**
 * Local/dry-run completion facade for unfinished supplier behaviors.
 * Every public function returns live:false and dryRun:true. No real purchase.
 */

import { ApiSupplierConnector } from "./connectors/api";
import { CsvSupplierConnector, parseCsvFeed } from "./connectors/csv";
import { ManualSupplierConnector } from "./connectors/manual";
import { XmlSupplierConnector } from "./connectors/xml";
import { parseLocalCsvFeed, parseLocalJsonFeed, parseLocalXmlFeed } from "./localParsers";
import { getSupplier, getSupplierOrThrow } from "./registry";
import {
  LIVE_SUPPLIER_CALL_BLOCKED,
  REAL_PURCHASE_BLOCKED,
  STOCK_BUY_BLOCKED,
  supplierFail,
  supplierOk,
  type SupplierEngineResult,
} from "./result";
import { selectBestSupplierForOrder } from "./selection";
import { isSupplierNetworkEnabled, isSupplierOrderNetworkEnabled } from "./network";
import { discoverLocalSuppliers, discoverSupplierById, type SupplierDiscoveryQuery } from "./discovery";
import {
  fetchSupplierPriceFeed,
  fetchSupplierStockAndPriceFeeds,
  fetchSupplierStockFeed,
  type SupplierOfferSnapshot,
} from "./feeds";
import {
  applySupplierCredit,
  getSupplierCreditAccount,
  getSupplierCreditBalance,
  listSupplierCreditEntries,
  openSupplierCreditAccount,
  recordSupplierCreditNote,
} from "./credit";
import type { IntegrationType } from "./types";
import type { ProductEngineProduct } from "@/lib/product-engine/types";
import { getProduct } from "@/lib/product-engine";

export type { SupplierEngineResult } from "./result";
export type { SupplierOfferSnapshot } from "./feeds";
export type { DiscoveredSupplier, SupplierDiscoveryQuery } from "./discovery";
export type { SupplierCreditAccount, SupplierCreditEntry } from "./credit";

function networkBlocked(): boolean {
  return isSupplierNetworkEnabled() || isSupplierOrderNetworkEnabled();
}

export async function runSupplierApiAdapterDryRun(
  supplierId: string,
  operation: "products" | "stock" | "prices" = "products"
): Promise<SupplierEngineResult<{ records: Record<string, unknown>[]; operation: string; source: "api" }>> {
  if (networkBlocked()) {
    return supplierFail(LIVE_SUPPLIER_CALL_BLOCKED, "Live supplier API calls are blocked");
  }
  const supplier = getSupplier(supplierId);
  if (!supplier) return supplierFail("UNKNOWN_SUPPLIER");
  const connector = new ApiSupplierConnector(supplier, { environment: "MOCK" });
  const connected = await connector.connect();
  if (!connected.ok) return supplierFail("API_CONNECT_FAILED", connected.message);

  const fetched =
    operation === "stock"
      ? await connector.fetchStock()
      : operation === "prices"
        ? await connector.fetchPrices()
        : await connector.fetchProducts();

  if (!fetched.ok) return supplierFail(fetched.error || "API_FETCH_FAILED", fetched.error);
  return supplierOk(
    { records: fetched.records, operation, source: "api" },
    "API_ADAPTER_DRY_RUN"
  );
}

export function parseSupplierXmlLocal(xml: string): SupplierEngineResult<{ records: Record<string, unknown>[] }> {
  const parsed = parseLocalXmlFeed(xml);
  if (!parsed.ok) return supplierFail(parsed.code || "MALFORMED_XML", parsed.error);
  return supplierOk({ records: parsed.records }, "XML_PARSED_LOCAL");
}

export function parseSupplierCsvLocal(csv: string): SupplierEngineResult<{ records: Record<string, unknown>[] }> {
  const parsed = parseLocalCsvFeed(csv);
  if (!parsed.ok) return supplierFail(parsed.code || "MALFORMED_CSV", parsed.error);
  return supplierOk({ records: parsed.records }, "CSV_PARSED_LOCAL");
}

export function parseSupplierJsonLocal(body: string): SupplierEngineResult<{ records: Record<string, unknown>[] }> {
  const parsed = parseLocalJsonFeed(body);
  if (!parsed.ok) return supplierFail(parsed.code || "MALFORMED_JSON", parsed.error);
  return supplierOk({ records: parsed.records }, "JSON_PARSED_LOCAL");
}

export async function ingestSupplierXmlLocal(
  supplierId: string,
  xml?: string
): Promise<SupplierEngineResult<{ records: Record<string, unknown>[]; source: "xml" }>> {
  if (networkBlocked()) return supplierFail(LIVE_SUPPLIER_CALL_BLOCKED);
  const supplier = getSupplier(supplierId);
  if (!supplier) return supplierFail("UNKNOWN_SUPPLIER");
  const connector = new XmlSupplierConnector(supplier, {}, xml);
  const fetched = await connector.fetchProducts();
  if (!fetched.ok) return supplierFail(fetched.error || "MALFORMED_XML", fetched.error);
  return supplierOk({ records: fetched.records, source: "xml" }, "XML_INGEST_DRY_RUN");
}

export async function ingestSupplierCsvLocal(
  supplierId: string,
  csv?: string
): Promise<SupplierEngineResult<{ records: Record<string, unknown>[]; source: "csv" }>> {
  if (networkBlocked()) return supplierFail(LIVE_SUPPLIER_CALL_BLOCKED);
  const supplier = getSupplier(supplierId);
  if (!supplier) return supplierFail("UNKNOWN_SUPPLIER");
  const connector = new CsvSupplierConnector(supplier, {}, csv);
  const fetched = await connector.fetchProducts();
  if (!fetched.ok) return supplierFail(fetched.error || "CSV_FETCH_FAILED", fetched.error);
  return supplierOk({ records: fetched.records, source: "csv" }, "CSV_INGEST_DRY_RUN");
}

export async function ingestSupplierManualLocal(
  supplierId: string,
  records: Record<string, unknown>[]
): Promise<SupplierEngineResult<{ records: Record<string, unknown>[]; source: "manual" }>> {
  const supplier = getSupplier(supplierId);
  if (!supplier) return supplierFail("UNKNOWN_SUPPLIER");
  const connector = new ManualSupplierConnector(supplier);
  connector.setManualRecords(records);
  const fetched = await connector.fetchProducts();
  return supplierOk({ records: fetched.records, source: "manual" }, "MANUAL_INGEST_DRY_RUN");
}

export function discoverSuppliers(query?: SupplierDiscoveryQuery) {
  return discoverLocalSuppliers(query);
}

export function discoverSupplier(supplierId: string) {
  return discoverSupplierById(supplierId);
}

export function selectSupplierForOffer(input: {
  productId?: string;
  product?: ProductEngineProduct;
  countryCode?: string;
  sku?: string;
}): SupplierEngineResult<{
  supplierId: string;
  sku: string;
  cost: number;
  stock: number;
  source: string;
  score: number;
  reasons: string[];
}> {
  const product = input.product || (input.productId ? getProduct(input.productId) : undefined);
  if (!product) return supplierFail("PRODUCT_NOT_FOUND");
  const selected = selectBestSupplierForOrder(product, { countryCode: input.countryCode });
  if (!selected) return supplierFail("NO_SELECTABLE_SUPPLIER");
  return supplierOk(
    {
      supplierId: selected.offer.supplierId,
      sku: input.sku || selected.offer.supplierSku || product.sku,
      cost: selected.offer.supplierPrice,
      stock: selected.offer.stock,
      source: "selection:dry-run",
      score: selected.score,
      reasons: selected.reasons,
    },
    "SUPPLIER_SELECTED_DRY_RUN"
  );
}

export function selectSupplierFromOffers(
  offers: SupplierOfferSnapshot[],
  options?: { preferInStock?: boolean }
): SupplierEngineResult<SupplierOfferSnapshot> {
  const eligible = offers.filter((offer) => (options?.preferInStock === false ? true : offer.stock > 0) && offer.cost >= 0);
  if (!eligible.length) return supplierFail("NO_SELECTABLE_SUPPLIER");
  const ranked = [...eligible].sort((a, b) => {
    if (b.stock !== a.stock && (a.stock <= 0 || b.stock <= 0)) return b.stock - a.stock;
    if (a.cost !== b.cost) return a.cost - b.cost;
    return b.stock - a.stock;
  });
  return supplierOk(ranked[0], "SUPPLIER_SELECTED_DRY_RUN");
}

export async function readSupplierStockFeed(
  supplierId: string,
  options?: { integrationType?: IntegrationType; skus?: string[] }
) {
  return fetchSupplierStockFeed(supplierId, options);
}

export async function readSupplierPriceFeed(
  supplierId: string,
  options?: { integrationType?: IntegrationType; skus?: string[] }
) {
  return fetchSupplierPriceFeed(supplierId, options);
}

export async function readSupplierStockAndPriceFeeds(
  supplierId: string,
  options?: { integrationType?: IntegrationType; skus?: string[] }
) {
  return fetchSupplierStockAndPriceFeeds(supplierId, options);
}

export function trackSupplierCredit(supplierId: string) {
  const existing = getSupplierCreditAccount(supplierId);
  if (existing.ok) return existing;
  return openSupplierCreditAccount(supplierId, { limit: 0 });
}

export {
  openSupplierCreditAccount,
  getSupplierCreditAccount,
  getSupplierCreditBalance,
  recordSupplierCreditNote,
  applySupplierCredit,
  listSupplierCreditEntries,
};

export function requestSupplierStockBuy(_input?: {
  supplierId?: string;
  sku?: string;
  quantity?: number;
}): SupplierEngineResult<{ purchased: false; stockBuy: "BLOCKED" }> {
  return supplierFail(STOCK_BUY_BLOCKED, "STOCK_BUY remains BLOCKED", {
    purchased: false,
    stockBuy: "BLOCKED",
  });
}

export function purchaseFromSupplier(_input?: {
  supplierId?: string;
  orderId?: string;
}): SupplierEngineResult<{ purchased: false; realMoneyMovement: false }> {
  return supplierFail(REAL_PURCHASE_BLOCKED, "No real supplier purchase in this wave", {
    purchased: false,
    realMoneyMovement: false,
  });
}

export function getSupplierEngineSafetyState(): SupplierEngineResult<{
  live: false;
  dryRun: true;
  salesEnabled: boolean;
  stockBuy: "BLOCKED";
  networkEnabled: boolean;
  orderNetworkEnabled: boolean;
}> {
  return supplierOk({
    live: false,
    dryRun: true,
    salesEnabled: process.env.BUZZARD_SALES_ENABLED === "1",
    stockBuy: "BLOCKED",
    networkEnabled: isSupplierNetworkEnabled(),
    orderNetworkEnabled: isSupplierOrderNetworkEnabled(),
  });
}

/** Keep existing CSV helper reachable from the completion surface. */
export { parseCsvFeed, getSupplierOrThrow };
