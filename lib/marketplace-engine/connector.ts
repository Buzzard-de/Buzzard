import { getMarketplace, hasCapability } from "./registry";
import { engineFail, engineOk } from "./result";
import type {
  ConnectorResult,
  ListingPayload,
  MarketplaceConnectorContext,
  MarketplaceDefinition,
  MarketplaceEngineResult,
} from "./types";

export interface MarketplaceConnector {
  marketplaceId: string;
  connect(): Promise<ConnectorResult<{ status: string; live: false; published: false }>>;
  disconnect(): Promise<ConnectorResult<{ status: string; live: false; published: false }>>;
  healthCheck(): Promise<ConnectorResult<{ latencyMs: number; healthy: boolean; live: false }>>;
  createListing(payload: ListingPayload): Promise<ConnectorResult<{ marketplaceListingId: string; live: false; published: false }>>;
  updateListing(
    marketplaceListingId: string,
    payload: Partial<ListingPayload>
  ): Promise<ConnectorResult<{ marketplaceListingId: string; live: false; published: false }>>;
  pauseListing(marketplaceListingId: string): Promise<ConnectorResult<{ status: string; live: false; published: false }>>;
  deleteListing(marketplaceListingId: string): Promise<ConnectorResult<{ status: string; live: false; published: false }>>;
  updatePrice(
    marketplaceListingId: string,
    price: number,
    currency: string
  ): Promise<ConnectorResult<{ price: number; currency: string; live: false; published: false }>>;
  updateStock(
    marketplaceListingId: string,
    stock: number
  ): Promise<ConnectorResult<{ stock: number; live: false; published: false }>>;
  fetchOrders(since?: string): Promise<ConnectorResult<{ orders: unknown[]; live: false }>>;
  fetchOrder(marketplaceOrderId: string): Promise<ConnectorResult<{ order: unknown; live: false }>>;
  acknowledgeOrder(marketplaceOrderId: string): Promise<ConnectorResult<{ acknowledged: boolean; live: false }>>;
  createShipment(input: {
    marketplaceOrderId: string;
    carrier: string;
    trackingNumber: string;
    trackingUrl?: string;
  }): Promise<ConnectorResult<{ shipmentId: string; live: false }>>;
  updateTracking(
    shipmentId: string,
    trackingNumber: string,
    trackingUrl?: string
  ): Promise<ConnectorResult<{ updated: boolean; live: false }>>;
  fetchReturns(since?: string): Promise<ConnectorResult<{ returns: unknown[]; live: false }>>;
  fetchRefunds(since?: string): Promise<ConnectorResult<{ refunds: unknown[]; live: false }>>;
}

export class DryRunMarketplaceConnector implements MarketplaceConnector {
  marketplaceId: string;

  constructor(marketplaceId: string) {
    this.marketplaceId = marketplaceId;
  }

  private ensureMarketplace(): MarketplaceDefinition {
    const mp = getMarketplace(this.marketplaceId);
    if (!mp) throw new Error(`MARKETPLACE_NOT_FOUND:${this.marketplaceId}`);
    return mp;
  }

  private dryRunOk<T>(data: T): ConnectorResult<T> {
    return { ok: true, dryRun: true, data };
  }

  async connect(): Promise<ConnectorResult<{ status: string; live: false; published: false }>> {
    this.ensureMarketplace();
    return this.dryRunOk({ status: "SANDBOX_CONNECTED", live: false, published: false });
  }

  async disconnect(): Promise<ConnectorResult<{ status: string; live: false; published: false }>> {
    return this.dryRunOk({ status: "SANDBOX_DISCONNECTED", live: false, published: false });
  }

  async healthCheck(): Promise<ConnectorResult<{ latencyMs: number; healthy: boolean; live: false }>> {
    this.ensureMarketplace();
    return this.dryRunOk({ latencyMs: 1, healthy: true, live: false });
  }

  async createListing(
    payload: ListingPayload
  ): Promise<ConnectorResult<{ marketplaceListingId: string; live: false; published: false }>> {
    if (!hasCapability(this.marketplaceId, "productListing")) {
      return { ok: false, dryRun: true, errorCode: "CAPABILITY_NOT_SUPPORTED", errorMessage: "productListing" };
    }
    const listingId = `SANDBOX-${this.marketplaceId.toUpperCase()}-${payload.productId}`;
    return this.dryRunOk({ marketplaceListingId: listingId, live: false, published: false });
  }

  async updateListing(
    marketplaceListingId: string,
    _payload: Partial<ListingPayload>
  ): Promise<ConnectorResult<{ marketplaceListingId: string; live: false; published: false }>> {
    if (!hasCapability(this.marketplaceId, "productUpdate")) {
      return { ok: false, dryRun: true, errorCode: "CAPABILITY_NOT_SUPPORTED" };
    }
    return this.dryRunOk({ marketplaceListingId, live: false, published: false });
  }

  async pauseListing(
    marketplaceListingId: string
  ): Promise<ConnectorResult<{ status: string; live: false; published: false }>> {
    return this.dryRunOk({ status: `PAUSED:${marketplaceListingId}`, live: false, published: false });
  }

  async deleteListing(
    marketplaceListingId: string
  ): Promise<ConnectorResult<{ status: string; live: false; published: false }>> {
    return this.dryRunOk({ status: `DELETED:${marketplaceListingId}`, live: false, published: false });
  }

  async updatePrice(
    _marketplaceListingId: string,
    price: number,
    currency: string
  ): Promise<ConnectorResult<{ price: number; currency: string; live: false; published: false }>> {
    if (!hasCapability(this.marketplaceId, "priceUpdate")) {
      return { ok: false, dryRun: true, errorCode: "CAPABILITY_NOT_SUPPORTED" };
    }
    return this.dryRunOk({ price, currency, live: false, published: false });
  }

  async updateStock(
    _marketplaceListingId: string,
    stock: number
  ): Promise<ConnectorResult<{ stock: number; live: false; published: false }>> {
    if (!hasCapability(this.marketplaceId, "stockUpdate")) {
      return { ok: false, dryRun: true, errorCode: "CAPABILITY_NOT_SUPPORTED" };
    }
    return this.dryRunOk({ stock, live: false, published: false });
  }

  async fetchOrders(_since?: string): Promise<ConnectorResult<{ orders: unknown[]; live: false }>> {
    if (!hasCapability(this.marketplaceId, "orderImport")) {
      return { ok: false, dryRun: true, errorCode: "CAPABILITY_NOT_SUPPORTED" };
    }
    return this.dryRunOk({ orders: [], live: false });
  }

  async fetchOrder(marketplaceOrderId: string): Promise<ConnectorResult<{ order: unknown; live: false }>> {
    return this.dryRunOk({ order: { marketplaceOrderId, dryRun: true, live: false }, live: false });
  }

  async acknowledgeOrder(
    _marketplaceOrderId: string
  ): Promise<ConnectorResult<{ acknowledged: boolean; live: false }>> {
    if (!hasCapability(this.marketplaceId, "orderAcknowledgement")) {
      return { ok: false, dryRun: true, errorCode: "CAPABILITY_NOT_SUPPORTED" };
    }
    return this.dryRunOk({ acknowledged: false, live: false });
  }

  async createShipment(input: {
    marketplaceOrderId: string;
    carrier: string;
    trackingNumber: string;
    trackingUrl?: string;
  }): Promise<ConnectorResult<{ shipmentId: string; live: false }>> {
    if (!hasCapability(this.marketplaceId, "shipmentCreation")) {
      return { ok: false, dryRun: true, errorCode: "CAPABILITY_NOT_SUPPORTED" };
    }
    return this.dryRunOk({ shipmentId: `SANDBOX-SHIP-${input.marketplaceOrderId}`, live: false });
  }

  async updateTracking(
    _shipmentId: string,
    _trackingNumber: string,
    _trackingUrl?: string
  ): Promise<ConnectorResult<{ updated: boolean; live: false }>> {
    if (!hasCapability(this.marketplaceId, "trackingUpdate")) {
      return { ok: false, dryRun: true, errorCode: "CAPABILITY_NOT_SUPPORTED" };
    }
    return this.dryRunOk({ updated: true, live: false });
  }

  async fetchReturns(_since?: string): Promise<ConnectorResult<{ returns: unknown[]; live: false }>> {
    if (!hasCapability(this.marketplaceId, "returns")) {
      return { ok: false, dryRun: true, errorCode: "CAPABILITY_NOT_SUPPORTED" };
    }
    return this.dryRunOk({ returns: [], live: false });
  }

  async fetchRefunds(_since?: string): Promise<ConnectorResult<{ refunds: unknown[]; live: false }>> {
    if (!hasCapability(this.marketplaceId, "refunds")) {
      return { ok: false, dryRun: true, errorCode: "CAPABILITY_NOT_SUPPORTED" };
    }
    return this.dryRunOk({ refunds: [], live: false });
  }
}

const connectorCache = new Map<string, MarketplaceConnector>();

export function getMarketplaceConnector(marketplaceId: string): MarketplaceConnector {
  let connector = connectorCache.get(marketplaceId);
  if (!connector) {
    connector = new DryRunMarketplaceConnector(marketplaceId);
    connectorCache.set(marketplaceId, connector);
  }
  return connector;
}

export async function connectMarketplace(
  marketplaceId: string
): Promise<MarketplaceEngineResult<{ status: string; live: false; published: false }>> {
  const mp = getMarketplace(marketplaceId);
  if (!mp) return engineFail("MARKETPLACE_NOT_FOUND", `Marketplace not found: ${marketplaceId}`);
  const result = await getMarketplaceConnector(marketplaceId).connect();
  return engineOk(result.data, "SANDBOX_CONNECTED");
}

export async function healthCheckMarketplace(
  context: MarketplaceConnectorContext
): Promise<MarketplaceEngineResult<{ latencyMs: number; healthy: boolean; live: false }>> {
  const result = await getMarketplaceConnector(context.marketplaceId).healthCheck();
  if (!result.ok || !result.data) {
    return engineFail(result.errorCode ?? "CONNECTOR_ERROR", result.errorMessage ?? "Health check failed");
  }
  return engineOk(result.data);
}

export function clearConnectorCache(): void {
  connectorCache.clear();
}
