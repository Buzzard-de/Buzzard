/**
 * Part 8 — Order foundation (commercial orders blocked when SALES=0)
 */
const crypto = require("crypto");
const { db } = require("../db");
const {
  ORDER_STATUS,
  ORDER_TYPE,
  ORDER_TRANSITIONS,
  canTransitionOrder,
  isCommercialOrderType,
} = require("../../core/commerceConstants");
const {
  assertCanCreateOrder,
  assertCanSubmitSupplierOrder,
  logCommerceBlock,
} = require("./commerceGuards");
const { logSecurityEvent } = require("../securityLog");
const { listAudit } = require("../coreAudit");

function newId(prefix) {
  return `${prefix}_${crypto.randomBytes(8).toString("hex")}`;
}

function parseJson(val, fallback = {}) {
  try {
    return JSON.parse(val || "{}");
  } catch {
    return fallback;
  }
}

function mapOrder(row) {
  return {
    id: row.id,
    checkoutId: row.checkout_id,
    customerId: row.customer_id,
    orderType: row.order_type,
    status: row.status,
    paymentStatus: row.payment_status,
    fulfillmentStatus: row.fulfillment_status,
    currency: row.currency,
    subtotal: row.subtotal,
    shipping: row.shipping,
    tax: row.tax,
    discount: row.discount,
    total: row.total,
    items: parseJson(row.items_json, []),
    metadata: parseJson(row.metadata_json, {}),
    createdAt: row.created_at,
    isCommercial: isCommercialOrderType(row.order_type),
  };
}

function createOrderFromCheckout({ checkout, payment, orderType, req }) {
  const block = assertCanCreateOrder({ orderType, req });
  if (block && isCommercialOrderType(orderType)) return block;

  const { evaluateOrderCheckpoint, assertCheckpointClear } = require("../compliance/complianceControl");
  const sanctions = evaluateOrderCheckpoint({
    country: checkout.shipping?.address?.country,
    customerId: checkout.customerId,
    orderId: checkout.id,
    product: "checkout-order",
    endUser: checkout.customerId || "UNKNOWN",
  });
  const sanctionsBlock = assertCheckpointClear(sanctions);
  if (sanctionsBlock.blocked && isCommercialOrderType(orderType)) {
    return {
      error: sanctionsBlock.code,
      code: sanctionsBlock.code,
      status: 403,
      blocked: true,
      created: false,
      sanctionsClear: false,
    };
  }

  if (!isCommercialOrderType(orderType)) {
    const commercialCount = db
      .prepare("SELECT COUNT(*) n FROM commerce_orders WHERE order_type = ?")
      .get(ORDER_TYPE.COMMERCIAL).n;
    if (commercialCount > 0 && !require("../salesMode").isSalesEnabled()) {
      logSecurityEvent({
        type: "order_creation_blocked",
        success: false,
        detail: { reason: "commercial_orders_exist_while_sales_disabled" },
      });
    }
  }

  const totals = checkout.totals || {};
  const cartService = require("./cartService");
  const cart = cartService.getCart(checkout.cartId);
  const items = (cart.items || []).map((i) => ({
    productId: i.productId,
    variantId: i.variantId,
    sku: i.sku,
    title: i.title,
    quantity: i.quantity,
    priceSnapshot: i.priceSnapshot,
    lineTotal: i.lineTotal,
  }));

  const id = newId("ord");
  const status = isCommercialOrderType(orderType) ? ORDER_STATUS.PENDING : ORDER_STATUS.CONFIRMED;

  db.prepare(`
    INSERT INTO commerce_orders(
      id, checkout_id, customer_id, order_type, status, payment_status, fulfillment_status,
      currency, subtotal, shipping, tax, discount, total, items_json, metadata_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    checkout.id,
    checkout.customerId,
    orderType,
    status,
    payment?.status || "NONE",
    "NONE",
    totals.currency || "EUR",
    totals.subtotal || 0,
    totals.shipping || 0,
    totals.tax || 0,
    totals.discount || 0,
    totals.total || 0,
    JSON.stringify(items),
    JSON.stringify({
      dryRun: !isCommercialOrderType(orderType),
      paymentReference: payment?.reference,
      realMoneyMovement: false,
      supplierOrderSubmitted: false,
    })
  );

  return mapOrder(db.prepare("SELECT * FROM commerce_orders WHERE id = ?").get(id));
}

function getOrder(orderId, ctx = {}) {
  const row = db.prepare("SELECT * FROM commerce_orders WHERE id = ?").get(orderId);
  if (!row) return { error: "order_not_found", status: 404 };

  const { assertCustomerResourceAccess } = require("./commerceGuards");
  const access = assertCustomerResourceAccess({
    resourceCustomerId: row.customer_id,
    requestCustomerId: ctx.customerId,
    resourceType: "order",
    req: ctx.req,
  });
  if (access?.blocked && row.customer_id) {
    return { error: access.code, status: access.status || 403, blocked: true, message: access.message };
  }

  const order = mapOrder(row);
  return {
    id: order.id,
    checkoutId: order.checkoutId,
    customerId: order.customerId,
    orderType: order.orderType,
    status: order.status,
    paymentStatus: order.paymentStatus,
    fulfillmentStatus: order.fulfillmentStatus,
    currency: order.currency,
    subtotal: order.subtotal,
    shipping: order.shipping,
    tax: order.tax,
    discount: order.discount,
    total: order.total,
    items: order.items,
    createdAt: order.createdAt,
    isCommercial: order.isCommercial,
  };
}

function transitionOrderStatus(orderId, toStatus) {
  const row = db.prepare("SELECT status FROM commerce_orders WHERE id = ?").get(orderId);
  if (!row) return { error: "order_not_found", status: 404 };
  if (!canTransitionOrder(row.status, toStatus)) {
    return { error: "illegal_order_transition", from: row.status, to: toStatus, status: 409 };
  }
  const salesOn = require("../salesMode").isSalesEnabled();
  const livePayment = salesOn && process.env.BUZZARD_PAYMENT_LIVE === "1";
  const liveFulfillment = salesOn && process.env.BUZZARD_FULFILLMENT_LIVE === "1";
  const liveRefund = salesOn && process.env.BUZZARD_REFUND_LIVE === "1";
  if (toStatus === ORDER_STATUS.PAID && !livePayment) {
    return { error: "PAYMENT_NOT_LIVE", code: "PAYMENT_NOT_LIVE", from: row.status, to: toStatus, status: 403 };
  }
  if ((toStatus === ORDER_STATUS.SHIPPED || toStatus === ORDER_STATUS.DELIVERED) && !liveFulfillment) {
    return { error: "FULFILLMENT_NOT_LIVE", code: "FULFILLMENT_NOT_LIVE", from: row.status, to: toStatus, status: 403 };
  }
  if (toStatus === ORDER_STATUS.REFUNDED && !liveRefund) {
    return { error: "REFUND_NOT_LIVE", code: "REFUND_NOT_LIVE", from: row.status, to: toStatus, status: 403 };
  }
  db.prepare("UPDATE commerce_orders SET status = ? WHERE id = ?").run(toStatus, orderId);
  if (row.status !== toStatus) {
    try {
      const { logAudit } = require("../coreAudit");
      logAudit({
        action: "commerce.order_status",
        entityType: "order",
        entityId: orderId,
        field: "status",
        oldValue: row.status,
        newValue: toStatus,
      });
    } catch {
      /* The completed status change stands when the audit write fails. */
    }
  }
  return getOrder(orderId);
}

function previewCancel(status) {
  const current = String(status || "");
  if (current === ORDER_STATUS.CANCELLED) {
    return { code: "ALREADY_CANCELLED", refundIssued: false, writes: false, preview: true };
  }
  const moneyStatuses = new Set([
    ORDER_STATUS.PAID,
    ORDER_STATUS.PROCESSING,
    ORDER_STATUS.FULFILLING,
    ORDER_STATUS.SHIPPED,
    ORDER_STATUS.DELIVERED,
    ORDER_STATUS.REFUNDED,
  ]);
  if (moneyStatuses.has(current)) {
    return { code: "REFUND_NOT_LIVE", refundIssued: false, writes: false, preview: true };
  }
  if (
    current === ORDER_STATUS.PENDING ||
    current === ORDER_STATUS.CONFIRMED ||
    current === ORDER_STATUS.PAYMENT_PENDING ||
    current === ORDER_STATUS.FAILED
  ) {
    return { code: "DRY_CANCEL", refundIssued: false, writes: false, preview: true };
  }
  return { code: "CANCEL_NOT_AVAILABLE", refundIssued: false, writes: false, preview: true };
}

function cancelOrder(orderId, ctx = {}) {
  const order = getOrder(orderId, ctx);
  if (order.error) return { ...order, refundIssued: false, captured: false, realMoneyMovement: false };
  if (order.status === ORDER_STATUS.CANCELLED) {
    return {
      ok: true,
      code: "ALREADY_CANCELLED",
      idempotent: true,
      order,
      refundIssued: false,
      captured: false,
      realMoneyMovement: false,
      salesEnabled: require("../salesMode").isSalesEnabled(),
    };
  }
  const moneyStatuses = new Set([
    ORDER_STATUS.PAID,
    ORDER_STATUS.PROCESSING,
    ORDER_STATUS.FULFILLING,
    ORDER_STATUS.SHIPPED,
    ORDER_STATUS.DELIVERED,
    ORDER_STATUS.REFUNDED,
  ]);
  if (moneyStatuses.has(order.status)) {
    return {
      ok: false,
      error: "REFUND_NOT_LIVE",
      code: "REFUND_NOT_LIVE",
      status: 403,
      from: order.status,
      refundIssued: false,
      captured: false,
      realMoneyMovement: false,
    };
  }
  logSecurityEvent({
    type: "order_dry_cancel",
    success: true,
    detail: { orderId, from: order.status, refundIssued: false, captured: false },
  });
  const moved = transitionOrderStatus(orderId, ORDER_STATUS.CANCELLED);
  if (moved.error) {
    return { ...moved, refundIssued: false, captured: false, realMoneyMovement: false };
  }
  return {
    ok: true,
    code: "DRY_CANCEL",
    order: moved,
    refundIssued: false,
    captured: false,
    realMoneyMovement: false,
    salesEnabled: require("../salesMode").isSalesEnabled(),
  };
}

function submitSupplierOrder(orderId, { req } = {}) {
  const block = assertCanSubmitSupplierOrder({ req });
  if (block) {
    return { ...block, supplierOrderCreated: false };
  }

  const order = getOrder(orderId);
  if (order.error) return order;

  logCommerceBlock("order_creation_blocked", { orderId, type: "supplier_boundary", dryRun: true }, req);
  return {
    error: "supplier_order_blocked",
    message: "Supplier order submission is disabled in Part 8",
    status: 403,
    orderId,
    supplierOrderCreated: false,
  };
}

function countOrdersByType() {
  const rows = db.prepare("SELECT order_type, COUNT(*) n FROM commerce_orders GROUP BY order_type").all();
  const map = {};
  for (const r of rows) map[r.order_type] = r.n;
  return map;
}

function getCommercialOrderCount() {
  return db.prepare("SELECT COUNT(*) n FROM commerce_orders WHERE order_type = ?").get(ORDER_TYPE.COMMERCIAL).n;
}

function auditCommerceAction(action, actor, metadata = {}) {
  const { logAudit } = require("../coreAudit");
  return logAudit({
    action: `commerce.${action}`,
    actorType: actor?.type || "system",
    actorId: actor?.id || "system",
    resourceType: "commerce",
    resourceId: metadata.resourceId || null,
    metadata: { ...metadata, secretsRedacted: true },
  });
}

function readOrderTransitionConsistency(status) {
  const transitions = typeof status === "string" ? ORDER_TRANSITIONS[status] : undefined;
  const known = typeof status === "string" && Object.hasOwn(ORDER_TRANSITIONS, status) && transitions instanceof Set;
  if (!known) {
    return {
      status,
      known: false,
      allowedNext: [],
      contradictions: [{ code: "unknown_status", field: "status" }],
    };
  }
  return {
    status,
    known: true,
    allowedNext: Array.from(transitions),
    contradictions: [],
  };
}

module.exports = {
  createOrderFromCheckout,
  getOrder,
  transitionOrderStatus,
  cancelOrder,
  previewCancel,
  submitSupplierOrder,
  countOrdersByType,
  getCommercialOrderCount,
  auditCommerceAction,
  mapOrder,
  readOrderTransitionConsistency,
};
