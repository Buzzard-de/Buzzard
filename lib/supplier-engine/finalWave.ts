/**
 * G05 final-wave local integration facade.
 * Dry-run only. No live supplier call, no purchase, STOCK_BUY blocked.
 */

import {
  addSupplierOffer,
  createSupplierOffer,
  getProduct,
  updateProductSupplierOffer,
  upsertRegistryProduct,
} from "@/lib/product-engine";
import { classifySupplierError } from "./errors";
import {
  applySupplierCredit,
  getSupplierCreditAccount,
  listSupplierCreditEntries,
  openSupplierCreditAccount,
  recordSupplierCreditNote,
} from "./credit";
import { hasConfiguredCredentials, resolveCredentials } from "./credentials";
import { discoverLocalSuppliers, discoverSupplierById } from "./discovery";
import {
  fetchSupplierPriceFeed,
  fetchSupplierStockAndPriceFeeds,
  fetchSupplierStockFeed,
  type SupplierOfferSnapshot,
} from "./feeds";
import {
  ingestSupplierCsvLocal,
  ingestSupplierManualLocal,
  ingestSupplierXmlLocal,
  parseSupplierCsvLocal,
  parseSupplierXmlLocal,
  runSupplierApiAdapterDryRun,
  selectSupplierForOffer,
  selectSupplierFromOffers,
} from "./completion";
import {
  closeG05IsolatedStore,
  listG05Errors,
  listG05Offers,
  openG05IsolatedStore,
  persistG05CreditAccount,
  persistG05CreditEntry,
  persistG05Error,
  persistG05Feed,
  persistG05Offers,
  persistG05SyncJob,
  resetG05IsolatedStore,
} from "./isolatedPersistence";
import { isSupplierNetworkEnabled, isSupplierOrderNetworkEnabled } from "./network";
import { getSupplier } from "./registry";
import {
  EXTERNAL_ACCESS_REQUIRED,
  LIVE_SUPPLIER_CALL_BLOCKED,
  REAL_PURCHASE_BLOCKED,
  STOCK_BUY_BLOCKED,
  supplierFail,
  supplierOk,
  type SupplierEngineResult,
} from "./result";
import {
  resolveSupplierInventoryIdentity,
  resolveSupplierOrderIdentity,
  resolveSupplierProductIdentity,
} from "./bridges";
import type { IntegrationType } from "./types";

export {
  resolveSupplierProductIdentity,
  resolveSupplierInventoryIdentity,
  resolveSupplierOrderIdentity,
};
export {
  openG05IsolatedStore,
  closeG05IsolatedStore,
  resetG05IsolatedStore,
  listG05Offers,
  listG05Errors,
};

let errorSeq = 0;

function networkBlocked(): boolean {
  return isSupplierNetworkEnabled() || isSupplierOrderNetworkEnabled();
}

function credentialsPresent(supplierId: string): boolean {
  const supplier = getSupplier(supplierId);
  if (hasConfiguredCredentials(supplierId)) return true;
  const secretsRef = supplier?.secretsRef || supplier?.connectorProfile?.secretsRef;
  if (!secretsRef) return false;
  return Boolean(resolveCredentials(secretsRef));
}

export function recordSupplierEngineError(input: {
  supplierId?: string;
  code?: string;
  message?: string;
  httpStatus?: number;
}): SupplierEngineResult<{
  classified: ReturnType<typeof classifySupplierError>;
  persisted: boolean;
}> {
  const classified = classifySupplierError({
    code: input.code,
    message: input.message,
    httpStatus: input.httpStatus,
  });
  errorSeq += 1;
  const persisted = persistG05Error({
    errorId: `G05-ERR-${errorSeq}`,
    supplierId: input.supplierId,
    code: classified.code,
    message: classified.message,
    retryable: classified.retryable,
  });
  return supplierOk({ classified, persisted }, "SUPPLIER_ERROR_RECORDED");
}

export function listSupplierEngineErrors(limit = 50) {
  return supplierOk({ errors: listG05Errors(limit), live: false as const }, "SUPPLIER_ERRORS_LISTED");
}

export function probeSupplierApiAccess(supplierId: string): SupplierEngineResult<{
  supplierId: string;
  adapter: "api";
  dryRunAvailable: true;
  credentialsConfigured: boolean;
  accessStatus: "DRY_RUN" | "EXTERNAL ACCESS REQUIRED";
  live: false;
  networkEnabled: boolean;
}> {
  const supplier = getSupplier(supplierId);
  if (!supplier) return supplierFail("UNKNOWN_SUPPLIER");
  const credentialsConfigured = credentialsPresent(supplierId);
  return supplierOk(
    {
      supplierId,
      adapter: "api",
      dryRunAvailable: true,
      credentialsConfigured,
      accessStatus: credentialsConfigured ? "DRY_RUN" : "EXTERNAL ACCESS REQUIRED",
      live: false,
      networkEnabled: isSupplierNetworkEnabled(),
    },
    credentialsConfigured ? "API_ADAPTER_DRY_RUN" : EXTERNAL_ACCESS_REQUIRED
  );
}

export async function requestLiveSupplierCall(input?: {
  supplierId?: string;
  operation?: string;
}): Promise<
  SupplierEngineResult<{
    liveCall: false;
    accessStatus: "EXTERNAL ACCESS REQUIRED" | "LIVE_SUPPLIER_CALL_BLOCKED";
    purchased: false;
  }>
> {
  const supplierId = input?.supplierId || "";
  if (supplierId && !getSupplier(supplierId)) {
    return supplierFail("UNKNOWN_SUPPLIER");
  }
  if (!supplierId || !credentialsPresent(supplierId)) {
    recordSupplierEngineError({
      supplierId: supplierId || undefined,
      code: "AUTH_FAILED",
      message: EXTERNAL_ACCESS_REQUIRED,
    });
    return supplierFail(EXTERNAL_ACCESS_REQUIRED, "Missing supplier credentials", {
      liveCall: false,
      accessStatus: "EXTERNAL ACCESS REQUIRED",
      purchased: false,
    });
  }
  return supplierFail(LIVE_SUPPLIER_CALL_BLOCKED, "Live supplier calls stay blocked in this wave", {
    liveCall: false,
    accessStatus: "LIVE_SUPPLIER_CALL_BLOCKED",
    purchased: false,
  });
}

export async function runFinalWaveApiAdapter(
  supplierId: string,
  operation: "products" | "stock" | "prices" = "products"
): Promise<SupplierEngineResult<{ records: Record<string, unknown>[] }> & { accessStatus?: string }> {
  if (networkBlocked()) {
    return supplierFail(LIVE_SUPPLIER_CALL_BLOCKED, "Live supplier API calls are blocked");
  }
  const access = probeSupplierApiAccess(supplierId);
  const result = await runSupplierApiAdapterDryRun(supplierId, operation);
  if (result.ok && result.data) {
    persistG05Feed({
      feedId: `api-${supplierId}-${operation}-${Date.now()}`,
      supplierId,
      format: "api",
      source: "api:dry-run",
      records: result.data.records,
    });
  }
  return {
    ...result,
    accessStatus: access.data?.accessStatus || "EXTERNAL ACCESS REQUIRED",
    live: false as const,
    dryRun: true as const,
  };
}

export async function ingestFinalWaveXml(supplierId: string, xml?: string) {
  if (xml) {
    const parsed = parseSupplierXmlLocal(xml);
    if (!parsed.ok) {
      recordSupplierEngineError({ supplierId, code: parsed.code, message: parsed.error });
      return parsed;
    }
  }
  const result = await ingestSupplierXmlLocal(supplierId, xml);
  if (!result.ok) {
    recordSupplierEngineError({ supplierId, code: result.code, message: result.error });
    return result;
  }
  persistG05Feed({
    feedId: `xml-${supplierId}-${Date.now()}`,
    supplierId,
    format: "xml",
    source: "xml:dry-run",
    records: result.data?.records || [],
  });
  return result;
}

export async function ingestFinalWaveCsv(
  supplierId: string,
  csv?: string
): Promise<SupplierEngineResult<{ records: Record<string, unknown>[]; source?: "csv" }>> {
  if (csv) {
    const parsed = parseSupplierCsvLocal(csv);
    if (!parsed.ok) {
      recordSupplierEngineError({ supplierId, code: parsed.code, message: parsed.error });
      return parsed;
    }
  }
  const result = await ingestSupplierCsvLocal(supplierId, csv);
  if (!result.ok) {
    recordSupplierEngineError({ supplierId, code: result.code, message: result.error });
    return result;
  }
  persistG05Feed({
    feedId: `csv-${supplierId}-${Date.now()}`,
    supplierId,
    format: "csv",
    source: "csv:dry-run",
    records: result.data?.records || [],
  });
  return result;
}

export async function ingestFinalWaveManual(
  supplierId: string,
  records: Record<string, unknown>[]
): Promise<SupplierEngineResult<{ records: Record<string, unknown>[]; source?: "manual" }>> {
  if (!Array.isArray(records) || !records.length) {
    recordSupplierEngineError({ supplierId, code: "VALIDATION_FAILED", message: "MANUAL_RECORDS_REQUIRED" });
    return supplierFail("MANUAL_RECORDS_REQUIRED");
  }
  const result = await ingestSupplierManualLocal(supplierId, records);
  persistG05Feed({
    feedId: `manual-${supplierId}-${Date.now()}`,
    supplierId,
    format: "manual",
    source: "manual:dry-run",
    records: result.data?.records || [],
  });
  return result;
}

function persistOffersWithIdentity(offers: SupplierOfferSnapshot[]): Array<SupplierOfferSnapshot & { productId?: string }> {
  const enriched = offers.map((offer) => {
    const identity = resolveSupplierProductIdentity({
      sku: offer.sku,
      ean: offer.ean,
      supplierId: offer.supplierId,
      supplierSku: offer.sku,
    });
    return { ...offer, productId: identity.data?.productId };
  });
  persistG05Offers(enriched);
  return enriched;
}

export async function syncSupplierPricesLocal(input: {
  supplierId: string;
  integrationType?: IntegrationType;
  skus?: string[];
  applyToProductEngine?: boolean;
}): Promise<
  SupplierEngineResult<{
    offers: Array<SupplierOfferSnapshot & { productId?: string; applied: boolean }>;
    chargeable: false;
    purchased: false;
    persisted: boolean;
  }>
> {
  if (networkBlocked()) return supplierFail(LIVE_SUPPLIER_CALL_BLOCKED);
  const feed = await fetchSupplierPriceFeed(input.supplierId, {
    integrationType: input.integrationType,
    skus: input.skus,
  });
  if (!feed.ok || !feed.data) {
    recordSupplierEngineError({ supplierId: input.supplierId, code: feed.code, message: feed.error });
    return supplierFail(feed.code || "PRICE_SYNC_FAILED", feed.error);
  }

  const apply = input.applyToProductEngine !== false;
  const offers = persistOffersWithIdentity(feed.data.offers).map((offer) => {
    let applied = false;
    if (apply && offer.productId) {
      const product = getProduct(offer.productId);
      if (product) {
        const hasOffer = product.supplierOffers.some(
          (row) => row.supplierId === offer.supplierId && row.supplierSku === offer.sku
        );
        if (!hasOffer) {
          upsertRegistryProduct(
            addSupplierOffer(
              product,
              createSupplierOffer({
                supplierId: offer.supplierId,
                supplierSku: offer.sku,
                supplierEan: offer.ean,
                supplierPrice: offer.cost,
                currency: offer.currency || "EUR",
                stock: offer.stock,
                source: "g05-final-dry-run",
                sourceType: "API",
              })
            )
          );
        }
        const updated = updateProductSupplierOffer(offer.productId, offer.supplierId, {
          supplierPrice: offer.cost,
          currency: offer.currency,
        });
        applied = Boolean(updated);
      }
    }
    return { ...offer, applied };
  });

  persistG05SyncJob({
    jobId: `price-${input.supplierId}-${Date.now()}`,
    supplierId: input.supplierId,
    jobType: "PRICE_ONLY",
    status: "DRY_RUN",
    payload: { count: offers.length, chargeable: false },
  });

  return supplierOk(
    {
      offers,
      chargeable: false,
      purchased: false,
      persisted: true,
    },
    "PRICE_SYNC_DRY_RUN"
  );
}

function labelSupplierStockSnapshot(
  offer: SupplierOfferSnapshot
): SupplierOfferSnapshot & {
  sellable: false;
  snapshotKind: "supplier";
  dryRun: true;
} {
  const source = String(offer.source || "dry-run");
  const labeledSource = source.includes("supplier-snapshot")
    ? source
    : `${source}:supplier-snapshot`;
  return {
    ...offer,
    source: labeledSource,
    sellable: false,
    snapshotKind: "supplier",
    dryRun: true,
  };
}

export async function syncSupplierStockLocalDryRun(input: {
  supplierId: string;
  integrationType?: IntegrationType;
  skus?: string[];
  applyToInventoryEngine?: boolean;
}): Promise<
  SupplierEngineResult<{
    offers: Array<
      SupplierOfferSnapshot & {
        productId?: string;
        applied: boolean;
        sellable: false;
        snapshotKind: "supplier";
        dryRun: true;
      }
    >;
    purchased: false;
    stockBuy: "BLOCKED";
    persisted: boolean;
    sellable: false;
    snapshotKind: "supplier";
  }>
> {
  if (networkBlocked()) return supplierFail(LIVE_SUPPLIER_CALL_BLOCKED);
  const feed = await fetchSupplierStockFeed(input.supplierId, {
    integrationType: input.integrationType,
    skus: input.skus,
  });
  if (!feed.ok || !feed.data) {
    recordSupplierEngineError({ supplierId: input.supplierId, code: feed.code, message: feed.error });
    return supplierFail(feed.code || "STOCK_SYNC_FAILED", feed.error);
  }

  // Read-only supplier quantity intake. Dry-run snapshots stay in the G05
  // isolated store and are never written as Buzzard sellable stock.
  void input.applyToInventoryEngine;
  const enriched = persistOffersWithIdentity(feed.data.offers.map(labelSupplierStockSnapshot));
  const offers = enriched.map((offer) => ({
    ...labelSupplierStockSnapshot(offer),
    productId: offer.productId,
    applied: false,
  }));

  persistG05SyncJob({
    jobId: `stock-${input.supplierId}-${Date.now()}`,
    supplierId: input.supplierId,
    jobType: "STOCK_ONLY",
    status: "DRY_RUN",
    payload: {
      count: offers.length,
      purchased: false,
      stockBuy: "BLOCKED",
      sellable: false,
      snapshotKind: "supplier",
    },
  });

  return supplierOk(
    {
      offers,
      purchased: false,
      stockBuy: "BLOCKED",
      persisted: true,
      sellable: false,
      snapshotKind: "supplier",
    },
    "STOCK_SYNC_DRY_RUN"
  );
}

export async function syncSupplierStockAndPriceLocal(input: {
  supplierId: string;
  integrationType?: IntegrationType;
}) {
  const both = await fetchSupplierStockAndPriceFeeds(input.supplierId, {
    integrationType: input.integrationType,
  });
  if (!both.ok) return both;
  const prices = await syncSupplierPricesLocal(input);
  const stock = await syncSupplierStockLocalDryRun(input);
  if (!prices.ok) return prices;
  if (!stock.ok) return stock;
  return supplierOk(
    {
      prices: prices.data,
      stock: stock.data,
      chargeable: false as const,
      purchased: false as const,
      stockBuy: "BLOCKED" as const,
    },
    "STOCK_PRICE_SYNC_DRY_RUN"
  );
}

export function persistTrackedCredit(supplierId: string) {
  const account = getSupplierCreditAccount(supplierId);
  if (!account.ok || !account.data) {
    const opened = openSupplierCreditAccount(supplierId, { limit: 0 });
    if (opened.ok && opened.data) persistG05CreditAccount(opened.data);
    return opened;
  }
  persistG05CreditAccount(account.data);
  const entries = listSupplierCreditEntries(supplierId);
  for (const entry of entries.data || []) persistG05CreditEntry(entry);
  return account;
}

export function openPersistedCreditAccount(supplierId: string, options?: { limit?: number; currency?: string }) {
  const opened = openSupplierCreditAccount(supplierId, options);
  if (opened.ok && opened.data) {
    persistG05CreditAccount(opened.data);
    const entries = listSupplierCreditEntries(supplierId);
    for (const entry of entries.data || []) persistG05CreditEntry(entry);
  }
  return opened;
}

export function applyPersistedSupplierCredit(input: {
  supplierId: string;
  amount: number;
  orderId?: string;
  sku?: string;
}) {
  if (input.orderId) {
    const order = resolveSupplierOrderIdentity({ orderId: input.orderId, supplierId: input.supplierId });
    if (order.data?.found === false && order.code === "ORDER_NOT_FOUND") {
      recordSupplierEngineError({
        supplierId: input.supplierId,
        code: "NOT_FOUND",
        message: "ORDER_NOT_FOUND",
      });
    }
  }
  const applied = applySupplierCredit(input);
  if (applied.ok && applied.data) {
    persistG05CreditAccount(applied.data.account);
    persistG05CreditEntry(applied.data.entry);
  } else {
    recordSupplierEngineError({ supplierId: input.supplierId, code: applied.code, message: applied.error });
  }
  return applied;
}

export function recordPersistedCreditNote(input: {
  supplierId: string;
  amount: number;
  orderId?: string;
  sku?: string;
  reason?: string;
}) {
  const note = recordSupplierCreditNote(input);
  if (note.ok && note.data) {
    persistG05CreditAccount(note.data.account);
    persistG05CreditEntry(note.data.entry);
  }
  return note;
}

export function discoverFinalWaveSuppliers(query?: Parameters<typeof discoverLocalSuppliers>[0]) {
  return discoverLocalSuppliers(query);
}

export function discoverFinalWaveSupplier(supplierId: string) {
  return discoverSupplierById(supplierId);
}

export function selectFinalWaveSupplier(input: Parameters<typeof selectSupplierForOffer>[0]) {
  return selectSupplierForOffer(input);
}

export function selectFinalWaveSupplierFromOffers(
  offers: SupplierOfferSnapshot[],
  options?: { preferInStock?: boolean }
) {
  return selectSupplierFromOffers(offers, options);
}

export function requestFinalWaveStockBuy(input?: { supplierId?: string; sku?: string; quantity?: number }) {
  return supplierFail(STOCK_BUY_BLOCKED, "STOCK_BUY remains BLOCKED", {
    purchased: false as const,
    stockBuy: "BLOCKED" as const,
    ...(input || {}),
  });
}

export function purchaseFinalWaveFromSupplier(input?: { supplierId?: string; orderId?: string }) {
  return supplierFail(REAL_PURCHASE_BLOCKED, "No real supplier purchase in this wave", {
    purchased: false as const,
    realMoneyMovement: false as const,
    ...(input || {}),
  });
}

export function getFinalWaveSupplierStatus() {
  const store = openG05IsolatedStore();
  return supplierOk({
    group: "G05",
    engine: "supplier",
    live: false as const,
    dryRun: true as const,
    salesEnabled: process.env.BUZZARD_SALES_ENABLED === "1",
    stockBuy: "BLOCKED" as const,
    networkEnabled: isSupplierNetworkEnabled(),
    orderNetworkEnabled: isSupplierOrderNetworkEnabled(),
    isolatedStore: store.ok,
    isolatedStorePath: store.path,
    accessStatus: "EXTERNAL ACCESS REQUIRED" as const,
    adapters: ["api", "xml", "csv", "manual"],
  });
}

export function bridgeSupplierIdentities(input: {
  supplierId: string;
  sku?: string;
  ean?: string;
  productId?: string;
  orderId?: string;
}) {
  const product = resolveSupplierProductIdentity(input);
  const inventory = resolveSupplierInventoryIdentity({
    productId: input.productId || product.data?.productId,
    supplierId: input.supplierId,
    supplierSku: input.sku,
  });
  const order = input.orderId
    ? resolveSupplierOrderIdentity({ orderId: input.orderId, supplierId: input.supplierId })
    : supplierOk({ found: false, supplierIds: [], commercial: false }, "ORDER_IDENTITY_SKIPPED");
  return supplierOk({ product: product.data, inventory: inventory.data, order: order.data }, "IDENTITY_BRIDGE");
}
