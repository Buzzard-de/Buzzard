import { getReturnRecord, saveReturnRecord } from "./registry";
import { engineFail, engineOk } from "./result";
import type { MarketplaceEngineResult, MarketplaceReturnRecord } from "./types";

export function documentMarketplaceRefundChain(): string {
  return [
    "Customer / Marketplace Refund",
    "→ Buzzard Refund",
    "→ Supplier Credit / Supplier Refund",
    "→ Return Shipping",
    "→ Final Buzzard Loss / Profit",
  ].join("\n");
}

export function createMarketplaceReturn(input: {
  marketplaceReturnId: string;
  orderId: string;
  marketplaceId: string;
  reason?: string;
  requestedAmount?: number;
}): MarketplaceEngineResult<MarketplaceReturnRecord & { live: false; published: false }> {
  const record: MarketplaceReturnRecord = {
    marketplaceReturnId: input.marketplaceReturnId,
    orderId: input.orderId,
    marketplaceId: input.marketplaceId,
    status: "REQUESTED",
    reason: input.reason,
    requestedAmount: input.requestedAmount,
    requestedAt: new Date().toISOString(),
  };
  saveReturnRecord(record);
  return engineOk({ ...record, live: false, published: false });
}

export function initMarketplaceRefund(input: {
  marketplaceReturnId: string;
  approvedAmount?: number;
}): MarketplaceEngineResult<MarketplaceReturnRecord & { live: false; published: false; realMoneyMovement: false }> {
  const record = getReturnRecord(input.marketplaceReturnId);
  if (!record) return engineFail("MAPPING_NOT_FOUND", "RETURN_NOT_FOUND");

  const updated: MarketplaceReturnRecord = {
    ...record,
    status: "APPROVED",
    approvedAmount: input.approvedAmount ?? record.requestedAmount,
    resolvedAt: new Date().toISOString(),
  };
  saveReturnRecord(updated);
  return engineOk({ ...updated, live: false, published: false, realMoneyMovement: false });
}
