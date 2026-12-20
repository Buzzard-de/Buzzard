import {
  generateOrderMappingId,
  getMarketplace,
  getOrderMappingByMarketplaceOrder,
  saveOrderMapping,
} from "./registry";
import { emitMarketplaceEvent } from "./events";
import { recordMarketplaceAudit } from "./audit";
import { engineFail, engineOk } from "./result";
import type {
  ImportMarketplaceOrderInput,
  MarketplaceEngineResult,
  MarketplaceOrderMapping,
  MarketplaceOrderStatusMapping,
} from "./types";

const STATUS_MAP: MarketplaceOrderStatusMapping[] = [
  { marketplaceStatus: "PAID", buzzardStatus: "PAID" },
  { marketplaceStatus: "PENDING", buzzardStatus: "PENDING_PAYMENT" },
  { marketplaceStatus: "SHIPPED", buzzardStatus: "SHIPPED" },
  { marketplaceStatus: "DELIVERED", buzzardStatus: "DELIVERED" },
  { marketplaceStatus: "CANCELLED", buzzardStatus: "CANCELLED" },
  { marketplaceStatus: "RETURN_REQUESTED", buzzardStatus: "RETURN_REQUESTED" },
];

export function mapMarketplaceOrderStatus(marketplaceStatus: string): string {
  const mapped = STATUS_MAP.find(
    (m) => m.marketplaceStatus.toUpperCase() === marketplaceStatus.toUpperCase()
  );
  return mapped?.buzzardStatus ?? "PENDING_PAYMENT";
}

export async function importMarketplaceOrder(
  input: ImportMarketplaceOrderInput
): Promise<
  MarketplaceEngineResult<{
    orderId: string;
    mapping: MarketplaceOrderMapping;
    idempotentReplay: boolean;
    live: false;
    published: false;
  }>
> {
  const mp = getMarketplace(input.marketplaceId);
  if (!mp) {
    return engineFail("MARKETPLACE_NOT_FOUND", `Marketplace not found: ${input.marketplaceId}`);
  }

  const existing = getOrderMappingByMarketplaceOrder(input.marketplaceId, input.marketplaceOrderId);
  if (existing) {
    return engineOk({
      orderId: existing.orderId,
      mapping: existing,
      idempotentReplay: true,
      live: false,
      published: false,
    });
  }

  const now = new Date().toISOString();
  const mapping: MarketplaceOrderMapping = {
    mappingId: generateOrderMappingId(),
    marketplaceId: input.marketplaceId,
    marketplaceOrderId: input.marketplaceOrderId,
    orderId: `sandbox_${input.marketplaceId}_${input.marketplaceOrderId}`,
    status: mapMarketplaceOrderStatus(input.marketplaceStatus),
    importedAt: now,
    updatedAt: now,
  };
  saveOrderMapping(mapping);

  emitMarketplaceEvent({
    marketplaceId: input.marketplaceId,
    type: "ORDER_IMPORTED",
    source: "marketplace-engine",
    metadata: {
      marketplaceOrderId: input.marketplaceOrderId,
      orderId: mapping.orderId,
      live: false,
    },
  });
  recordMarketplaceAudit({
    marketplaceId: input.marketplaceId,
    actor: "marketplace-engine",
    action: "SANDBOX_ORDER_IMPORTED",
    relatedOrderId: mapping.orderId,
  });

  return engineOk({
    orderId: mapping.orderId,
    mapping,
    idempotentReplay: false,
    live: false,
    published: false,
  });
}

export async function fetchMarketplaceOrders(
  marketplaceId: string,
  _since?: string
): Promise<MarketplaceEngineResult<{ orders: unknown[]; live: false; published: false }>> {
  const mp = getMarketplace(marketplaceId);
  if (!mp) return engineFail("MARKETPLACE_NOT_FOUND", `Marketplace not found: ${marketplaceId}`);
  return engineOk({ orders: [], live: false, published: false }, "SANDBOX_NO_REMOTE_ORDERS");
}
