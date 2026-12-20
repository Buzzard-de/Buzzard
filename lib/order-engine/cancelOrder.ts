import { getOrder, saveOrder } from "./registry";
import { rollbackReservations } from "./reservation";
import { cancelPreparedSupplierOrders } from "./fulfillment";
import { isCancellableStatus, assertOrderTransition } from "./status";
import { emitOrderEvent } from "./events";
import { recordStatusTransition } from "./audit";
import { cancelPayment } from "./payment";
import { refundOrderDryRun } from "./refunds";
import { dryRunSafetyFields } from "./result";
import type { BuzzardOrder, CreateOrderResult } from "./types";

export function cancelOrder(
  orderId: string,
  options?: { customerId?: string; actor?: string }
): CreateOrderResult {
  const id = String(orderId || "").trim();
  if (!id) {
    return { ok: false, errorCode: "VALIDATION_FAILED", errorMessage: "ORDER_ID_MISSING", ...dryRunSafetyFields() };
  }

  const order = getOrder(id);
  if (!order) {
    return { ok: false, errorCode: "ORDER_NOT_FOUND", errorMessage: "ORDER_NOT_FOUND", ...dryRunSafetyFields() };
  }

  if (options?.customerId && order.customerId !== options.customerId) {
    return { ok: false, errorCode: "UNAUTHORIZED", errorMessage: "UNAUTHORIZED", ...dryRunSafetyFields() };
  }

  if (order.status === "CANCELLED") {
    return { ok: true, order, idempotentReplay: true, ...dryRunSafetyFields() };
  }

  if (!isCancellableStatus(order.status)) {
    return {
      ok: false,
      errorCode: "VALIDATION_FAILED",
      errorMessage: `CANNOT_CANCEL_STATUS:${order.status}`,
      ...dryRunSafetyFields(),
    };
  }

  rollbackReservations(order.reservationIds);
  const cancelledSupplierOrders = cancelPreparedSupplierOrders(order);

  assertOrderTransition(order.status, "CANCELLED");

  let payment = order.payment;
  let paymentStatus = order.paymentStatus;
  if (payment && (payment.status === "PENDING" || payment.status === "AUTHORIZED")) {
    payment = cancelPayment(payment);
    paymentStatus = "CANCELLED";
  }

  const updated: BuzzardOrder = {
    ...order,
    status: "CANCELLED",
    payment,
    paymentStatus,
    fulfillmentStatus: "CANCELLED",
    supplierOrders: cancelledSupplierOrders,
    reservationIds: [],
    items: order.items.map((item) => ({ ...item, fulfillmentStatus: "CANCELLED" })),
    live: false,
    dryRun: true,
    commercial: false,
    realMoneyMovement: false,
    updatedAt: new Date().toISOString(),
  };

  saveOrder(updated);
  emitOrderEvent({
    orderId: id,
    type: "ORDER_CANCELLED",
    source: options?.actor ?? "order-engine",
  });
  emitOrderEvent({
    orderId: id,
    type: "RESERVATION_RELEASED",
    source: "order-engine",
    metadata: { reason: "CANCELLATION" },
  });
  recordStatusTransition(id, options?.actor ?? "order-engine", order.status, "CANCELLED");

  if (order.paymentStatus === "CAPTURED" || order.payment?.status === "CAPTURED") {
    refundOrderDryRun({
      orderId: id,
      reason: "ORDER_CANCELLED",
      actor: options?.actor ?? "order-engine",
    });
  }

  const finalOrder = getOrder(id) ?? updated;
  return { ok: true, order: finalOrder, ...dryRunSafetyFields() };
}
