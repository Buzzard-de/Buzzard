import { getInventoryAdminOverview } from "./admin";
import { checkStockConsistency } from "./consistency";
import { inventoryOk, type InventoryEngineResult } from "./contract";
import { getStockEvents } from "./events";
import { listStockRecords } from "./registry";
import { listReservations } from "./reservation";
import type { StockStatus } from "./types";

export type InventoryAlertSeverity = "INFO" | "WARNING" | "CRITICAL";

export interface InventoryAlert {
  alertId: string;
  severity: InventoryAlertSeverity;
  code: string;
  productId?: string;
  supplierId?: string;
  supplierOfferId?: string;
  message: string;
}

export interface InventoryMonitoringSnapshot {
  live: false;
  dryRun: true;
  stockBuy: "BLOCKED";
  generatedAt: string;
  recordCount: number;
  statusCounts: Record<StockStatus, number>;
  staleCount: number;
  lowStockCount: number;
  outOfStockCount: number;
  syncFailedCount: number;
  pausedCount: number;
  discontinuedCount: number;
  activeReservationCount: number;
  consumedHoldCount: number;
  reservedUnits: number;
  saleableUnits: number;
  consistencyErrorCount: number;
  consistencyWarningCount: number;
  healthPercent: number;
  alerts: InventoryAlert[];
}

const EMPTY_STATUS_COUNTS: Record<StockStatus, number> = {
  IN_STOCK: 0,
  LOW_STOCK: 0,
  OUT_OF_STOCK: 0,
  PREORDER: 0,
  DISCONTINUED: 0,
  UNKNOWN: 0,
  STALE: 0,
};

function alertId(code: string, productId: string, supplierOfferId: string): string {
  return `alrt_${code}_${productId}_${supplierOfferId}`;
}

export function collectInventoryAlerts(): InventoryAlert[] {
  const alerts: InventoryAlert[] = [];
  const records = listStockRecords();

  for (const record of records) {
    if (record.lastSyncFailed) {
      alerts.push({
        alertId: alertId("SYNC_FAILED", record.productId, record.supplierOfferId),
        severity: "WARNING",
        code: "SYNC_FAILED",
        productId: record.productId,
        supplierId: record.supplierId,
        supplierOfferId: record.supplierOfferId,
        message: "Last supplier stock sync failed; last known quantity retained.",
      });
    }
    if (record.isStale) {
      alerts.push({
        alertId: alertId("STALE_STOCK", record.productId, record.supplierOfferId),
        severity: record.stalePolicy === "BLOCK_SALE" ? "CRITICAL" : "WARNING",
        code: "STALE_STOCK",
        productId: record.productId,
        supplierId: record.supplierId,
        supplierOfferId: record.supplierOfferId,
        message: "Supplier stock is stale.",
      });
    }
    if (record.stockStatus === "LOW_STOCK") {
      alerts.push({
        alertId: alertId("LOW_STOCK", record.productId, record.supplierOfferId),
        severity: "WARNING",
        code: "LOW_STOCK",
        productId: record.productId,
        supplierId: record.supplierId,
        supplierOfferId: record.supplierOfferId,
        message: "Supplier quantity is at or below the low-stock threshold.",
      });
    }
    if (record.stockStatus === "OUT_OF_STOCK" || record.saleableQuantity <= 0) {
      alerts.push({
        alertId: alertId("OUT_OF_STOCK", record.productId, record.supplierOfferId),
        severity: "INFO",
        code: "OUT_OF_STOCK",
        productId: record.productId,
        supplierId: record.supplierId,
        supplierOfferId: record.supplierOfferId,
        message: "Offer has no saleable quantity.",
      });
    }
    if (record.manuallyPaused) {
      alerts.push({
        alertId: alertId("OFFER_PAUSED", record.productId, record.supplierOfferId),
        severity: "INFO",
        code: "OFFER_PAUSED",
        productId: record.productId,
        supplierId: record.supplierId,
        supplierOfferId: record.supplierOfferId,
        message: "Offer is paused.",
      });
    }
  }

  const consistency = checkStockConsistency().data;
  for (const issue of consistency?.issues ?? []) {
    if (issue.severity !== "ERROR") continue;
    alerts.push({
      alertId: alertId(issue.code, issue.productId, issue.supplierOfferId),
      severity: "CRITICAL",
      code: issue.code,
      productId: issue.productId,
      supplierId: issue.supplierId,
      supplierOfferId: issue.supplierOfferId,
      message: issue.message,
    });
  }

  const failedEvents = getStockEvents({ limit: 20 }).filter((e) => e.type === "STOCK_SYNC_FAILED");
  if (failedEvents.length > 0 && !alerts.some((a) => a.code === "SYNC_FAILED")) {
    alerts.push({
      alertId: "alrt_RECENT_SYNC_FAILURES",
      severity: "WARNING",
      code: "RECENT_SYNC_FAILURES",
      message: `${failedEvents.length} recent stock sync failure events.`,
    });
  }

  return alerts;
}

export function getInventoryMonitoringSnapshot(filter?: {
  productId?: string;
  supplierId?: string;
}): InventoryEngineResult<InventoryMonitoringSnapshot> {
  const records = listStockRecords(filter);
  const statusCounts = { ...EMPTY_STATUS_COUNTS };
  for (const record of records) {
    statusCounts[record.stockStatus] += 1;
  }

  const reservations = listReservations();
  const activeReservationCount = reservations.filter((r) => r.status === "ACTIVE").length;
  const consumedHoldCount = reservations.filter((r) => r.status === "CONSUMED").length;
  const consistency = checkStockConsistency(filter).data;
  const healthyRecords = records.filter((record) => {
    const issues = consistency?.issues.filter(
      (issue) =>
        issue.productId === record.productId &&
        issue.supplierId === record.supplierId &&
        issue.supplierOfferId === record.supplierOfferId &&
        issue.severity === "ERROR"
    );
    return (issues?.length ?? 0) === 0 && !record.lastSyncFailed;
  }).length;

  const snapshot: InventoryMonitoringSnapshot = {
    live: false,
    dryRun: true,
    stockBuy: "BLOCKED",
    generatedAt: new Date().toISOString(),
    recordCount: records.length,
    statusCounts,
    staleCount: records.filter((r) => r.isStale).length,
    lowStockCount: records.filter((r) => r.stockStatus === "LOW_STOCK").length,
    outOfStockCount: records.filter((r) => r.stockStatus === "OUT_OF_STOCK").length,
    syncFailedCount: records.filter((r) => r.lastSyncFailed).length,
    pausedCount: records.filter((r) => r.manuallyPaused).length,
    discontinuedCount: records.filter((r) => r.manuallyDiscontinued || r.stockStatus === "DISCONTINUED").length,
    activeReservationCount,
    consumedHoldCount,
    reservedUnits: records.reduce((sum, r) => sum + r.reservedQuantity, 0),
    saleableUnits: records.reduce((sum, r) => sum + r.saleableQuantity, 0),
    consistencyErrorCount: consistency?.errorCount ?? 0,
    consistencyWarningCount: consistency?.warningCount ?? 0,
    healthPercent: records.length === 0 ? 100 : Math.round((healthyRecords / records.length) * 100),
    alerts: collectInventoryAlerts().filter((alert) => {
      if (filter?.productId && alert.productId && alert.productId !== filter.productId) return false;
      if (filter?.supplierId && alert.supplierId && alert.supplierId !== filter.supplierId) return false;
      return true;
    }),
  };

  return inventoryOk(snapshot, snapshot.consistencyErrorCount > 0 ? "MONITORING_DEGRADED" : "MONITORING_OK");
}

export function getInventoryMonitoringOverview() {
  return {
    snapshot: getInventoryMonitoringSnapshot().data,
    adminRows: getInventoryAdminOverview(),
  };
}
