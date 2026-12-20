import { getOrder, getOrdersByCustomer, listAllOrders, saveOrder } from "./registry";
import { consumeReservations } from "./reservation";
import {
  assertOrderTransition,
  canTransitionOrderStatus,
  getAllowedOrderTransitions,
} from "./status";
import { emitOrderEvent } from "./events";
import { recordOrderAudit, recordStatusTransition } from "./audit";
import { engineFail, engineOk } from "./result";
import type { BuzzardOrder, OrderEngineResult, OrderStatus } from "./types";

export interface OrderManagementView {
  order: BuzzardOrder;
  allowedTransitions: OrderStatus[];
  live: false;
  dryRun: true;
  commercial: boolean;
}

function denyCustomerMutation(order: BuzzardOrder, customerId?: string): OrderEngineResult<never> | null {
  if (customerId && order.customerId !== customerId) {
    return engineFail("UNAUTHORIZED", "UNAUTHORIZED");
  }
  return null;
}

export function getManagedOrder(
  orderId: string,
  options?: { customerId?: string }
): OrderEngineResult<OrderManagementView> {
  const id = String(orderId || "").trim();
  if (!id) return engineFail("VALIDATION_FAILED", "ORDER_ID_MISSING");
  const order = getOrder(id);
  if (!order) return engineFail("ORDER_NOT_FOUND", "ORDER_NOT_FOUND");
  const denied = denyCustomerMutation(order, options?.customerId);
  if (denied) return denied;
  return engineOk({
    order,
    allowedTransitions: getAllowedOrderTransitions(order.status),
    live: false,
    dryRun: true,
    commercial: order.commercial === true,
  });
}

export function listManagedOrders(filter?: {
  customerId?: string;
  status?: OrderStatus;
}): OrderEngineResult<BuzzardOrder[]> {
  const orders = filter?.customerId ? getOrdersByCustomer(filter.customerId) : listAllOrders();
  const filtered = filter?.status ? orders.filter((order) => order.status === filter.status) : orders;
  return engineOk(filtered);
}

export function updateOrderNotes(input: {
  orderId: string;
  notes: string;
  actor?: string;
}): OrderEngineResult<BuzzardOrder> {
  const order = getOrder(String(input.orderId || "").trim());
  if (!order) return engineFail("ORDER_NOT_FOUND", "ORDER_NOT_FOUND");
  const notes = String(input.notes ?? "").trim();
  if (notes.length > 500) return engineFail("VALIDATION_FAILED", "NOTES_TOO_LONG");
  const updated = saveOrder({
    ...order,
    notes,
    updatedAt: new Date().toISOString(),
  });
  recordOrderAudit({
    orderId: order.orderId,
    actor: input.actor ?? "order-engine",
    action: "ORDER_NOTES_UPDATED",
  });
  return engineOk(updated, "ORDER_NOTES_UPDATED");
}

export function transitionManagedOrder(input: {
  orderId: string;
  toStatus: OrderStatus;
  actor?: string;
  customerId?: string;
}): OrderEngineResult<BuzzardOrder> {
  const order = getOrder(String(input.orderId || "").trim());
  if (!order) return engineFail("ORDER_NOT_FOUND", "ORDER_NOT_FOUND");

  if (input.customerId) {
    if (order.customerId !== input.customerId) return engineFail("UNAUTHORIZED", "UNAUTHORIZED");
    return engineFail("UNAUTHORIZED", "CUSTOMER_STATUS_MUTATION_BLOCKED");
  }

  if (!canTransitionOrderStatus(order.status, input.toStatus)) {
    return engineFail("INVALID_TRANSITION", `INVALID_ORDER_TRANSITION:${order.status}->${input.toStatus}`);
  }

  assertOrderTransition(order.status, input.toStatus);

  let next: BuzzardOrder = {
    ...order,
    status: input.toStatus,
    live: false,
    dryRun: true,
    realMoneyMovement: false,
    updatedAt: new Date().toISOString(),
  };

  if (input.toStatus === "SUPPLIER_CONFIRMED") {
    next = {
      ...next,
      supplierOrders: next.supplierOrders.map((supplierOrder) => ({
        ...supplierOrder,
        status: "CONFIRMED",
        dryRun: true,
        message: "Sandbox supplier confirmation — no real supplier network dispatch",
      })),
    };
    emitOrderEvent({
      orderId: order.orderId,
      type: "SUPPLIER_ORDER_CONFIRMED",
      source: input.actor ?? "order-engine",
      metadata: { dryRun: true },
    });
  }

  if (input.toStatus === "SHIPPED") {
    consumeReservations(order.reservationIds);
    next = {
      ...next,
      fulfillmentStatus: "SHIPPED",
      reservationIds: [],
      items: next.items.map((item) => ({ ...item, fulfillmentStatus: "SHIPPED" })),
      tracking: {
        status: "NOT_ATTACHED",
        trackingStatus: "DRY_RUN_NO_LABEL",
      },
    };
    emitOrderEvent({
      orderId: order.orderId,
      type: "ORDER_SHIPPED",
      source: input.actor ?? "order-engine",
      metadata: { dryRun: true, labelPurchased: false },
    });
  }

  if (input.toStatus === "DELIVERED") {
    next = {
      ...next,
      fulfillmentStatus: "DELIVERED",
      items: next.items.map((item) => ({ ...item, fulfillmentStatus: "DELIVERED" })),
    };
    emitOrderEvent({
      orderId: order.orderId,
      type: "ORDER_DELIVERED",
      source: input.actor ?? "order-engine",
      metadata: { dryRun: true },
    });
  }

  const saved = saveOrder(next);
  recordStatusTransition(order.orderId, input.actor ?? "order-engine", order.status, input.toStatus, {
    dryRun: true,
    live: false,
  });
  return engineOk(saved, "STATUS_TRANSITION");
}

export function confirmSupplierOrder(orderId: string, actor?: string): OrderEngineResult<BuzzardOrder> {
  return transitionManagedOrder({ orderId, toStatus: "SUPPLIER_CONFIRMED", actor });
}

export function markOrderShipped(orderId: string, actor?: string): OrderEngineResult<BuzzardOrder> {
  return transitionManagedOrder({ orderId, toStatus: "SHIPPED", actor });
}

export function markOrderDelivered(orderId: string, actor?: string): OrderEngineResult<BuzzardOrder> {
  return transitionManagedOrder({ orderId, toStatus: "DELIVERED", actor });
}
