import { getMarketplaceConnector } from "./connector";
import { getMarketplace, saveShipment } from "./registry";
import { emitMarketplaceEvent } from "./events";
import { engineFail, engineOk } from "./result";
import type { MarketplaceEngineResult, MarketplaceShipment } from "./types";

export async function createMarketplaceShipment(input: {
  marketplaceId: string;
  orderId: string;
  marketplaceOrderId?: string;
  carrier: string;
  trackingNumber: string;
  trackingUrl?: string;
}): Promise<MarketplaceEngineResult<MarketplaceShipment & { live: false; published: false; labelPurchased: false }>> {
  const mp = getMarketplace(input.marketplaceId);
  if (!mp) return engineFail("MARKETPLACE_NOT_FOUND", `Marketplace not found: ${input.marketplaceId}`);

  const mpOrderId = input.marketplaceOrderId ?? input.orderId;
  const connector = getMarketplaceConnector(input.marketplaceId);
  const result = await connector.createShipment({
    marketplaceOrderId: mpOrderId,
    carrier: input.carrier,
    trackingNumber: input.trackingNumber,
    trackingUrl: input.trackingUrl,
  });

  if (!result.ok || !result.data) {
    return engineFail(result.errorCode ?? "CONNECTOR_ERROR", result.errorMessage ?? "SHIPMENT_FAILED");
  }

  const now = new Date().toISOString();
  const shipment: MarketplaceShipment = {
    shipmentId: result.data.shipmentId,
    marketplaceId: input.marketplaceId,
    orderId: input.orderId,
    marketplaceOrderId: mpOrderId,
    carrier: input.carrier,
    trackingNumber: input.trackingNumber,
    trackingUrl: input.trackingUrl,
    status: "PREPARED",
    shippedAt: now,
    createdAt: now,
    updatedAt: now,
  };
  saveShipment(shipment);

  emitMarketplaceEvent({
    marketplaceId: input.marketplaceId,
    type: "SHIPMENT_CREATED",
    source: "marketplace-engine",
    metadata: { shipmentId: shipment.shipmentId, orderId: input.orderId, live: false },
  });

  return engineOk({ ...shipment, live: false, published: false, labelPurchased: false });
}

export async function updateMarketplaceTracking(input: {
  marketplaceId: string;
  shipmentId: string;
  trackingNumber: string;
  trackingUrl?: string;
}): Promise<MarketplaceEngineResult<{ updated: boolean; live: false; published: false }>> {
  const connector = getMarketplaceConnector(input.marketplaceId);
  const result = await connector.updateTracking(input.shipmentId, input.trackingNumber, input.trackingUrl);

  if (result.ok) {
    emitMarketplaceEvent({
      marketplaceId: input.marketplaceId,
      type: "TRACKING_UPDATED",
      source: "marketplace-engine",
      metadata: { shipmentId: input.shipmentId, live: false },
    });
  }

  return engineOk({ updated: Boolean(result.ok), live: false, published: false });
}
