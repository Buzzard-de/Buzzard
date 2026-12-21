/**
 * In-process links from the order engine to inventory, payment dry-run, and supplier credit.
 * Uses existing APIs only. Does not edit those modules. No real money movement.
 */
import { getReservation } from "@/lib/inventory-engine";
import { requireFromRoot } from "./finalWaveRequire";
import {
  getSupplierCreditBalance,
  recordSupplierCreditNote,
  trackSupplierCredit,
} from "@/lib/supplier-engine";
import { getOrder, saveOrder } from "./registry";
import { getPersistedReservationSnapshot, persistReservationSnapshot } from "./persistence";
import { engineFail, engineOk } from "./result";
import type { BuzzardOrder, OrderEngineResult } from "./types";

function loadPaymentService(): {
  createPaymentIntent: (input: Record<string, unknown>) => Record<string, unknown>;
  authorizePayment: (input: Record<string, unknown>) => Record<string, unknown>;
  getProviderHealth: () => Record<string, unknown>;
} | null {
  try {
    return requireFromRoot("server/lib/commerce/paymentService.js");
  } catch {
    return null;
  }
}

export interface InventoryReservationLink {
  reservationId: string;
  found: boolean;
  source: "inventory-engine" | "g03-persistent-inventory" | "order-store-snapshot" | "missing";
  persistent?: boolean;
  fallback?: boolean;
  status?: string;
  productId?: string;
  quantity?: number;
  orderId?: string;
}

export interface PaymentDryRunLink {
  orderId: string;
  paymentId?: string;
  localStatus?: string;
  providerStatus?: string;
  dryRun: true;
  live: false;
  realMoneyMovement: false;
  mockOnly: boolean;
  captured: false;
}

export interface SupplierCreditLink {
  supplierId: string;
  found: boolean;
  balance?: number;
  available?: number;
  currency?: string;
  realMoneyMovement: false;
}

function loadPersistentReservation(reservationId: string): {
  reservationId: string;
  status?: string;
  productId?: string;
  quantity?: number;
  orderId?: string;
} | null {
  try {
    const bridge = requireFromRoot<{
      getPersistentReservation: (id: string) => {
        reservationId: string;
        status?: string;
        productId?: string;
        quantity?: number;
        orderId?: string;
      } | null;
    }>("lib/inventory-engine/persistentBridge.js");
    return bridge.getPersistentReservation(reservationId);
  } catch {
    return null;
  }
}

export function snapshotOrderReservations(order: BuzzardOrder): InventoryReservationLink[] {
  return order.reservationIds.map((reservationId) => {
    const persistent = loadPersistentReservation(reservationId);
    if (persistent) {
      persistReservationSnapshot({
        reservationId,
        orderId: order.orderId,
        payload: { ...persistent },
      });
      return {
        reservationId,
        found: true,
        source: "g03-persistent-inventory" as const,
        persistent: true,
        fallback: false,
        status: persistent.status,
        productId: persistent.productId,
        quantity: persistent.quantity,
        orderId: persistent.orderId,
      };
    }
    const live = getReservation(reservationId);
    if (live) {
      persistReservationSnapshot({
        reservationId,
        orderId: order.orderId,
        payload: { ...live },
      });
      return {
        reservationId,
        found: true,
        source: "inventory-engine" as const,
        persistent: false,
        fallback: true,
        status: live.status,
        productId: live.productId,
        quantity: live.quantity,
        orderId: live.orderId,
      };
    }
    const snapshot = getPersistedReservationSnapshot(reservationId);
    if (snapshot) {
      return {
        reservationId,
        found: true,
        source: "order-store-snapshot" as const,
        persistent: false,
        fallback: true,
        status: typeof snapshot.status === "string" ? snapshot.status : undefined,
        productId: typeof snapshot.productId === "string" ? snapshot.productId : undefined,
        quantity: typeof snapshot.quantity === "number" ? snapshot.quantity : undefined,
        orderId: typeof snapshot.orderId === "string" ? snapshot.orderId : undefined,
      };
    }
    return { reservationId, found: false, source: "missing" as const };
  });
}

export function inspectInventoryReservations(orderId: string): OrderEngineResult<InventoryReservationLink[]> {
  const order = getOrder(orderId);
  if (!order) return engineFail("ORDER_NOT_FOUND", "ORDER_NOT_FOUND");
  return engineOk(snapshotOrderReservations(order), "INVENTORY_RESERVATION_LINK");
}

export function inspectPaymentDryRunStatus(orderId: string): OrderEngineResult<PaymentDryRunLink> {
  const order = getOrder(orderId);
  if (!order) return engineFail("ORDER_NOT_FOUND", "ORDER_NOT_FOUND");

  const paymentService = loadPaymentService();
  let providerStatus: string | undefined;
  let mockOnly = true;
  if (paymentService) {
    const intent = paymentService.createPaymentIntent({
      amount: order.totalGross,
      currency: order.currency,
      customerId: order.customerId,
      idempotencyKey: `order-dry-run-${order.orderId}`,
      dryRun: true,
      metadata: { orderId: order.orderId, dryRun: true },
    });
    providerStatus = typeof intent.status === "string" ? intent.status : undefined;
    mockOnly = intent.mockOnly !== false;
    if (intent.realMoneyMovement === true) {
      return engineFail("ENGINE_LINK_FAILED", "PAYMENT_REAL_MONEY_REFUSED");
    }
  }

  return engineOk(
    {
      orderId,
      paymentId: order.payment?.paymentId,
      localStatus: order.payment?.status ?? order.paymentStatus,
      providerStatus,
      dryRun: true,
      live: false,
      realMoneyMovement: false,
      mockOnly,
      captured: false,
    },
    "PAYMENT_DRY_RUN_STATUS"
  );
}

export function inspectSupplierCredit(supplierId: string): OrderEngineResult<SupplierCreditLink> {
  const tracked = trackSupplierCredit(supplierId);
  if (!tracked.ok) {
    return engineOk(
      {
        supplierId,
        found: false,
        realMoneyMovement: false,
      },
      tracked.code ?? "CREDIT_ACCOUNT_MISSING"
    );
  }
  const balance = getSupplierCreditBalance(supplierId);
  return engineOk(
    {
      supplierId,
      found: balance.ok,
      balance: balance.data?.balance,
      available: balance.data?.available,
      currency: balance.data?.currency,
      realMoneyMovement: false,
    },
    "SUPPLIER_CREDIT_LINK"
  );
}

export function recordSupplierCreditForRefund(order: BuzzardOrder, amount: number): OrderEngineResult<{
  notes: Array<{ supplierId: string; amount: number; entryId?: string }>;
  realMoneyMovement: false;
}> {
  const notes: Array<{ supplierId: string; amount: number; entryId?: string }> = [];
  const supplierIds = [...new Set(order.supplierAssignments.map((row) => row.supplierId))];
  if (supplierIds.length === 0) {
    return engineOk({ notes, realMoneyMovement: false }, "NO_SUPPLIER_CREDIT");
  }

  const share = Math.round((amount / supplierIds.length) * 100) / 100;
  for (const supplierId of supplierIds) {
    trackSupplierCredit(supplierId);
    const recorded = recordSupplierCreditNote({
      supplierId,
      amount: share > 0 ? share : amount,
      orderId: order.orderId,
      reason: "order dry-run refund supplier credit",
      currency: order.currency,
    });
    if (recorded.ok) {
      notes.push({
        supplierId,
        amount: recorded.data?.entry.amount ?? share,
        entryId: recorded.data?.entry.entryId,
      });
    }
  }

  const creditTotal = notes.reduce((sum, note) => sum + note.amount, 0);
  saveOrder({
    ...order,
    returnRefund: {
      ...order.returnRefund,
      supplierCreditAmount: Math.round((order.returnRefund.supplierCreditAmount + creditTotal) * 100) / 100,
    },
    realMoneyMovement: false,
    live: false,
    dryRun: true,
    updatedAt: new Date().toISOString(),
  });

  return engineOk({ notes, realMoneyMovement: false }, "SUPPLIER_CREDIT_NOTE_DRY_RUN");
}

export function inspectOrderEngineLinks(orderId: string): OrderEngineResult<{
  orderId: string;
  inventory: InventoryReservationLink[];
  payment: PaymentDryRunLink;
  suppliers: SupplierCreditLink[];
  live: false;
  dryRun: true;
  realMoneyMovement: false;
}> {
  const order = getOrder(orderId);
  if (!order) return engineFail("ORDER_NOT_FOUND", "ORDER_NOT_FOUND");

  const inventory = snapshotOrderReservations(order);
  const payment = inspectPaymentDryRunStatus(orderId);
  if (!payment.ok || !payment.data) {
    return engineFail(payment.code ?? "ENGINE_LINK_FAILED", payment.error ?? "PAYMENT_LINK_FAILED");
  }

  const suppliers = [...new Set(order.supplierAssignments.map((row) => row.supplierId))].map((supplierId) => {
    const link = inspectSupplierCredit(supplierId);
    return (
      link.data ?? {
        supplierId,
        found: false,
        realMoneyMovement: false as const,
      }
    );
  });

  return engineOk(
    {
      orderId,
      inventory,
      payment: payment.data,
      suppliers,
      live: false,
      dryRun: true,
      realMoneyMovement: false,
    },
    "ORDER_ENGINE_LINKS"
  );
}
