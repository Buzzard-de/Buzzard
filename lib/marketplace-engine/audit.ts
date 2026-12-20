import type { MarketplaceAuditEntry } from "./types";

const auditLog: MarketplaceAuditEntry[] = [];
const MAX_AUDIT = 2000;

function generateAuditId(): string {
  return `mpa_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function recordMarketplaceAudit(input: {
  marketplaceId: string;
  actor: string;
  action: string;
  relatedListingId?: string;
  relatedOrderId?: string;
  statusTransition?: string;
}): MarketplaceAuditEntry {
  const entry: MarketplaceAuditEntry = {
    auditId: generateAuditId(),
    marketplaceId: input.marketplaceId,
    actor: input.actor,
    action: input.action,
    timestamp: new Date().toISOString(),
    relatedListingId: input.relatedListingId,
    relatedOrderId: input.relatedOrderId,
    statusTransition: input.statusTransition,
  };
  auditLog.push(entry);
  if (auditLog.length > MAX_AUDIT) auditLog.shift();
  return entry;
}

export function getMarketplaceAuditLog(marketplaceId?: string): MarketplaceAuditEntry[] {
  return marketplaceId ? auditLog.filter((a) => a.marketplaceId === marketplaceId) : [...auditLog];
}

export function clearMarketplaceAuditLog(): void {
  auditLog.length = 0;
}
