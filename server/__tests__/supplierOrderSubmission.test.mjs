import { afterEach, describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  submitControlledSupplierOrder,
  evaluateSubmissionSafety,
  getSupplierSubmissionAudit,
  clearSupplierSubmissionState,
} = require("../lib/commerce/supplierOrderSubmission.js");
const { PRODUCTION_SAFETY_LOCK } = require("../lib/commerce/productionSafetyLock.js");
const { dryReserveStock, cancelOrderDry } = require("../lib/commerce/orderManagementOrchestrator.js");
const { evaluateEgress } = require("../lib/security/egressPolicy.js");

const SECRET = "supplier-order-secret";
const envBackup = { ...process.env };

function order(extra = {}) {
  return {
    id: "ord_dry_001",
    persisted: true,
    status: "CONFIRMED",
    customerId: "cust_synthetic",
    email: "buyer@example.test",
    currency: "EUR",
    total: 46,
    shipping: 6,
    supplierId: "REAL-WHOLESALER-001",
    supplierMapping: {
      supplierId: "REAL-WHOLESALER-001",
      lines: [{ sku: "DRY-SKU-001", supplierSku: "WH-1", productId: "prod_dry_001" }],
    },
    items: [{
      sku: "DRY-SKU-001",
      productId: "prod_dry_001",
      supplierSku: "WH-1",
      quantity: 1,
      unitPrice: 40,
      availableStock: 5,
    }],
    paymentStatus: "SANDBOX_HOLD",
    payment: { status: "SANDBOX_HOLD", approved: true, captured: false, realMoneyMovement: false },
    commercialTerms: { total: 46, currency: "EUR" },
    ...extra,
  };
}

afterEach(() => {
  process.env = { ...envBackup };
  clearSupplierSubmissionState();
});

describe("T-6.4 controlled supplier submission", () => {
  it("blocks a missing, unpaid, unmapped, or invalid order", async () => {
    let calls = 0;
    const transport = async () => {
      calls += 1;
      return { status: 200 };
    };
    expect((await submitControlledSupplierOrder(null, { transport })).code).toBe("missing_customer_order");
    expect((await submitControlledSupplierOrder(order({ persisted: false }), { transport })).code).toBe("order_not_persisted");
    expect((await submitControlledSupplierOrder(order({ payment: { status: "UNPAID", approved: false }, paymentStatus: "UNPAID" }), { transport })).code).toBe("unpaid_order");
    expect((await submitControlledSupplierOrder(order({ payment: { status: "SANDBOX_HOLD", approved: false, captured: false } }), { transport })).code).toBe("unauthorized_order");
    expect((await submitControlledSupplierOrder(order({ payment: { status: "SANDBOX_HOLD", approved: true, captured: true } }), { transport })).code).toBe("payment_capture_refused");
    expect((await submitControlledSupplierOrder(order({ supplierMapping: null }), { transport })).code).toBe("missing_supplier_mapping");
    expect((await submitControlledSupplierOrder(order({
      items: [{ sku: "DRY-SKU-001", supplierSku: "WH-1", quantity: 1, unitPrice: 40, availableStock: 5 }],
    }), { transport })).code).toBe("invalid_product");
    expect((await submitControlledSupplierOrder(order({
      items: [{ ...order().items[0], quantity: 0 }],
    }), { transport })).code).toBe("invalid_quantity");
    expect(calls).toBe(0);
  });

  it("blocks missing stock and changed commercial terms", async () => {
    const stock = await submitControlledSupplierOrder(order({ supplierOrderArmed: true }), { revalidatedStock: 0 });
    const terms = await submitControlledSupplierOrder(order({ supplierOrderArmed: true }), { revalidatedTotal: 99 });
    expect(stock.code).toBe("stock_unavailable");
    expect(stock.reserved).toBe(false);
    expect(terms.code).toBe("commercial_terms_changed");
    expect(stock.purchased).toBe(false);
  });

  it("blocks when arming, sales, import, or the production lock is closed", async () => {
    let calls = 0;
    const transport = async () => {
      calls += 1;
      return { status: 200 };
    };
    process.env.BUZZARD_SALES_ENABLED = "0";
    process.env.REAL_SUPPLIER_LIVE_IMPORT = "0";
    process.env.SUPPLIER_API_KEY = SECRET;
    const unarmed = await submitControlledSupplierOrder(order({ apiKey: SECRET }), { transport });
    expect(unarmed.code).toBe("supplier_order_not_armed");
    expect(unarmed.supplierOrderCreated).toBe(false);

    process.env.BUZZARD_SALES_ENABLED = "1";
    const sales = await submitControlledSupplierOrder(order({ supplierOrderArmed: true }), { transport });
    expect(sales.code).toBe("sales_locked");

    process.env.BUZZARD_SALES_ENABLED = "0";
    process.env.REAL_SUPPLIER_LIVE_IMPORT = "1";
    const liveImport = await submitControlledSupplierOrder(order({ supplierOrderArmed: true }), { transport });
    expect(liveImport.code).toBe("supplier_live_import_locked");
    expect(evaluateSubmissionSafety(false).code).toBe("production_safety_lock");
    expect(PRODUCTION_SAFETY_LOCK).toBe(true);
    expect(calls).toBe(0);
    expect(JSON.stringify(unarmed)).not.toContain(SECRET);
    expect(JSON.stringify(getSupplierSubmissionAudit())).not.toContain(SECRET);
    expect(JSON.stringify(getSupplierSubmissionAudit())).not.toContain("buyer@example.test");
  });

  it("stops an armed submission on egress denial and does not repeat it", async () => {
    const destination = "https://orders.supplier-submit.invalid/orders";
    expect(evaluateEgress({ destinationUrl: destination, payload: { classification: "public" } }).allowed).toBe(false);
    const payload = order({ supplierOrderArmed: true, apiKey: SECRET });
    const first = await submitControlledSupplierOrder(payload, { approvedHost: "orders.supplier-submit.invalid" });
    const second = await submitControlledSupplierOrder(payload, { approvedHost: "orders.supplier-submit.invalid" });
    expect(first.code).toBe("egress_denied");
    expect(first.networkAttempted).toBe(false);
    expect(first.supplierOrderCreated).toBe(false);
    expect(second.duplicateOperation).toBe(true);
    expect(second.retryAllowed).toBe(false);
    expect(JSON.stringify(getSupplierSubmissionAudit())).not.toContain(SECRET);
  });

  it("keeps an uncertain timeout pending and does not retry it", async () => {
    let calls = 0;
    const transport = async () => {
      calls += 1;
      const error = new Error("supplier timeout");
      error.name = "AbortError";
      error.code = "timeout";
      throw error;
    };
    const payload = order({ supplierOrderArmed: true });
    const first = await submitControlledSupplierOrder(payload, { transport });
    const second = await submitControlledSupplierOrder(payload, { transport });
    expect(first.code).toBe("pending_reconciliation");
    expect(first.uncertain).toBe(true);
    expect(first.retryAllowed).toBe(false);
    expect(first.supplierOrderCreated).toBe(false);
    expect(second.duplicateOperation).toBe(true);
    expect(calls).toBe(1);
  });

  it("records a rejection and a partial failure without creating a supplier order", async () => {
    const rejected = await submitControlledSupplierOrder(order({ id: "ord_reject_001", supplierOrderArmed: true }), {
      transport: async () => ({ status: 422, rejected: true }),
    });
    const partial = await submitControlledSupplierOrder(order({ id: "ord_partial_001", supplierOrderArmed: true }), {
      transport: async () => ({ status: 207, partial: true }),
    });
    expect(rejected.code).toBe("supplier_rejected");
    expect(partial.code).toBe("partial_failure");
    expect(rejected.supplierOrderCreated).toBe(false);
    expect(partial.supplierOrderCreated).toBe(false);
    expect(rejected.captured).toBe(false);
    expect(partial.refundIssued).toBe(false);
  });

  it("preserves cancellation and refund boundaries and the dry stock rule", async () => {
    const cancelled = await submitControlledSupplierOrder(order({ status: "CANCELLED", supplierOrderArmed: true }));
    const refunded = await submitControlledSupplierOrder(order({ status: "REFUNDED", supplierOrderArmed: true }));
    expect(cancelled.code).toBe("cancellation_boundary");
    expect(cancelled.refundIssued).toBe(false);
    expect(refunded.code).toBe("refund_boundary");
    expect(refunded.refundIssued).toBe(false);
    expect(dryReserveStock({ sku: "DRY-SKU-001", quantity: 99, available: 1 }).ok).toBe(false);
    expect(cancelOrderDry("").code).toBe("MISSING_ORDER_ID");
    expect(cancelOrderDry("").refundIssued).toBe(false);
    expect(cancelOrderDry("missing-order").code).toBe("ORDER_NOT_FOUND");
  });
});
