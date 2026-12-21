/**
 * Final-wave order HTTP runtime. Dry-run only. Sales stay closed.
 */
import { createOrder, createCommercialOrder } from "./createOrder";
import { cancelOrder } from "./cancelOrder";
import { getManagedOrder, listManagedOrders, transitionManagedOrder } from "./manage";
import {
  approveReturn,
  closeReturn,
  receiveReturn,
  rejectReturn,
  requestReturn,
} from "./returns";
import { refundOrderDryRun } from "./refunds";
import { getOrder } from "./registry";
import { seedOrderEngineFixtures } from "./test-fixtures";
import { attachOrderPersistence, getOrderPersistenceStatus } from "./persistence";
import { bridgeCheckout, checkoutBridgeStatus } from "./checkoutBridge";
import {
  inspectOrderEngineLinks,
  recordSupplierCreditForRefund,
  snapshotOrderReservations,
} from "./engineLinks";
import { structuredOrderError, httpStatusForOrderError } from "./errors";
import { getAllowedOrderTransitions } from "./status";
import type { CreateOrderInput, OrderStatus } from "./types";

export interface FinalWaveHttpRequest {
  method: string;
  pathname: string;
  params?: Record<string, string>;
  query?: Record<string, string>;
  body?: Record<string, unknown>;
}

export interface FinalWaveHttpResponse {
  status: number;
  body: Record<string, unknown>;
}

let bootstrapped = false;

function safetyEnvelope(extra: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    ...extra,
    ok: extra.ok === false ? false : extra.ok ?? true,
    live: false,
    dryRun: true,
    salesEnabled: false,
    stockBuy: "BLOCKED",
    realMoneyMovement: false,
    commercialCreated: false,
    labelPurchased: false,
  };
}

function ok(status: number, extra: Record<string, unknown>): FinalWaveHttpResponse {
  return { status, body: safetyEnvelope({ ok: true, ...extra }) };
}

function fail(code: string, message?: string, extra?: Record<string, unknown>): FinalWaveHttpResponse {
  const structured = structuredOrderError(code, message, extra);
  return { status: structured.httpStatus, body: { ...structured } };
}

function asString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function wantsCommercial(body: Record<string, unknown>): boolean {
  return body.commercial === true || body.orderType === "COMMERCIAL" || body.mode === "commercial";
}

export function bootstrapFinalWaveOrderRuntime(storePath?: string): Record<string, unknown> {
  seedOrderEngineFixtures();
  const persistence = attachOrderPersistence(storePath);
  bootstrapped = true;
  return safetyEnvelope({
    ok: true,
    persistence,
    checkout: checkoutBridgeStatus().data,
  });
}

function ensureReady(): void {
  if (!bootstrapped) bootstrapFinalWaveOrderRuntime();
}

function readCreateInput(body: Record<string, unknown>): CreateOrderInput {
  return {
    customerId: asString(body.customerId) || "cust_http_dry_run",
    customerEmail: asString(body.customerEmail) || "dry-run@example.com",
    marketId: asString(body.marketId) || "DE",
    channel: (asString(body.channel) || "direct") as CreateOrderInput["channel"],
    currency: asString(body.currency) || undefined,
    items: Array.isArray(body.items)
      ? (body.items as Array<{ productId: string; quantity: number }>)
      : [{ productId: asString(body.productId) || "reifen-pilot-sport", quantity: Number(body.quantity) || 1 }],
    shippingAddress: (body.shippingAddress as CreateOrderInput["shippingAddress"]) || {
      recipientName: "Dry Run",
      street: "Musterstraße",
      houseNumber: "1",
      postalCode: "10115",
      city: "Berlin",
      country: asString(body.marketId) || "DE",
    },
    billingAddress: body.billingAddress as CreateOrderInput["billingAddress"],
    idempotencyKey:
      asString(body.idempotencyKey) || `http_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    paymentMethod: asString(body.paymentMethod) || undefined,
    orderType: "DRY_RUN",
    commercial: false,
  };
}

async function handleCreate(body: Record<string, unknown>, commercialPath = false): Promise<FinalWaveHttpResponse> {
  if (commercialPath || wantsCommercial(body)) {
    await createCommercialOrder(readCreateInput({ ...body, commercial: true, orderType: "COMMERCIAL" }));
    return fail("SALES_DISABLED", "COMMERCIAL_CREATE_BLOCKED");
  }
  const created = await createOrder(readCreateInput(body));
  if (!created.ok || !created.order) {
    return fail(created.errorCode || "ORDER_CREATION_FAILED", created.errorMessage, {
      order: created.order,
    });
  }
  snapshotOrderReservations(created.order);
  const links = inspectOrderEngineLinks(created.order.orderId);
  return ok(201, {
    order: created.order,
    links: links.data,
    idempotentReplay: created.idempotentReplay === true,
  });
}

function handleGet(orderId: string, customerId?: string): FinalWaveHttpResponse {
  const managed = getManagedOrder(orderId, customerId ? { customerId } : undefined);
  if (!managed.ok || !managed.data) {
    return fail(managed.code || "ORDER_NOT_FOUND", managed.error);
  }
  const links = inspectOrderEngineLinks(orderId);
  return ok(200, { order: managed.data.order, allowedTransitions: managed.data.allowedTransitions, links: links.data });
}

function handleStatus(orderId: string): FinalWaveHttpResponse {
  const order = getOrder(orderId);
  if (!order) return fail("ORDER_NOT_FOUND", "ORDER_NOT_FOUND");
  return ok(200, {
    orderId: order.orderId,
    status: order.status,
    paymentStatus: order.paymentStatus,
    fulfillmentStatus: order.fulfillmentStatus,
    allowedTransitions: getAllowedOrderTransitions(order.status),
    links: inspectOrderEngineLinks(orderId).data,
  });
}

async function handleCheckout(body: Record<string, unknown>): Promise<FinalWaveHttpResponse> {
  if (wantsCommercial(body)) {
    return fail("SALES_DISABLED", "COMMERCIAL_CHECKOUT_BLOCKED", { checkout: "REFUSED" });
  }
  const result = await bridgeCheckout(readCreateInput(body));
  if (!result.ok || !result.order) {
    return fail(result.errorCode || "CHECKOUT_BLOCKED", result.errorMessage, { order: result.order });
  }
  snapshotOrderReservations(result.order);
  return ok(201, { checkout: "DRY_RUN", order: result.order, links: inspectOrderEngineLinks(result.order.orderId).data });
}

function handleCancel(orderId: string, body: Record<string, unknown>): FinalWaveHttpResponse {
  const cancelled = cancelOrder(orderId, {
    customerId: asString(body.customerId) || undefined,
    actor: asString(body.actor) || "final-wave-http",
  });
  if (!cancelled.ok) {
    return fail(cancelled.errorCode || "VALIDATION_FAILED", cancelled.errorMessage, { order: cancelled.order });
  }
  return ok(200, { order: cancelled.order, idempotentReplay: cancelled.idempotentReplay === true });
}

function handleReturn(orderId: string, body: Record<string, unknown>): FinalWaveHttpResponse {
  const action = asString(body.action) || "request";
  if (action === "request") {
    const requested = requestReturn({
      orderId,
      customerId: asString(body.customerId) || undefined,
      reason: asString(body.reason) || "DRY_RUN_RETURN",
      actor: asString(body.actor) || "final-wave-http",
    });
    if (!requested.ok) return fail(requested.code || "RETURN_NOT_ALLOWED", requested.error);
    return ok(200, { returnCase: requested.data?.returnCase, order: requested.data?.order });
  }

  const returnId = asString(body.returnId);
  if (!returnId) return fail("VALIDATION_FAILED", "RETURN_ID_MISSING");

  const actor = asString(body.actor) || "final-wave-http";
  const result =
    action === "approve"
      ? approveReturn({ returnId, actor })
      : action === "receive"
        ? receiveReturn({ returnId, actor })
        : action === "close"
          ? closeReturn({ returnId, actor })
          : action === "reject"
            ? rejectReturn({ returnId, actor, reason: asString(body.reason) || undefined })
            : null;
  if (!result) return fail("VALIDATION_FAILED", "UNKNOWN_RETURN_ACTION");
  if (!result.ok) return fail(result.code || "RETURN_NOT_ALLOWED", result.error);
  return ok(200, { returnCase: result.data?.returnCase, order: result.data?.order });
}

function handleRefund(orderId: string, body: Record<string, unknown>): FinalWaveHttpResponse {
  const refunded = refundOrderDryRun({
    orderId,
    amount: body.amount == null ? undefined : Number(body.amount),
    reason: asString(body.reason) || "DRY_RUN_REFUND",
    actor: asString(body.actor) || "final-wave-http",
  });
  if (!refunded.ok) return fail(refunded.code || "REFUND_NOT_ALLOWED", refunded.error);
  if (refunded.data?.order && refunded.data.refund) {
    recordSupplierCreditForRefund(refunded.data.order, refunded.data.refund.amount);
  }
  const latest = getOrder(orderId) ?? refunded.data?.order;
  return ok(200, {
    refund: refunded.data?.refund,
    order: latest,
    realMoneyMovement: false,
  });
}

function handleTransition(orderId: string, body: Record<string, unknown>): FinalWaveHttpResponse {
  const toStatus = asString(body.toStatus) as OrderStatus;
  if (!toStatus) return fail("VALIDATION_FAILED", "TO_STATUS_MISSING");
  const transitioned = transitionManagedOrder({
    orderId,
    toStatus,
    actor: asString(body.actor) || "final-wave-http",
    customerId: asString(body.customerId) || undefined,
  });
  if (!transitioned.ok) return fail(transitioned.code || "INVALID_TRANSITION", transitioned.error);
  return ok(200, { order: transitioned.data });
}

export async function handleFinalWaveOrderRequest(
  request: FinalWaveHttpRequest
): Promise<FinalWaveHttpResponse> {
  try {
    ensureReady();
    const method = request.method.toUpperCase();
    const pathname = request.pathname.replace(/\/+$/, "") || "/";
    const body = request.body ?? {};
    const params = request.params ?? {};

    if (method === "GET" && pathname === "/api/final-wave/orders/health") {
      return ok(200, {
        service: "final-wave-orders",
        persistence: getOrderPersistenceStatus(),
        checkout: checkoutBridgeStatus().data,
      });
    }

    if (method === "GET" && pathname === "/api/final-wave/orders") {
      const listed = listManagedOrders({
        customerId: request.query?.customerId,
        status: request.query?.status as OrderStatus | undefined,
      });
      return ok(200, { orders: listed.data ?? [] });
    }

    if (method === "POST" && pathname === "/api/final-wave/orders") {
      return handleCreate(body, false);
    }

    if (method === "POST" && pathname === "/api/final-wave/orders/commercial") {
      return handleCreate(body, true);
    }

    if (method === "POST" && pathname === "/api/final-wave/orders/checkout") {
      return handleCheckout(body);
    }

    const orderId = params.orderId || "";
    if (method === "GET" && pathname === `/api/final-wave/orders/${orderId}` && orderId) {
      return handleGet(orderId, request.query?.customerId);
    }
    if (method === "GET" && pathname === `/api/final-wave/orders/${orderId}/status` && orderId) {
      return handleStatus(orderId);
    }
    if (method === "POST" && pathname === `/api/final-wave/orders/${orderId}/cancel` && orderId) {
      return handleCancel(orderId, body);
    }
    if (method === "POST" && pathname === `/api/final-wave/orders/${orderId}/return` && orderId) {
      return handleReturn(orderId, body);
    }
    if (method === "POST" && pathname === `/api/final-wave/orders/${orderId}/refund` && orderId) {
      return handleRefund(orderId, body);
    }
    if (method === "POST" && pathname === `/api/final-wave/orders/${orderId}/status` && orderId) {
      return handleTransition(orderId, body);
    }

    return fail("ORDER_NOT_FOUND", "ROUTE_NOT_FOUND");
  } catch (error) {
    const code =
      error && typeof error === "object" && "code" in error
        ? String((error as { code?: string }).code)
        : "ENGINE_UNAVAILABLE";
    const message = error instanceof Error ? error.message : "ENGINE_UNAVAILABLE";
    return {
      status: httpStatusForOrderError(code),
      body: { ...structuredOrderError(code, message) },
    };
  }
}
