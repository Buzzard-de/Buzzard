import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const {
  createStore,
  placeCustomerOrder,
  selectSupplierAfterOrder,
  cancelCustomerOrder,
  requestCustomerReturn,
  submitSupplierLive,
} = require("../lib/commerce/isolatedOrder.js");

const LINE = {
  sku: "PAD-1",
  quantity: 2,
  title: "Bremsbelag",
  supplierCost: 40,
  shippingCost: 6,
  marketplaceFee: 4,
  paymentFee: 1.2,
  returnReserve: 1,
  otherCost: 0,
  comparableMarketPrice: 90,
  category: { activeCategoryId: "cat-05", slug: "automotive" },
};

function store() {
  return createStore({ dbPath: `/tmp/buzzard-test-sqlite/local-order-${Date.now()}-${Math.random().toString(16).slice(2)}.sqlite` });
}

describe("local customer order", () => {
  it("creates an order before any supplier is selected", () => {
    const saved = placeCustomerOrder(store(), {
      idempotencyKey: "order-key-1",
      customer: { id: "cust-1", country: "DE", postalCode: "10115" },
      lines: [LINE],
    });
    expect(saved.ok).toBe(true);
    expect(saved.orderId.startsWith("ord_")).toBe(true);
    expect(saved.status).toBe("CREATED");
    expect(saved.supplierId).toBeNull();
    expect(saved.supplierSelected).toBe(false);
    expect(saved.stockPurchased).toBe(false);
    expect(saved.supplierOrderSubmitted).toBe(false);
    expect(saved.lines[0].priceSnapshot.currency).toBe("EUR");
    expect(saved.lines[0].priceSnapshot.grossCents).toBeGreaterThan(0);
    expect(saved.events.map((event) => event.type)).toEqual(["ORDER_CREATED"]);
    expect(saved.live).toBe(false);
  });

  it("rejects a bad address and a missing cost without creating an order", () => {
    const db = store();
    expect(placeCustomerOrder(db, { customer: { id: "cust-1", country: "DE", postalCode: "1" }, lines: [LINE] }).code).toBe("DELIVERY_INVALID");
    const missing = placeCustomerOrder(db, {
      customer: { id: "cust-1", country: "DE", postalCode: "10115" },
      lines: [{ ...LINE, shippingCost: undefined }],
    });
    expect(missing.code).toBe("SUPPLIER_DATA_INCOMPLETE");
    expect(missing.stockPurchased).toBe(false);
    expect(missing.unknown).toContain("shippingCost");
    expect(db.get("missing")).toBeNull();
  });

  it("selects the supplier after the order, then cancels and records a return without money", () => {
    const db = store();
    const created = placeCustomerOrder(db, {
      idempotencyKey: "order-key-2",
      customer: { id: "cust-1", country: "DE", postalCode: "10115" },
      lines: [LINE],
    });
    const again = placeCustomerOrder(db, {
      idempotencyKey: "order-key-2",
      customer: { id: "cust-1", country: "DE", postalCode: "10115" },
      lines: [LINE],
    });
    expect(again.duplicate).toBe(true);
    expect(again.orderId).toBe(created.orderId);

    const selected = selectSupplierAfterOrder(db, created.orderId, "sup-ate");
    expect(selected.ok).toBe(true);
    expect(selected.supplierSelected).toBe(true);
    expect(selected.supplierId).toBe("sup-ate");
    expect(selected.stockPurchased).toBe(false);
    expect(selected.stages.inventory.buy).toBe("HUMAN_GATE_REQUIRED");
    expect(selected.events.map((event) => event.type)).toEqual(["ORDER_CREATED", "SUPPLIER_SELECTED"]);

    const claim = requestCustomerReturn(db, created.orderId, "defective");
    expect(claim.ok).toBe(true);
    expect(claim.status).toBe("REQUESTED");
    expect(claim.refundIssued).toBe(false);
    expect(requestCustomerReturn(db, created.orderId).duplicate).toBe(true);

    const cancelled = cancelCustomerOrder(db, created.orderId);
    expect(cancelled.ok).toBe(true);
    expect(cancelled.status).toBe("CANCELLED");
    expect(cancelled.refundIssued).toBe(false);
    expect(cancelCustomerOrder(db, created.orderId).idempotent).toBe(true);
    expect(submitSupplierLive(created.orderId)).toMatchObject({
      ok: false,
      code: "ORD_LIVE_SUBMIT",
      transmitted: false,
      supplierOrderSubmitted: false,
    });
  });
});
