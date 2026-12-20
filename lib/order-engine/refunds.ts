import { getOrder, saveOrder } from "./registry";
import { isRefundableStatus, canTransitionOrderStatus } from "./status";
import { refundPaymentDryRun } from "./payment";
import { emitOrderEvent } from "./events";
import { recordOrderAudit, recordStatusTransition } from "./audit";
import { engineFail, engineOk } from "./result";
import type { BuzzardOrder, OrderEngineResult, OrderRefundRecord, RefundStatus } from "./types";

const refundRegistry = new Map<string, OrderRefundRecord>();
let refundPersistHook: ((refund: OrderRefundRecord) => void) | null = null;

export function setRefundPersistHook(hook: ((refund: OrderRefundRecord) => void) | null): void {
  refundPersistHook = hook;
}

export function restoreRefundRecord(record: OrderRefundRecord): void {
  refundRegistry.set(record.refundId, record);
}

export function listAllRefunds(): OrderRefundRecord[] {
  return [...refundRegistry.values()];
}

function persistRefund(record: OrderRefundRecord): OrderRefundRecord {
  refundRegistry.set(record.refundId, record);
  refundPersistHook?.(record);
  return record;
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

export function clearRefundRegistry(): void {
  refundRegistry.clear();
}

export function getRefund(refundId: string): OrderRefundRecord | undefined {
  return refundRegistry.get(refundId);
}

export function listRefundsForOrder(orderId: string): OrderRefundRecord[] {
  return [...refundRegistry.values()].filter((refund) => refund.orderId === orderId);
}

export function refundedAmountForOrder(orderId: string): number {
  return roundMoney(
    listRefundsForOrder(orderId)
      .filter((refund) => refund.status === "COMPLETED" || refund.status === "PARTIAL")
      .reduce((sum, refund) => sum + refund.amount, 0)
  );
}

function remainingRefundable(order: BuzzardOrder): number {
  return roundMoney(Math.max(0, order.totalGross - refundedAmountForOrder(order.orderId)));
}

function applyRefundToOrder(order: BuzzardOrder, amount: number, status: RefundStatus): BuzzardOrder {
  const refunded = roundMoney(refundedAmountForOrder(order.orderId));
  const fullyRefunded = refunded >= order.totalGross;
  const nextStatus = fullyRefunded
    ? "REFUNDED"
    : refunded > 0
      ? "PARTIALLY_REFUNDED"
      : order.status;

  let payment = order.payment;
  if (payment && (payment.status === "CAPTURED" || payment.status === "PARTIALLY_REFUNDED")) {
    payment = refundPaymentDryRun(payment, refunded);
  }

  const statusAfterRefund =
    order.status !== "CANCELLED" &&
    nextStatus !== order.status &&
    canTransitionOrderStatus(order.status, nextStatus)
      ? nextStatus
      : order.status;

  const updated: BuzzardOrder = {
    ...order,
    payment,
    paymentStatus: payment?.status ?? order.paymentStatus,
    status: statusAfterRefund,
    returnRefund: {
      ...order.returnRefund,
      refundStatus: fullyRefunded ? "COMPLETED" : status,
      refundAmount: refunded,
    },
    realMoneyMovement: false,
    live: false,
    dryRun: true,
    updatedAt: new Date().toISOString(),
  };

  if (updated.status !== order.status) {
    recordStatusTransition(order.orderId, "refund-engine", order.status, updated.status, {
      amount,
      realMoneyMovement: false,
    });
  }

  return saveOrder(updated);
}

export function requestRefund(input: {
  orderId: string;
  amount?: number;
  reason?: string;
  customerId?: string;
  actor?: string;
}): OrderEngineResult<OrderRefundRecord> {
  const orderId = String(input.orderId || "").trim();
  if (!orderId) return engineFail("VALIDATION_FAILED", "ORDER_ID_MISSING");

  const order = getOrder(orderId);
  if (!order) return engineFail("ORDER_NOT_FOUND", "ORDER_NOT_FOUND");

  if (input.customerId && order.customerId !== input.customerId) {
    return engineFail("UNAUTHORIZED", "UNAUTHORIZED");
  }

  if (!isRefundableStatus(order.status) && order.status !== "REFUNDED") {
    return engineFail("REFUND_NOT_ALLOWED", `REFUND_NOT_ALLOWED:${order.status}`);
  }

  const remaining = remainingRefundable(order);
  if (remaining <= 0 || order.status === "REFUNDED") {
    return engineFail("REFUND_NOT_ALLOWED", "ALREADY_FULLY_REFUNDED");
  }

  const amount = input.amount == null ? remaining : roundMoney(Number(input.amount));
  if (!Number.isFinite(amount) || amount <= 0) {
    return engineFail("REFUND_AMOUNT_INVALID", "REFUND_AMOUNT_INVALID");
  }
  if (amount > remaining) {
    return engineFail("REFUND_AMOUNT_INVALID", "REFUND_EXCEEDS_REMAINING");
  }

  const now = new Date().toISOString();
  const record: OrderRefundRecord = {
    refundId: `ref_${orderId}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    orderId,
    amount,
    currency: order.currency,
    reason: input.reason?.trim() || "CUSTOMER_REFUND",
    status: "REQUESTED",
    dryRun: true,
    live: false,
    realMoneyMovement: false,
    createdAt: now,
    updatedAt: now,
  };
  persistRefund(record);

  saveOrder({
    ...order,
    returnRefund: {
      ...order.returnRefund,
      refundStatus: "REQUESTED",
    },
    updatedAt: now,
  });

  emitOrderEvent({
    orderId,
    type: "REFUND_REQUESTED",
    source: input.actor ?? "order-engine",
    metadata: { refundId: record.refundId, amount, realMoneyMovement: false },
  });
  recordOrderAudit({
    orderId,
    actor: input.actor ?? "order-engine",
    action: "REFUND_REQUESTED",
    metadata: { refundId: record.refundId, amount, realMoneyMovement: false },
  });

  return engineOk(record, "REFUND_REQUESTED");
}

export function processRefund(input: {
  refundId: string;
  actor?: string;
}): OrderEngineResult<OrderRefundRecord> {
  const refundId = String(input.refundId || "").trim();
  if (!refundId) return engineFail("VALIDATION_FAILED", "REFUND_ID_MISSING");

  const existing = refundRegistry.get(refundId);
  if (!existing) return engineFail("ORDER_NOT_FOUND", "REFUND_NOT_FOUND");

  if (existing.status === "COMPLETED" || existing.status === "PARTIAL") {
    return engineOk(existing, "IDEMPOTENT_REPLAY");
  }

  const order = getOrder(existing.orderId);
  if (!order) return engineFail("ORDER_NOT_FOUND", "ORDER_NOT_FOUND");

  const processing: OrderRefundRecord = {
    ...existing,
    status: "PROCESSING",
    updatedAt: new Date().toISOString(),
  };
  persistRefund(processing);

  const remainingBefore = remainingRefundable(order);
  const completedStatus: RefundStatus =
    existing.amount >= remainingBefore && refundedAmountForOrder(order.orderId) + existing.amount >= order.totalGross
      ? "COMPLETED"
      : "PARTIAL";

  const completed: OrderRefundRecord = {
    ...processing,
    status: completedStatus,
    realMoneyMovement: false,
    live: false,
    dryRun: true,
    updatedAt: new Date().toISOString(),
  };
  persistRefund(completed);

  applyRefundToOrder(order, existing.amount, completedStatus);

  emitOrderEvent({
    orderId: order.orderId,
    type: "REFUND_COMPLETED",
    source: input.actor ?? "refund-engine",
    metadata: {
      refundId,
      amount: existing.amount,
      realMoneyMovement: false,
      live: false,
      dryRun: true,
    },
  });
  recordOrderAudit({
    orderId: order.orderId,
    actor: input.actor ?? "refund-engine",
    action: "REFUND_COMPLETED_DRY_RUN",
    paymentId: order.payment?.paymentId,
    metadata: { refundId, amount: existing.amount, realMoneyMovement: false },
  });

  return engineOk(completed, "REFUND_COMPLETED_DRY_RUN");
}

export function refundOrderDryRun(input: {
  orderId: string;
  amount?: number;
  reason?: string;
  actor?: string;
}): OrderEngineResult<{ refund: OrderRefundRecord; order: BuzzardOrder }> {
  const requested = requestRefund(input);
  if (!requested.ok || !requested.data) {
    return engineFail(requested.code ?? "REFUND_NOT_ALLOWED", requested.error ?? "REFUND_NOT_ALLOWED");
  }
  const processed = processRefund({ refundId: requested.data.refundId, actor: input.actor });
  if (!processed.ok || !processed.data) {
    return engineFail(processed.code ?? "REFUND_NOT_ALLOWED", processed.error ?? "REFUND_FAILED");
  }
  const order = getOrder(input.orderId);
  if (!order) return engineFail("ORDER_NOT_FOUND", "ORDER_NOT_FOUND");
  return engineOk({ refund: processed.data, order }, "REFUND_COMPLETED_DRY_RUN");
}
