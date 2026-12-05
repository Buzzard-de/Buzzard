/**
 * T-6.4 controlled supplier submission.
 * Reads a canonical order record supplied by the caller. It does not open
 * the order database, capture payment, reserve warehouse stock, or call a supplier host.
 */
const crypto = require("crypto");
const { ORDER_STATUS } = require("../../core/commerceConstants");
const { PRODUCTION_SAFETY_LOCK } = require("./productionSafetyLock");
const { checkProductionSafety } = require("../pim/productionSafetyGate");
const { evaluateEgress } = require("../security/egressPolicy");

const ARM_FLAG = "BUZZARD_SUPPLIER_ORDER_ARMED";
const HOST_FLAG = "BUZZARD_SUPPLIER_ORDER_HOST";
const AUTHORIZED = new Set(["AUTHORIZED", "SANDBOX_HOLD"]);
const SECRET_KEYS = /api.?key|authorization|secret|token|password|email|name|address|phone|iban|card|customer/i;

const terminal = new Map();
const auditLog = [];

function scrub(value, secret) {
  if (!secret) return value;
  const encoded = JSON.stringify(value);
  if (!encoded.includes(secret)) return value;
  return JSON.parse(encoded.split(secret).join("[REDACTED]"));
}

function publicCopy(entry) {
  const copy = {};
  for (const [key, value] of Object.entries(entry || {})) {
    if (SECRET_KEYS.test(key)) continue;
    copy[key] = value;
  }
  return copy;
}

function recordAudit(entry, secret) {
  auditLog.push(scrub(publicCopy(entry), secret));
  if (auditLog.length > 200) auditLog.shift();
}

function armed(order) {
  if (order?.supplierOrderArmed !== undefined) return order.supplierOrderArmed === true;
  return process.env[ARM_FLAG] === "1";
}

function idempotencyKey(orderId) {
  return `sup_order_${crypto.createHash("sha256").update(String(orderId)).digest("hex").slice(0, 24)}`;
}

function baseResult(order, code, extra = {}) {
  return {
    ok: false,
    code,
    orderId: order?.id || null,
    supplierOrderCreated: false,
    supplierOrderId: null,
    live: false,
    liveVerified: false,
    purchased: false,
    reserved: false,
    captured: false,
    refundIssued: false,
    customerOrderProcessed: false,
    networkAttempted: false,
    retryAllowed: false,
    duplicateOperation: false,
    status: "blocked",
    ...extra,
  };
}

function block(order, code, extra = {}) {
  const secret = order?.apiKey || order?.secret || "";
  const result = scrub(baseResult(order, code, extra), secret);
  recordAudit({
    orderId: result.orderId,
    code,
    status: result.status,
    supplierOrderCreated: false,
    networkAttempted: result.networkAttempted === true,
  }, secret);
  return result;
}

function evaluateSubmissionSafety(lock = PRODUCTION_SAFETY_LOCK) {
  if (lock !== true) return { ok: false, code: "production_safety_lock" };
  const safety = checkProductionSafety();
  if (!safety.ok) {
    const sales = safety.issues.some((issue) => String(issue).includes("BUZZARD_SALES_ENABLED"));
    return { ok: false, code: sales ? "sales_locked" : "production_safety_blocked" };
  }
  if (process.env.REAL_SUPPLIER_LIVE_IMPORT === "1") {
    return { ok: false, code: "supplier_live_import_locked" };
  }
  return { ok: true };
}

function validateOrder(order) {
  if (!order || !order.id) return "missing_customer_order";
  if (order.persisted !== true || !String(order.id).startsWith("ord_")) return "order_not_persisted";
  if (order.status === ORDER_STATUS.CANCELLED) return "cancellation_boundary";
  if (order.status === ORDER_STATUS.REFUNDED) return "refund_boundary";
  if (!Array.isArray(order.items) || order.items.length === 0) return "invalid_order";
  const payment = order.payment;
  if (!payment || order.paymentStatus === "UNPAID" || order.paymentStatus === "NONE" || payment.status === "UNPAID" || payment.status === "NONE") {
    return "unpaid_order";
  }
  if (payment.captured === true || payment.realMoneyMovement === true) return "payment_capture_refused";
  if (payment.approved !== true || !AUTHORIZED.has(String(payment.status || ""))) return "unauthorized_order";
  if (!order.supplierMapping || order.supplierMapping.supplierId !== order.supplierId) return "missing_supplier_mapping";
  const mapped = new Map((order.supplierMapping.lines || []).map((line) => [line.sku, line]));
  let merchandise = 0;
  for (const item of order.items) {
    if (!item.productId || !item.sku) return "invalid_product";
    const quantity = Number(item.quantity);
    if (!Number.isInteger(quantity) || quantity <= 0) return "invalid_quantity";
    const link = mapped.get(item.sku);
    if (!link || link.supplierSku !== item.supplierSku || link.productId !== item.productId) return "missing_supplier_mapping";
    const unit = Number(item.unitPrice);
    if (!Number.isFinite(unit) || unit <= 0) return "commercial_terms_changed";
    merchandise += unit * quantity;
  }
  const expected = Math.round((merchandise + Number(order.shipping || 0)) * 100) / 100;
  if (Number(order.total) !== expected || order.currency !== "EUR") return "commercial_terms_changed";
  if (order.commercialTerms && (Number(order.commercialTerms.total) !== expected || order.commercialTerms.currency !== "EUR")) {
    return "commercial_terms_changed";
  }
  return null;
}

function revalidate(order, options) {
  const stockNow = options.revalidatedStock;
  const totalNow = options.revalidatedTotal;
  for (const item of order.items) {
    const available = stockNow == null ? Number(item.availableStock) : Number(stockNow);
    if (!Number.isFinite(available) || available < Number(item.quantity)) return "stock_unavailable";
  }
  if (totalNow != null && Number(totalNow) !== Number(order.total)) return "commercial_terms_changed";
  return null;
}

function remember(order, result) {
  terminal.set(idempotencyKey(order.id), result);
  return result;
}

async function submitControlledSupplierOrder(order = null, options = {}) {
  const invalid = validateOrder(order);
  if (invalid) return block(order, invalid);

  const changed = revalidate(order, options);
  if (changed) return block(order, changed);

  const safety = evaluateSubmissionSafety();
  if (!safety.ok) return block(order, safety.code);
  if (!armed(order)) return block(order, "supplier_order_not_armed");

  const key = idempotencyKey(order.id);
  if (terminal.has(key)) {
    return { ...terminal.get(key), duplicateOperation: true, retryAllowed: false, networkAttempted: false };
  }

  if (typeof options.transport === "function") {
    let response;
    try {
      response = await options.transport({
        idempotencyKey: key,
        orderId: order.id,
        supplierId: order.supplierId,
      });
    } catch (error) {
      const uncertain = error?.name === "AbortError" || error?.code === "timeout" || error?.uncertain === true;
      const result = block(order, uncertain ? "pending_reconciliation" : "supplier_unavailable", {
        status: uncertain ? "pending_reconciliation" : "failed",
        uncertain,
        retryAllowed: false,
        idempotencyKey: key,
      });
      return remember(order, result);
    }
    if (response?.partial === true) {
      return remember(order, block(order, "partial_failure", {
        status: "partial_failure",
        uncertain: false,
        retryAllowed: false,
        idempotencyKey: key,
      }));
    }
    if (response?.rejected === true || Number(response?.status) >= 400) {
      return remember(order, block(order, "supplier_rejected", {
        status: "rejected",
        uncertain: false,
        retryAllowed: false,
        idempotencyKey: key,
      }));
    }
    if (response?.uncertain === true || response?.status === 202) {
      return remember(order, block(order, "pending_reconciliation", {
        status: "pending_reconciliation",
        uncertain: true,
        retryAllowed: false,
        idempotencyKey: key,
      }));
    }
    const accepted = block(order, "rehearsal_accepted", {
      ok: true,
      status: "rehearsal_accepted",
      uncertain: false,
      retryAllowed: false,
      idempotencyKey: key,
      supplierOrderCreated: false,
    });
    return remember(order, accepted);
  }

  const host = String(options.approvedHost || process.env[HOST_FLAG] || "").trim().toLowerCase();
  if (!host) return remember(order, block(order, "supplier_host_not_approved", { idempotencyKey: key }));
  const destination = `https://${host}/orders`;
  const decision = evaluateEgress({ destinationUrl: destination, payload: { classification: "public" } });
  if (!decision.allowed) {
    return remember(order, block(order, "egress_denied", {
      idempotencyKey: key,
      egressCode: decision.code,
    }));
  }
  return remember(order, block(order, "live_submission_not_verified", { idempotencyKey: key }));
}

function getSupplierSubmissionAudit() {
  return auditLog.map((entry) => ({ ...entry }));
}

function clearSupplierSubmissionState() {
  terminal.clear();
  auditLog.length = 0;
}

module.exports = {
  ARM_FLAG,
  HOST_FLAG,
  submitControlledSupplierOrder,
  evaluateSubmissionSafety,
  getSupplierSubmissionAudit,
  clearSupplierSubmissionState,
};
