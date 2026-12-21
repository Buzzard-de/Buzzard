import { getOrder, saveOrder } from "./registry";
import { assertOrderTransition, canTransitionOrderStatus, isReturnableStatus } from "./status";
import { emitOrderEvent } from "./events";
import { recordOrderAudit, recordStatusTransition } from "./audit";
import { engineFail, engineOk } from "./result";
import type {
  BuzzardOrder,
  OrderEngineResult,
  OrderReturnCase,
  ReturnLineRequest,
  ReturnRefundFoundation,
} from "./types";

const returnRegistry = new Map<string, OrderReturnCase>();
let returnPersistHook: ((returnCase: OrderReturnCase) => void) | null = null;

export function setReturnPersistHook(hook: ((returnCase: OrderReturnCase) => void) | null): void {
  returnPersistHook = hook;
}

export function restoreReturnCase(returnCase: OrderReturnCase): void {
  returnRegistry.set(returnCase.returnId, returnCase);
}

export function listAllReturnCases(): OrderReturnCase[] {
  return [...returnRegistry.values()];
}

function persistReturnCase(returnCase: OrderReturnCase): void {
  returnRegistry.set(returnCase.returnId, returnCase);
  returnPersistHook?.(returnCase);
}

/** Default return/refund foundation — extension point for future Returns Engine. */
export function createReturnRefundFoundation(): ReturnRefundFoundation {
  return {
    returnStatus: "NONE",
    refundStatus: "NONE",
    refundAmount: 0,
    supplierRefundAmount: 0,
    supplierCreditAmount: 0,
    returnShippingCost: 0,
    buzzardRefundLoss: 0,
  };
}

/**
 * Financial chain visibility (NOT implemented — foundation only):
 * Customer Refund → Supplier Credit/Refund → Return Shipping → Marketplace Refund → Buzzard Loss
 */
export function documentRefundChain(): string {
  return [
    "Customer Refund",
    "Supplier Credit / Supplier Refund",
    "Return Shipping",
    "Marketplace Refund",
    "Buzzard Final Loss / Profit",
  ].join(" → ");
}

export function initReturnRequest(foundation: ReturnRefundFoundation): ReturnRefundFoundation {
  return {
    ...foundation,
    returnStatus: "REQUESTED",
    refundStatus: "REQUESTED",
  };
}

export function clearReturnRegistry(): void {
  returnRegistry.clear();
}

export function getReturnCase(returnId: string): OrderReturnCase | undefined {
  return returnRegistry.get(returnId);
}

export function getReturnCaseForOrder(orderId: string): OrderReturnCase | undefined {
  return [...returnRegistry.values()].find((entry) => entry.orderId === orderId);
}

function persistReturn(order: BuzzardOrder, next: OrderReturnCase, orderStatus = order.status): BuzzardOrder {
  persistReturnCase(next);
  return saveOrder({
    ...order,
    status: orderStatus,
    returnRefund: {
      ...order.returnRefund,
      returnStatus: next.status,
      refundStatus:
        next.status === "REJECTED"
          ? order.returnRefund.refundStatus
          : order.returnRefund.refundStatus === "NONE"
            ? "REQUESTED"
            : order.returnRefund.refundStatus,
    },
    updatedAt: new Date().toISOString(),
  });
}

function normalizeReturnItems(order: BuzzardOrder, items?: ReturnLineRequest[]): ReturnLineRequest[] | { error: string } {
  const requested: ReturnLineRequest[] =
    items && items.length > 0
      ? items
      : order.items.map((item) => ({ productId: item.productId, quantity: item.quantity }));
  const normalized: ReturnLineRequest[] = [];
  for (const line of requested) {
    const orderItem = order.items.find((item) => item.productId === line.productId);
    if (!orderItem) return { error: `UNKNOWN_RETURN_ITEM:${line.productId}` };
    if (!Number.isInteger(line.quantity) || line.quantity <= 0 || line.quantity > orderItem.quantity) {
      return { error: "INVALID_RETURN_QUANTITY" };
    }
    normalized.push({ productId: line.productId, quantity: line.quantity, reason: line.reason });
  }
  return normalized;
}

export function requestReturn(input: {
  orderId: string;
  customerId?: string;
  reason?: string;
  items?: ReturnLineRequest[];
  actor?: string;
}): OrderEngineResult<{ order: BuzzardOrder; returnCase: OrderReturnCase }> {
  const orderId = String(input.orderId || "").trim();
  if (!orderId) return engineFail("VALIDATION_FAILED", "ORDER_ID_MISSING");
  if (!input.reason?.trim()) return engineFail("VALIDATION_FAILED", "RETURN_REASON_MISSING");

  const order = getOrder(orderId);
  if (!order) return engineFail("ORDER_NOT_FOUND", "ORDER_NOT_FOUND");
  if (input.customerId && order.customerId !== input.customerId) {
    return engineFail("UNAUTHORIZED", "UNAUTHORIZED");
  }
  if (!isReturnableStatus(order.status)) {
    return engineFail("RETURN_NOT_ALLOWED", `RETURN_NOT_ALLOWED:${order.status}`);
  }

  const existing = getReturnCaseForOrder(orderId);
  if (existing && existing.status !== "REJECTED" && existing.status !== "CLOSED") {
    return engineOk({ order, returnCase: existing }, "IDEMPOTENT_REPLAY");
  }

  const items = normalizeReturnItems(order, input.items);
  if ("error" in items) return engineFail("VALIDATION_FAILED", items.error);

  if (!canTransitionOrderStatus(order.status, "RETURN_REQUESTED")) {
    return engineFail("INVALID_TRANSITION", `INVALID_ORDER_TRANSITION:${order.status}->RETURN_REQUESTED`);
  }

  const now = new Date().toISOString();
  const returnCase: OrderReturnCase = {
    returnId: `ret_${orderId}_${Date.now()}`,
    orderId,
    customerId: order.customerId,
    reason: input.reason.trim(),
    items,
    status: "REQUESTED",
    previousOrderStatus: order.status,
    createdAt: now,
    updatedAt: now,
    dryRun: true,
    live: false,
  };

  assertOrderTransition(order.status, "RETURN_REQUESTED");
  const updated = persistReturn(
    {
      ...order,
      returnRefund: initReturnRequest(order.returnRefund),
    },
    returnCase,
    "RETURN_REQUESTED"
  );

  emitOrderEvent({
    orderId,
    type: "RETURN_REQUESTED",
    source: input.actor ?? "order-engine",
    metadata: { returnId: returnCase.returnId, reason: returnCase.reason },
  });
  recordStatusTransition(orderId, input.actor ?? "order-engine", order.status, "RETURN_REQUESTED");

  return engineOk({ order: updated, returnCase }, "RETURN_REQUESTED");
}

function loadOpenReturn(returnId: string): { order: BuzzardOrder; returnCase: OrderReturnCase } | OrderEngineResult<never> {
  const returnCase = returnRegistry.get(returnId);
  if (!returnCase) return engineFail("ORDER_NOT_FOUND", "RETURN_NOT_FOUND");
  const order = getOrder(returnCase.orderId);
  if (!order) return engineFail("ORDER_NOT_FOUND", "ORDER_NOT_FOUND");
  return { order, returnCase };
}

export function approveReturn(input: {
  returnId: string;
  actor?: string;
}): OrderEngineResult<{ order: BuzzardOrder; returnCase: OrderReturnCase }> {
  const loaded = loadOpenReturn(String(input.returnId || "").trim());
  if ("ok" in loaded) return loaded;
  if (loaded.returnCase.status !== "REQUESTED") {
    return engineFail("RETURN_NOT_ALLOWED", `CANNOT_APPROVE_RETURN:${loaded.returnCase.status}`);
  }
  const next: OrderReturnCase = {
    ...loaded.returnCase,
    status: "APPROVED",
    updatedAt: new Date().toISOString(),
  };
  const order = persistReturn(loaded.order, next);
  recordOrderAudit({
    orderId: order.orderId,
    actor: input.actor ?? "order-engine",
    action: "RETURN_APPROVED",
    metadata: { returnId: next.returnId },
  });
  return engineOk({ order, returnCase: next }, "RETURN_APPROVED");
}

export function rejectReturn(input: {
  returnId: string;
  actor?: string;
  reason?: string;
}): OrderEngineResult<{ order: BuzzardOrder; returnCase: OrderReturnCase }> {
  const loaded = loadOpenReturn(String(input.returnId || "").trim());
  if ("ok" in loaded) return loaded;
  if (loaded.returnCase.status !== "REQUESTED" && loaded.returnCase.status !== "APPROVED") {
    return engineFail("RETURN_NOT_ALLOWED", `CANNOT_REJECT_RETURN:${loaded.returnCase.status}`);
  }

  const restoreStatus = loaded.returnCase.previousOrderStatus;
  const next: OrderReturnCase = {
    ...loaded.returnCase,
    status: "REJECTED",
    updatedAt: new Date().toISOString(),
  };
  persistReturnCase(next);

  let orderStatus = loaded.order.status;
  if (canTransitionOrderStatus(loaded.order.status, restoreStatus)) {
    orderStatus = restoreStatus;
    recordStatusTransition(loaded.order.orderId, input.actor ?? "order-engine", loaded.order.status, restoreStatus, {
      reason: input.reason ?? "RETURN_REJECTED",
    });
  }

  const order = saveOrder({
    ...loaded.order,
    status: orderStatus,
    returnRefund: {
      ...loaded.order.returnRefund,
      returnStatus: "REJECTED",
      refundStatus: loaded.order.returnRefund.refundAmount > 0 ? loaded.order.returnRefund.refundStatus : "NONE",
    },
    updatedAt: new Date().toISOString(),
  });

  recordOrderAudit({
    orderId: order.orderId,
    actor: input.actor ?? "order-engine",
    action: "RETURN_REJECTED",
    metadata: { returnId: next.returnId, reason: input.reason },
  });

  return engineOk({ order, returnCase: next }, "RETURN_REJECTED");
}

export function receiveReturn(input: {
  returnId: string;
  actor?: string;
}): OrderEngineResult<{ order: BuzzardOrder; returnCase: OrderReturnCase }> {
  const loaded = loadOpenReturn(String(input.returnId || "").trim());
  if ("ok" in loaded) return loaded;
  if (loaded.returnCase.status !== "APPROVED") {
    return engineFail("RETURN_NOT_ALLOWED", `CANNOT_RECEIVE_RETURN:${loaded.returnCase.status}`);
  }
  if (!canTransitionOrderStatus(loaded.order.status, "RETURNED")) {
    return engineFail("INVALID_TRANSITION", `INVALID_ORDER_TRANSITION:${loaded.order.status}->RETURNED`);
  }

  const next: OrderReturnCase = {
    ...loaded.returnCase,
    status: "RECEIVED",
    updatedAt: new Date().toISOString(),
  };
  assertOrderTransition(loaded.order.status, "RETURNED");
  const order = persistReturn(loaded.order, next, "RETURNED");
  recordStatusTransition(order.orderId, input.actor ?? "order-engine", loaded.order.status, "RETURNED");
  return engineOk({ order, returnCase: next }, "RETURN_RECEIVED");
}

export function closeReturn(input: {
  returnId: string;
  actor?: string;
}): OrderEngineResult<{ order: BuzzardOrder; returnCase: OrderReturnCase }> {
  const loaded = loadOpenReturn(String(input.returnId || "").trim());
  if ("ok" in loaded) return loaded;
  if (loaded.returnCase.status !== "RECEIVED" && loaded.returnCase.status !== "REJECTED") {
    return engineFail("RETURN_NOT_ALLOWED", `CANNOT_CLOSE_RETURN:${loaded.returnCase.status}`);
  }
  const next: OrderReturnCase = {
    ...loaded.returnCase,
    status: "CLOSED",
    updatedAt: new Date().toISOString(),
  };
  const order = persistReturn(loaded.order, next);
  recordOrderAudit({
    orderId: order.orderId,
    actor: input.actor ?? "order-engine",
    action: "RETURN_CLOSED",
    metadata: { returnId: next.returnId },
  });
  return engineOk({ order, returnCase: next }, "RETURN_CLOSED");
}
