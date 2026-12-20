import { getMarket } from "@/lib/market-engine/registry";
import { getMarketplaceConnector } from "./connector";
import {
  generateListingId,
  getListing,
  getMarketplace,
  saveListing,
} from "./registry";
import { emitMarketplaceEvent } from "./events";
import { recordMarketplaceAudit } from "./audit";
import { engineFail, engineOk } from "./result";
import { mapSandboxSku, createProductMapping } from "./mapping";
import { normalizeMarketplaceChannel } from "./channels";
import type {
  ListingPayload,
  ListingStatus,
  MarketplaceEngineResult,
  MarketplaceListing,
} from "./types";

const TECHNICAL_ONLY = new Set([
  "ean",
  "gtin",
  "mpn",
  "sku",
  "tire_size",
  "viscosity",
  "api_specification",
  "brake_dimensions",
]);

export interface ListingValidationResult {
  valid: boolean;
  errors: string[];
  status: ListingStatus;
}

export interface SandboxListingInput {
  channel: string;
  sku: string;
  productId?: string;
  marketId?: string;
  title?: string;
  description?: string;
  price?: number;
  currency?: string;
  stock?: number;
  ean?: string;
  categoryId?: string;
  language?: string;
  attributes?: Record<string, string>;
}

function sandboxListingView(listing: MarketplaceListing): MarketplaceListing & {
  channel: string;
  sku: string;
  live: false;
  published: false;
} {
  return {
    ...listing,
    channel: listing.marketplaceId,
    sku: listing.marketplaceSku,
    live: false,
    published: false,
  };
}

export function validateListingPayload(input: {
  productId: string;
  marketplaceId: string;
  marketId: string;
  title: string;
  description: string;
  price: number;
  currency: string;
  stock: number;
  ean?: string;
  categoryId?: string;
  language: string;
}): ListingValidationResult {
  const errors: string[] = [];

  if (!input.ean) errors.push("MISSING_EAN");
  if (!input.title?.trim()) errors.push("MISSING_TITLE");
  if (!input.description?.trim()) errors.push("MISSING_DESCRIPTION");
  if (!input.price || input.price <= 0) errors.push("MISSING_PRICE");
  if (!input.currency) errors.push("MISSING_CURRENCY");
  if (input.stock < 0) errors.push("INVALID_STOCK");
  if (!input.language) errors.push("MISSING_LANGUAGE");

  const market = getMarket(input.marketId);
  if (!market) errors.push("UNSUPPORTED_MARKET");
  else if (input.currency && market.currency !== input.currency) errors.push("CURRENCY_MISMATCH");

  const status: ListingStatus =
    errors.length === 0 ? (input.stock <= 0 ? "OUT_OF_STOCK" : "READY") : "REVIEW_REQUIRED";

  return { valid: errors.length === 0, errors, status };
}

export function buildListingPayload(input: SandboxListingInput): {
  payload?: ListingPayload;
  validation: ListingValidationResult;
} {
  const marketplaceId = normalizeMarketplaceChannel(input.channel) ?? input.channel;
  const mp = getMarketplace(marketplaceId);
  const marketId = input.marketId ?? mp?.supportedMarkets[0] ?? "DE";
  const market = getMarket(marketId);
  const mapped = mapSandboxSku({ channel: marketplaceId, sku: input.sku, ean: input.ean, productId: input.productId });

  const payload: ListingPayload = {
    marketplaceId,
    marketId,
    productId: input.productId ?? input.sku,
    title: input.title ?? input.sku,
    description: input.description ?? `${input.sku} sandbox listing`,
    price: input.price ?? 1,
    currency: input.currency ?? market?.currency ?? mp?.supportedCurrencies[0] ?? "EUR",
    stock: input.stock ?? 0,
    ean: input.ean,
    marketplaceSku: mapped.data?.marketplaceSku ?? `${marketplaceId}-${input.sku}`,
    categoryId: input.categoryId,
    attributes: input.attributes ?? {},
    language: input.language ?? market?.defaultLanguage ?? "de",
    dryRun: true,
  };

  const validation = validateListingPayload({
    productId: payload.productId,
    marketplaceId: payload.marketplaceId,
    marketId: payload.marketId,
    title: payload.title,
    description: payload.description,
    price: payload.price,
    currency: payload.currency,
    stock: payload.stock,
    ean: payload.ean,
    categoryId: payload.categoryId,
    language: payload.language,
  });

  return { payload, validation };
}

export async function createSandboxListing(
  input: SandboxListingInput
): Promise<MarketplaceEngineResult<ReturnType<typeof sandboxListingView>>> {
  const marketplaceId = normalizeMarketplaceChannel(input.channel) ?? input.channel;
  const mp = getMarketplace(marketplaceId);
  if (!mp) {
    return engineFail("MARKETPLACE_NOT_FOUND", `Marketplace not found: ${input.channel}`);
  }
  if (!input.sku?.trim()) {
    return engineFail("VALIDATION_FAILED", "sku is required");
  }

  const { payload, validation } = buildListingPayload({ ...input, channel: marketplaceId });
  if (!payload) {
    return engineFail("VALIDATION_FAILED", "Unable to build sandbox listing payload");
  }

  const connector = getMarketplaceConnector(marketplaceId);
  const result = await connector.createListing(payload);
  if (!result.ok || !result.data) {
    return engineFail(result.errorCode ?? "CONNECTOR_ERROR", result.errorMessage ?? "Sandbox listing failed");
  }

  const now = new Date().toISOString();
  const listing: MarketplaceListing = {
    listingId: generateListingId(),
    productId: payload.productId,
    marketplaceId,
    marketId: payload.marketId,
    marketplaceListingId: result.data.marketplaceListingId,
    marketplaceSku: payload.marketplaceSku,
    status: validation.valid ? "DRAFT" : "REVIEW_REQUIRED",
    title: payload.title,
    description: payload.description,
    price: payload.price,
    currency: payload.currency,
    stock: payload.stock,
    ean: payload.ean,
    categoryId: payload.categoryId,
    attributes: payload.attributes,
    language: payload.language,
    validationErrors: validation.errors,
    live: false,
    published: false,
    lastSyncedAt: now,
    createdAt: now,
    updatedAt: now,
  };

  saveListing(listing);
  createProductMapping({
    productId: listing.productId,
    marketplaceId,
    marketId: listing.marketId,
    marketplaceListingId: listing.marketplaceListingId,
    marketplaceSku: listing.marketplaceSku,
  });

  emitMarketplaceEvent({
    marketplaceId,
    type: "LISTING_CREATED",
    source: "marketplace-engine",
    metadata: { listingId: listing.listingId, sku: input.sku, published: false, live: false },
  });
  recordMarketplaceAudit({
    marketplaceId,
    actor: "marketplace-engine",
    action: "SANDBOX_LISTING_CREATED",
    relatedListingId: listing.listingId,
  });

  return engineOk(sandboxListingView(listing), "SANDBOX_LISTING_DRAFT");
}

export async function createListing(input: {
  productId: string;
  marketplaceId: string;
  marketId: string;
  language?: string;
  sku?: string;
}): Promise<MarketplaceEngineResult<ReturnType<typeof sandboxListingView>>> {
  return createSandboxListing({
    channel: input.marketplaceId,
    sku: input.sku ?? input.productId,
    productId: input.productId,
    marketId: input.marketId,
    language: input.language,
  });
}

export async function updateListing(
  listingId: string
): Promise<MarketplaceEngineResult<ReturnType<typeof sandboxListingView>>> {
  const existing = getListing(listingId);
  if (!existing) return engineFail("MAPPING_NOT_FOUND", "LISTING_NOT_FOUND");

  const connector = getMarketplaceConnector(existing.marketplaceId);
  const result = await connector.updateListing(existing.marketplaceListingId, {
    dryRun: true,
  });
  if (!result.ok) return engineFail(result.errorCode ?? "CONNECTOR_ERROR", result.errorMessage ?? "Update failed");

  const updated: MarketplaceListing = {
    ...existing,
    live: false,
    published: false,
    lastSyncedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  saveListing(updated);

  emitMarketplaceEvent({
    marketplaceId: existing.marketplaceId,
    type: "LISTING_UPDATED",
    source: "marketplace-engine",
    metadata: { listingId, published: false, live: false },
  });

  return engineOk(sandboxListingView(updated));
}

export async function pauseListing(
  listingId: string
): Promise<MarketplaceEngineResult<{ listingId: string; status: ListingStatus; live: false; published: false }>> {
  const listing = getListing(listingId);
  if (!listing) return engineFail("MAPPING_NOT_FOUND", "LISTING_NOT_FOUND");

  const connector = getMarketplaceConnector(listing.marketplaceId);
  await connector.pauseListing(listing.marketplaceListingId);

  saveListing({
    ...listing,
    status: "PAUSED",
    live: false,
    published: false,
    updatedAt: new Date().toISOString(),
  });

  emitMarketplaceEvent({
    marketplaceId: listing.marketplaceId,
    type: "LISTING_PAUSED",
    source: "marketplace-engine",
    metadata: { listingId },
  });

  return engineOk({ listingId, status: "PAUSED", live: false, published: false });
}

export function isTechnicalAttribute(key: string): boolean {
  return TECHNICAL_ONLY.has(key);
}
