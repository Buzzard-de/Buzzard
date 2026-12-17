import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { loadIsolatedBuzzardDatabase, releaseIsolatedDatabase } from "./helpers/isolatedDatabase.mjs";

const require = createRequire(import.meta.url);
const { db, dbPath } = loadIsolatedBuzzardDatabase(require, "m03");
const orderService = require("../lib/commerce/orderService.js");

const orderId = "ord_m03_customer_view";
const customerId = "cust_m03";
const metadata = {
  dryRun: true,
  paymentReference: "pay-ref-m03",
  realMoneyMovement: false,
  supplierOrderSubmitted: false,
};
const items = [
  { productId: "p1", sku: "SKU-M03", title: "Item", quantity: 1, priceSnapshot: 12.5, lineTotal: 12.5 },
];

function withHeldLogWrites(fn) {
  const realWrite = fs.writeFileSync;
  const held = new Set(["audit-log.json", "security-log.json"]);
  fs.writeFileSync = function (file, data, ...rest) {
    if (held.has(path.basename(String(file)))) return;
    return realWrite.call(fs, file, data, ...rest);
  };
  try {
    return fn();
  } finally {
    fs.writeFileSync = realWrite;
  }
}

function readRow() {
  return db.prepare("SELECT * FROM commerce_orders WHERE id = ?").get(orderId);
}

beforeAll(() => {
  db.prepare("DELETE FROM commerce_orders WHERE id = ?").run(orderId);
  db.prepare(`
    INSERT INTO commerce_orders(
      id, checkout_id, customer_id, order_type, status, payment_status, fulfillment_status,
      currency, subtotal, shipping, tax, discount, total, items_json, metadata_json, created_at
    ) VALUES (?, ?, ?, 'DRY_RUN', 'CONFIRMED', 'NONE', 'NONE', 'EUR', 12.5, 2, 1, 0, 15.5, ?, ?, '2026-12-13T20:00:00.000Z')
  `).run(orderId, "chk_m03", customerId, JSON.stringify(items), JSON.stringify(metadata));
});

afterAll(() => {
  db.prepare("DELETE FROM commerce_orders WHERE id = ?").run(orderId);
  releaseIsolatedDatabase(db, dbPath);
});

describe("M03 customer order projection", () => {
  it("omits metadata from the customer response", () => {
    const customer = orderService.getOrder(orderId, { customerId });
    expect(customer).not.toHaveProperty("metadata");
  });

  it("keeps the other order fields", () => {
    const customer = orderService.getOrder(orderId, { customerId });
    expect(customer).toEqual({
      id: orderId,
      checkoutId: "chk_m03",
      customerId,
      orderType: "DRY_RUN",
      status: "CONFIRMED",
      paymentStatus: "NONE",
      fulfillmentStatus: "NONE",
      currency: "EUR",
      subtotal: 12.5,
      shipping: 2,
      tax: 1,
      discount: 0,
      total: 15.5,
      items,
      createdAt: "2026-12-13T20:00:00.000Z",
      isCommercial: false,
    });
  });

  it("leaves the original order metadata unchanged", () => {
    const original = orderService.mapOrder(readRow());
    const metadataRef = original.metadata;
    orderService.getOrder(orderId, { customerId });
    expect(original.metadata).toBe(metadataRef);
    expect(original.metadata).toEqual(metadata);
    expect(orderService.mapOrder(readRow()).metadata).toEqual(metadata);
  });

  it("keeps mapOrder output intact", () => {
    const mapped = orderService.mapOrder(readRow());
    expect(mapped.metadata).toEqual(metadata);
    expect(mapped).toMatchObject({
      id: orderId,
      checkoutId: "chk_m03",
      customerId,
      orderType: "DRY_RUN",
      status: "CONFIRMED",
      paymentStatus: "NONE",
      fulfillmentStatus: "NONE",
      currency: "EUR",
      subtotal: 12.5,
      shipping: 2,
      tax: 1,
      discount: 0,
      total: 15.5,
      items,
      createdAt: "2026-12-13T20:00:00.000Z",
      isCommercial: false,
    });
  });

  it("returns 403 for a different customer", () => {
    const denied = withHeldLogWrites(() => orderService.getOrder(orderId, { customerId: "cust_other" }));
    expect(denied.status).toBe(403);
    expect(denied.error).toBe("idor_denied");
  });

  it("returns 404 when the order does not exist", () => {
    const missing = orderService.getOrder("ord_m03_missing", { customerId });
    expect(missing.status).toBe(404);
    expect(missing.error).toBe("order_not_found");
  });
});
