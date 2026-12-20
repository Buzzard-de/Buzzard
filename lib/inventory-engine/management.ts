import { getStockAvailability } from "./availability";
import { checkStockConsistency, repairStockConsistency } from "./consistency";
import {
  inventoryFail,
  inventoryOk,
  requestStockBuy,
  type InventoryEngineResult,
} from "./contract";
import { getInventoryMonitoringSnapshot } from "./monitoring";
import { getStockRecord, listStockRecords } from "./registry";
import {
  cancelReservation,
  consumeReservation,
  createStockReservation,
  getReservation,
  listReservations,
  releaseReservation,
} from "./reservation";
import {
  markOfferDiscontinued,
  pauseOffer,
  processSupplierStockUpdate,
  processSupplierSyncFailure,
  resumeOffer,
  runInventoryStockSync,
} from "./sync";
import type {
  StockReservation,
  StockSyncResult,
  StockSyncType,
  StockUpdateInput,
  SupplierStockRecord,
} from "./types";

export interface LocalStockSyncInput {
  supplierId: string;
  records: Array<{
    supplierSku: string;
    rawQuantity: unknown;
    ean?: string;
    discontinued?: boolean;
  }>;
  syncType?: StockSyncType;
}

/** Local/dry-run supplier stock synchronization. Never calls a live supplier API. */
export async function syncSupplierStockLocal(
  input: LocalStockSyncInput
): Promise<InventoryEngineResult<StockSyncResult & { live: false; dryRun: true; purchased: false }>> {
  if (!input.supplierId?.trim()) {
    return inventoryFail("SUPPLIER_ID_MISSING", "supplierId is required for local stock sync.");
  }
  const result = await runInventoryStockSync(
    input.supplierId,
    input.records,
    input.syncType ?? "FULL_STOCK_SYNC"
  );
  return inventoryOk(
    { ...result, live: false, dryRun: true, purchased: false },
    result.productsFailed > 0 ? "SYNC_PARTIAL" : "SYNC_OK"
  );
}

export function applyLocalSupplierStockUpdate(
  input: StockUpdateInput
): InventoryEngineResult<SupplierStockRecord> {
  const result = processSupplierStockUpdate({
    ...input,
    source: input.source || "local-dry-run",
  });
  if (!result.ok || !result.record) {
    return inventoryFail(result.errors?.[0] ?? "UPDATE_FAILED", result.errors?.join(", ") ?? "Stock update failed.");
  }
  return inventoryOk(result.record, "STOCK_UPDATED");
}

export function recordLocalSyncFailure(input: {
  productId: string;
  supplierId: string;
  supplierOfferId: string;
  source?: string;
  error: string;
}): InventoryEngineResult<SupplierStockRecord> {
  const result = processSupplierSyncFailure({
    ...input,
    source: input.source ?? "local-dry-run",
  });
  if (!result.ok || !result.record) {
    return inventoryFail(result.errors?.[0] ?? "SYNC_FAILURE_UNRECORDED", result.errors?.join(", ") ?? "Sync failure not recorded.");
  }
  return inventoryOk(result.record, "SYNC_FAILURE_RETAINED");
}

export function listInventoryRecords(filter?: {
  productId?: string;
  supplierId?: string;
}): InventoryEngineResult<SupplierStockRecord[]> {
  return inventoryOk(listStockRecords(filter));
}

export function getInventoryRecord(input: {
  productId: string;
  supplierId: string;
  supplierOfferId: string;
}): InventoryEngineResult<SupplierStockRecord> {
  const record = getStockRecord(input.productId, input.supplierId, input.supplierOfferId);
  if (!record) return inventoryFail("STOCK_RECORD_NOT_FOUND", "Inventory record not found.");
  return inventoryOk(record);
}

export function pauseInventoryOffer(input: {
  productId: string;
  supplierId: string;
  supplierOfferId: string;
}): InventoryEngineResult<SupplierStockRecord> {
  const result = pauseOffer(input.productId, input.supplierId, input.supplierOfferId);
  if (!result.ok || !result.record) {
    return inventoryFail(result.errors?.[0] ?? "PAUSE_FAILED", result.errors?.join(", ") ?? "Pause failed.");
  }
  return inventoryOk(result.record, "OFFER_PAUSED");
}

export function resumeInventoryOffer(input: {
  productId: string;
  supplierId: string;
  supplierOfferId: string;
}): InventoryEngineResult<SupplierStockRecord> {
  const result = resumeOffer(input.productId, input.supplierId, input.supplierOfferId);
  if (!result.ok || !result.record) {
    return inventoryFail(result.errors?.[0] ?? "RESUME_FAILED", result.errors?.join(", ") ?? "Resume failed.");
  }
  return inventoryOk(result.record, "OFFER_RESUMED");
}

export function discontinueInventoryOffer(input: {
  productId: string;
  supplierId: string;
  supplierOfferId: string;
}): InventoryEngineResult<SupplierStockRecord> {
  const result = markOfferDiscontinued(input.productId, input.supplierId, input.supplierOfferId);
  if (!result.ok || !result.record) {
    return inventoryFail(result.errors?.[0] ?? "DISCONTINUE_FAILED", result.errors?.join(", ") ?? "Discontinue failed.");
  }
  return inventoryOk(result.record, "OFFER_DISCONTINUED");
}

export function reserveStockLocal(input: {
  productId: string;
  supplierId: string;
  supplierOfferId: string;
  quantity: number;
  orderId?: string;
}): InventoryEngineResult<StockReservation> {
  const result = createStockReservation(input);
  if (!result.ok || !result.reservation) {
    return inventoryFail(result.reason ?? "RESERVATION_FAILED", result.reason ?? "Reservation failed.");
  }
  return inventoryOk(result.reservation, "RESERVED");
}

export function releaseStockLocal(reservationId: string): InventoryEngineResult<StockReservation> {
  const result = releaseReservation(reservationId);
  if (!result.ok || !result.reservation) {
    return inventoryFail(result.reason ?? "RELEASE_FAILED", result.reason ?? "Release failed.");
  }
  return inventoryOk(result.reservation, "RELEASED");
}

export function consumeStockLocal(reservationId: string): InventoryEngineResult<StockReservation> {
  const result = consumeReservation(reservationId);
  if (!result.ok || !result.reservation) {
    return inventoryFail(result.reason ?? "CONSUME_FAILED", result.reason ?? "Consume failed.");
  }
  return inventoryOk(result.reservation, "CONSUMED");
}

export function cancelStockLocal(reservationId: string): InventoryEngineResult<StockReservation> {
  const result = cancelReservation(reservationId);
  if (!result.ok || !result.reservation) {
    return inventoryFail(result.reason ?? "CANCEL_FAILED", result.reason ?? "Cancel failed.");
  }
  return inventoryOk(result.reservation, "CANCELLED");
}

export function getInventoryReservation(reservationId: string): InventoryEngineResult<StockReservation> {
  const reservation = getReservation(reservationId);
  if (!reservation) return inventoryFail("RESERVATION_NOT_FOUND", "Reservation not found.");
  return inventoryOk(reservation);
}

export function listInventoryReservations(filter?: {
  productId?: string;
  status?: StockReservation["status"];
}): InventoryEngineResult<StockReservation[]> {
  return inventoryOk(listReservations(filter));
}

export function getInventoryManagementOverview(filter?: {
  productId?: string;
  supplierId?: string;
}): InventoryEngineResult<{
  records: SupplierStockRecord[];
  monitoring: ReturnType<typeof getInventoryMonitoringSnapshot>["data"];
  consistency: ReturnType<typeof checkStockConsistency>["data"];
  availabilityExample?: ReturnType<typeof getStockAvailability>["data"];
}> {
  const records = listStockRecords(filter);
  return inventoryOk({
    records,
    monitoring: getInventoryMonitoringSnapshot(filter).data,
    consistency: checkStockConsistency(filter).data,
  });
}

export {
  checkStockConsistency,
  repairStockConsistency,
  getInventoryMonitoringSnapshot,
  getStockAvailability,
  requestStockBuy,
};
