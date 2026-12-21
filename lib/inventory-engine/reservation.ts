import {
  getMaxReservationQuantity,
  getReservationTtlMs,
  getStockRecord,
  upsertStockRecord,
} from "./registry";
import { calculateSaleableQuantity, recomputeStockRecord } from "./stock";
import { emitStockEvent } from "./events";
import type { ReservationResult, StockReservation, SupplierStockRecord } from "./types";

const reservations = new Map<string, StockReservation>();
const reconciledConsumedIds = new Set<string>();
let reservationSeq = 0;

function isHoldingStock(reservation: StockReservation): boolean {
  if (reservation.status === "ACTIVE") return true;
  return reservation.status === "CONSUMED" && !reconciledConsumedIds.has(reservation.reservationId);
}

function nextReservationId(productId: string, nowMs: number): string {
  reservationSeq += 1;
  return `res_${productId}_${nowMs}_${reservationSeq}`;
}

export function getActiveReservations(
  productId: string,
  supplierId: string,
  supplierOfferId: string
): StockReservation[] {
  expireReservations();
  return [...reservations.values()].filter(
    (r) =>
      r.status === "ACTIVE" &&
      r.productId === productId &&
      r.supplierId === supplierId &&
      r.supplierOfferId === supplierOfferId
  );
}

export function getHoldingReservations(
  productId: string,
  supplierId: string,
  supplierOfferId: string
): StockReservation[] {
  expireReservations();
  return [...reservations.values()].filter(
    (r) =>
      isHoldingStock(r) &&
      r.productId === productId &&
      r.supplierId === supplierId &&
      r.supplierOfferId === supplierOfferId
  );
}

export function getTotalReservedQuantity(
  productId: string,
  supplierId: string,
  supplierOfferId: string
): number {
  return getHoldingReservations(productId, supplierId, supplierOfferId).reduce(
    (sum, r) => sum + r.quantity,
    0
  );
}

function expireReservations(): void {
  const now = Date.now();
  for (const [id, reservation] of reservations) {
    if (reservation.status === "ACTIVE" && new Date(reservation.expiresAt).getTime() <= now) {
      reservations.set(id, { ...reservation, status: "EXPIRED" });
      refreshRecordReservations(reservation.productId, reservation.supplierId, reservation.supplierOfferId);
    }
  }
}

function refreshRecordReservations(
  productId: string,
  supplierId: string,
  supplierOfferId: string
): void {
  const record = getStockRecord(productId, supplierId, supplierOfferId);
  if (!record) return;
  const reservedQuantity = getTotalReservedQuantity(productId, supplierId, supplierOfferId);
  const updated = recomputeStockRecord({ ...record, reservedQuantity });
  upsertStockRecord(updated);
}

function refreshLiveRecord(
  productId: string,
  supplierId: string,
  supplierOfferId: string
): SupplierStockRecord | undefined {
  const record = getStockRecord(productId, supplierId, supplierOfferId);
  if (!record) return undefined;
  const reservedQuantity = getTotalReservedQuantity(productId, supplierId, supplierOfferId);
  const updated = recomputeStockRecord({ ...record, reservedQuantity });
  upsertStockRecord(updated);
  return updated;
}

function findActiveOrderReservation(input: {
  productId: string;
  supplierId: string;
  supplierOfferId: string;
  orderId: string;
}): StockReservation | undefined {
  return [...reservations.values()].find(
    (r) =>
      r.status === "ACTIVE" &&
      r.orderId === input.orderId &&
      r.productId === input.productId &&
      r.supplierId === input.supplierId &&
      r.supplierOfferId === input.supplierOfferId
  );
}

/**
 * Create Buzzard order reservation — NOT a supplier-confirmed hold.
 * Uses in-memory atomic check for foundation overselling protection.
 */
export function createStockReservation(input: {
  productId: string;
  supplierId: string;
  supplierOfferId: string;
  quantity: number;
  orderId?: string;
}): ReservationResult {
  expireReservations();

  if (!Number.isInteger(input.quantity) || input.quantity <= 0) {
    return { ok: false, reason: "INVALID_QUANTITY" };
  }
  if (input.quantity > getMaxReservationQuantity()) return { ok: false, reason: "QUANTITY_TOO_HIGH" };

  const orderId = input.orderId ? String(input.orderId).trim() : "";
  if (!orderId) {
    return { ok: false, reason: "ORDER_ID_REQUIRED" };
  }

  const record = refreshLiveRecord(input.productId, input.supplierId, input.supplierOfferId);
  if (!record) return { ok: false, reason: "STOCK_RECORD_NOT_FOUND" };
  if (record.manuallyPaused) return { ok: false, reason: "OFFER_PAUSED" };
  if (record.manuallyDiscontinued || record.stockStatus === "DISCONTINUED") {
    return { ok: false, reason: "OFFER_DISCONTINUED" };
  }
  if (record.isStale && record.stalePolicy === "BLOCK_SALE") {
    return { ok: false, reason: "STALE_STOCK" };
  }

  const existing = findActiveOrderReservation({
    productId: input.productId,
    supplierId: input.supplierId,
    supplierOfferId: input.supplierOfferId,
    orderId,
  });
  if (existing) {
    if (existing.quantity === input.quantity) {
      return { ok: true, reservation: existing };
    }
    return { ok: false, reason: "ORDER_RESERVATION_CONFLICT" };
  }

  const currentReserved = getTotalReservedQuantity(
    input.productId,
    input.supplierId,
    input.supplierOfferId
  );

  const saleable = calculateSaleableQuantity({
    availableQuantity: record.availableQuantity,
    stockBuffer: record.stockBuffer,
    reservedQuantity: currentReserved,
    isStale: record.isStale,
    stalePolicy: record.stalePolicy,
    manuallyDiscontinued: record.manuallyDiscontinued,
    manuallyPaused: record.manuallyPaused,
    stockStatus: record.stockStatus,
  });

  if (input.quantity > saleable) {
    return { ok: false, reason: "INSUFFICIENT_SALEABLE_STOCK" };
  }

  const now = new Date();
  const reservation: StockReservation = {
    reservationId: nextReservationId(input.productId, now.getTime()),
    productId: input.productId,
    supplierId: input.supplierId,
    supplierOfferId: input.supplierOfferId,
    quantity: input.quantity,
    orderId,
    status: "ACTIVE",
    isSupplierConfirmed: false,
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + getReservationTtlMs()).toISOString(),
  };

  reservations.set(reservation.reservationId, reservation);
  refreshRecordReservations(input.productId, input.supplierId, input.supplierOfferId);

  emitStockEvent({
    type: "STOCK_CHANGED",
    productId: input.productId,
    supplierId: input.supplierId,
    supplierOfferId: input.supplierOfferId,
    source: "reservation",
    metadata: { action: "RESERVE", quantity: input.quantity, orderId },
  });

  return { ok: true, reservation };
}

export function releaseReservation(reservationId: string): ReservationResult {
  expireReservations();
  const reservation = reservations.get(reservationId);
  if (!reservation) return { ok: false, reason: "RESERVATION_NOT_FOUND" };
  if (reservation.status !== "ACTIVE") return { ok: false, reason: "RESERVATION_NOT_ACTIVE" };

  reservations.set(reservationId, { ...reservation, status: "RELEASED" });
  refreshRecordReservations(reservation.productId, reservation.supplierId, reservation.supplierOfferId);
  return { ok: true, reservation: { ...reservation, status: "RELEASED" } };
}

export function consumeReservation(reservationId: string): ReservationResult {
  expireReservations();
  const reservation = reservations.get(reservationId);
  if (!reservation) return { ok: false, reason: "RESERVATION_NOT_FOUND" };
  if (reservation.status !== "ACTIVE") return { ok: false, reason: "RESERVATION_NOT_ACTIVE" };

  reservations.set(reservationId, { ...reservation, status: "CONSUMED" });
  // Consumed units stay held until a later supplier sync reports the drop.
  refreshRecordReservations(reservation.productId, reservation.supplierId, reservation.supplierOfferId);
  emitStockEvent({
    type: "STOCK_CHANGED",
    productId: reservation.productId,
    supplierId: reservation.supplierId,
    supplierOfferId: reservation.supplierOfferId,
    source: "reservation",
    metadata: { action: "CONSUME", quantity: reservation.quantity, orderId: reservation.orderId },
  });
  return { ok: true, reservation: { ...reservation, status: "CONSUMED" } };
}

export function cancelReservation(reservationId: string): ReservationResult {
  expireReservations();
  const reservation = reservations.get(reservationId);
  if (!reservation) return { ok: false, reason: "RESERVATION_NOT_FOUND" };
  if (reservation.status !== "ACTIVE") return { ok: false, reason: "RESERVATION_NOT_ACTIVE" };

  reservations.set(reservationId, { ...reservation, status: "CANCELLED" });
  refreshRecordReservations(reservation.productId, reservation.supplierId, reservation.supplierOfferId);
  return { ok: true, reservation: { ...reservation, status: "CANCELLED" } };
}

/**
 * Release consumed holds after supplier-reported quantity drops.
 * Local/dry-run only — does not purchase or confirm supplier stock.
 */
export function reconcileConsumedReservations(
  productId: string,
  supplierId: string,
  supplierOfferId: string,
  previousQuantity: number,
  newQuantity: number
): number {
  let remainingDrop = Math.max(0, previousQuantity - newQuantity);
  if (remainingDrop <= 0) return 0;

  const pending = [...reservations.values()]
    .filter(
      (r) =>
        r.status === "CONSUMED" &&
        !reconciledConsumedIds.has(r.reservationId) &&
        r.productId === productId &&
        r.supplierId === supplierId &&
        r.supplierOfferId === supplierOfferId
    )
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  let released = 0;
  for (const reservation of pending) {
    if (remainingDrop < reservation.quantity) break;
    reconciledConsumedIds.add(reservation.reservationId);
    remainingDrop -= reservation.quantity;
    released += reservation.quantity;
  }

  if (released > 0) {
    refreshRecordReservations(productId, supplierId, supplierOfferId);
  }
  return released;
}

export function clearAllReservations(): void {
  reservations.clear();
  reconciledConsumedIds.clear();
  reservationSeq = 0;
}

export function getReservation(reservationId: string): StockReservation | undefined {
  expireReservations();
  return reservations.get(reservationId);
}

export function listReservations(filter?: { productId?: string; status?: StockReservation["status"] }): StockReservation[] {
  expireReservations();
  return [...reservations.values()].filter((r) => {
    if (filter?.productId && r.productId !== filter.productId) return false;
    if (filter?.status && r.status !== filter.status) return false;
    return true;
  });
}

export function attachReservedQuantity(record: SupplierStockRecord): SupplierStockRecord {
  const reservedQuantity = getTotalReservedQuantity(
    record.productId,
    record.supplierId,
    record.supplierOfferId
  );
  return recomputeStockRecord({ ...record, reservedQuantity });
}

export function isConsumedReservationReconciled(reservationId: string): boolean {
  return reconciledConsumedIds.has(reservationId);
}
