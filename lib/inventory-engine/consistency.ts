import { applyStockBuffer } from "./buffer";
import { updateChannelAvailabilityForRecord } from "./channel";
import { inventoryOk, type InventoryEngineResult } from "./contract";
import { updateMarketAvailabilityForRecord } from "./market";
import { listStockRecords, upsertStockRecord } from "./registry";
import {
  attachReservedQuantity,
  getTotalReservedQuantity,
  isConsumedReservationReconciled,
  listReservations,
} from "./reservation";
import { calculateSaleableQuantity, recomputeStockRecord } from "./stock";
import type { SupplierStockRecord } from "./types";

export type ConsistencySeverity = "ERROR" | "WARNING";

export interface InventoryConsistencyIssue {
  code: string;
  severity: ConsistencySeverity;
  productId: string;
  supplierId: string;
  supplierOfferId: string;
  message: string;
  expected?: number | string | boolean;
  actual?: number | string | boolean;
}

export interface InventoryConsistencyReport {
  ok: boolean;
  checkedRecords: number;
  issueCount: number;
  errorCount: number;
  warningCount: number;
  issues: InventoryConsistencyIssue[];
}

function expectedAvailableQuantity(record: SupplierStockRecord): number {
  if (record.manuallyDiscontinued) return 0;
  if (record.isStale && record.stalePolicy === "BLOCK_SALE") return 0;
  if (record.stockStatus === "UNKNOWN" || !record.lastSuccessfulSyncAt) return 0;
  return record.quantity;
}

function inspectRecord(record: SupplierStockRecord): InventoryConsistencyIssue[] {
  const issues: InventoryConsistencyIssue[] = [];
  const identity = {
    productId: record.productId,
    supplierId: record.supplierId,
    supplierOfferId: record.supplierOfferId,
  };

  const held = getTotalReservedQuantity(record.productId, record.supplierId, record.supplierOfferId);
  if (record.reservedQuantity !== held) {
    issues.push({
      ...identity,
      code: "RESERVED_QUANTITY_MISMATCH",
      severity: "ERROR",
      message: "Record reservedQuantity does not match holding reservations.",
      expected: held,
      actual: record.reservedQuantity,
    });
  }

  const recomputed = recomputeStockRecord({ ...record, reservedQuantity: held });
  const expectedAvailable = expectedAvailableQuantity(recomputed);
  if (record.availableQuantity !== expectedAvailable) {
    issues.push({
      ...identity,
      code: "AVAILABLE_QUANTITY_MISMATCH",
      severity: "ERROR",
      message: "availableQuantity does not match supplier quantity and safety flags.",
      expected: expectedAvailable,
      actual: record.availableQuantity,
    });
  }

  const expectedSaleable = calculateSaleableQuantity({
    availableQuantity: expectedAvailable,
    stockBuffer: record.stockBuffer,
    reservedQuantity: held,
    isStale: recomputed.isStale,
    stalePolicy: recomputed.stalePolicy,
    manuallyDiscontinued: record.manuallyDiscontinued,
    manuallyPaused: record.manuallyPaused,
    stockStatus: recomputed.stockStatus,
  });
  if (record.saleableQuantity !== expectedSaleable) {
    issues.push({
      ...identity,
      code: "SALEABLE_QUANTITY_MISMATCH",
      severity: "ERROR",
      message: "saleableQuantity does not match buffer, reservations, and safety flags.",
      expected: expectedSaleable,
      actual: record.saleableQuantity,
    });
  }

  if (record.quantity < 0 || record.availableQuantity < 0 || record.saleableQuantity < 0 || record.reservedQuantity < 0) {
    issues.push({
      ...identity,
      code: "NEGATIVE_QUANTITY",
      severity: "ERROR",
      message: "Inventory quantities must not be negative.",
    });
  }

  const afterBuffer = applyStockBuffer(expectedAvailable, record.stockBuffer);
  if (held > afterBuffer && !record.manuallyDiscontinued) {
    issues.push({
      ...identity,
      code: "OVER_RESERVED",
      severity: "ERROR",
      message: "Holding reservations exceed buffered supplier quantity.",
      expected: afterBuffer,
      actual: held,
    });
  }

  if (record.manuallyPaused && record.saleableQuantity > 0) {
    issues.push({
      ...identity,
      code: "PAUSED_BUT_SALEABLE",
      severity: "ERROR",
      message: "Paused offers must not remain saleable.",
      expected: 0,
      actual: record.saleableQuantity,
    });
  }

  if (recomputed.isStale !== record.isStale) {
    issues.push({
      ...identity,
      code: "STALE_FLAG_DRIFT",
      severity: "WARNING",
      message: "Stored stale flag does not match lastSuccessfulSyncAt.",
      expected: recomputed.isStale,
      actual: record.isStale,
    });
  }

  const consumedHeld = listReservations({ productId: record.productId, status: "CONSUMED" })
    .filter(
      (r) =>
        r.supplierId === record.supplierId &&
        r.supplierOfferId === record.supplierOfferId &&
        !isConsumedReservationReconciled(r.reservationId)
    )
    .reduce((sum, r) => sum + r.quantity, 0);
  if (consumedHeld > 0) {
    issues.push({
      ...identity,
      code: "CONSUMED_AWAITING_SUPPLIER_SYNC",
      severity: "WARNING",
      message: "Consumed reservations still hold stock until supplier quantity drops.",
      actual: consumedHeld,
    });
  }

  return issues;
}

export function checkStockConsistency(filter?: {
  productId?: string;
  supplierId?: string;
}): InventoryEngineResult<InventoryConsistencyReport> {
  const records = listStockRecords(filter);
  const issues = records.flatMap(inspectRecord);
  const errorCount = issues.filter((i) => i.severity === "ERROR").length;
  const warningCount = issues.filter((i) => i.severity === "WARNING").length;
  const report: InventoryConsistencyReport = {
    ok: errorCount === 0,
    checkedRecords: records.length,
    issueCount: issues.length,
    errorCount,
    warningCount,
    issues,
  };
  return inventoryOk(report, report.ok ? "CONSISTENT" : "INCONSISTENT");
}

export function repairStockConsistency(filter?: {
  productId?: string;
  supplierId?: string;
}): InventoryEngineResult<InventoryConsistencyReport> {
  const records = listStockRecords(filter);
  for (const record of records) {
    let next = attachReservedQuantity(record);
    next = recomputeStockRecord(next);
    const markets = next.marketAvailability.map((m) => m.marketId);
    next = {
      ...next,
      marketAvailability: markets.length
        ? updateMarketAvailabilityForRecord(next, markets)
        : next.marketAvailability,
      channelAvailability: updateChannelAvailabilityForRecord(next),
    };
    upsertStockRecord(next);
  }
  return checkStockConsistency(filter);
}
