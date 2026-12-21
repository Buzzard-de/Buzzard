import {
  createStockReservation,
  releaseReservation,
  consumeReservation,
} from "@/lib/inventory-engine";
import { requireFromRoot } from "./finalWaveRequire";
import type { OrderErrorCode } from "./types";

export interface ReservationAttempt {
  productId: string;
  supplierId: string;
  supplierOfferId: string;
  quantity: number;
  orderId: string;
}

export interface ReservationBatchResult {
  ok: boolean;
  reservationIds: string[];
  errorCode?: OrderErrorCode;
  errorMessage?: string;
}

type PersistentBridge = {
  hasPersistentOffer: (query: Record<string, unknown>) => boolean;
  reservePersistentStock: (input: Record<string, unknown>) => {
    ok?: boolean;
    code?: string;
    error?: string;
    data?: { reservationId?: string };
  } | null;
  releasePersistentStock: (reservationId: string) => { ok?: boolean } | null;
  consumePersistentStock: (reservationId: string) => { ok?: boolean } | null;
};

function salesUnlocked(): boolean {
  const sales = String(process.env.BUZZARD_SALES_ENABLED || "0").trim().toLowerCase();
  return sales === "1" || sales === "true";
}

function g03StoreRequired(): boolean {
  return Boolean(String(process.env.BUZZARD_FINAL_WAVE_G03_DB || "").trim());
}

function loadPersistentBridge(): PersistentBridge | null {
  try {
    return requireFromRoot<PersistentBridge>("lib/inventory-engine/persistentBridge.js");
  } catch {
    return null;
  }
}

export async function reserveInventoryForOrder(
  attempts: ReservationAttempt[]
): Promise<ReservationBatchResult> {
  const reservationIds: string[] = [];
  const bridge = loadPersistentBridge();

  for (const attempt of attempts) {
    if (bridge?.hasPersistentOffer({ ...attempt })) {
      const persistent = bridge.reservePersistentStock({
        productId: attempt.productId,
        supplierId: attempt.supplierId,
        supplierOfferId: attempt.supplierOfferId,
        quantity: attempt.quantity,
        orderId: attempt.orderId,
      });
      const reservationId = persistent?.data?.reservationId;
      if (!persistent || persistent.ok !== true || !reservationId) {
        rollbackReservations(reservationIds);
        const reason = persistent?.code || persistent?.error || "RESERVATION_FAILED";
        return {
          ok: false,
          reservationIds: [],
          errorCode: reason === "INSUFFICIENT_SALEABLE_STOCK" ? "OUT_OF_STOCK" : "RESERVATION_FAILED",
          errorMessage: reason,
        };
      }
      reservationIds.push(reservationId);
      continue;
    }

    if (g03StoreRequired()) {
      rollbackReservations(reservationIds);
      return {
        ok: false,
        reservationIds: [],
        errorCode: "RESERVATION_FAILED",
        errorMessage: "G03_RECORD_REQUIRED",
      };
    }

    if (salesUnlocked()) {
      rollbackReservations(reservationIds);
      return {
        ok: false,
        reservationIds: [],
        errorCode: "RESERVATION_FAILED",
        errorMessage: "FALLBACK_RESERVATION_NOT_COMMERCIAL",
      };
    }

    const result = createStockReservation({
      productId: attempt.productId,
      supplierId: attempt.supplierId,
      supplierOfferId: attempt.supplierOfferId,
      quantity: attempt.quantity,
      orderId: attempt.orderId,
    });

    if (!result.ok || !result.reservation) {
      rollbackReservations(reservationIds);
      const reason = result.reason ?? "RESERVATION_FAILED";
      return {
        ok: false,
        reservationIds: [],
        errorCode: reason === "INSUFFICIENT_SALEABLE_STOCK" ? "OUT_OF_STOCK" : "RESERVATION_FAILED",
        errorMessage: reason,
      };
    }

    reservationIds.push(result.reservation.reservationId);
  }

  return { ok: true, reservationIds };
}

export function rollbackReservations(reservationIds: string[]): void {
  const bridge = loadPersistentBridge();
  for (const id of reservationIds) {
    const persistent = bridge?.releasePersistentStock(id);
    if (persistent && persistent.ok === true) continue;
    releaseReservation(id);
  }
}

export function consumeReservations(reservationIds: string[]): void {
  const bridge = loadPersistentBridge();
  for (const id of reservationIds) {
    const persistent = bridge?.consumePersistentStock(id);
    if (persistent && persistent.ok === true) continue;
    consumeReservation(id);
  }
}
