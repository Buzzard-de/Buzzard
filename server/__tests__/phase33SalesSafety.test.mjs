import { createRequire } from "node:module";
import { afterEach, describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const { db } = require("../lib/db");
const { isSalesEnabled } = require("../lib/salesMode");
const { evaluateSalesGate } = require("../lib/salesSafetyGate");
const { cancelOrder, transitionOrderStatus } = require("../lib/commerce/orderService");
const { capturePayment } = require("../lib/commerce/paymentService");

const FLAGS = [
  "BUZZARD_SALES_ENABLED",
  "BUZZARD_SALES_GATE_BYPASS",
  "BUZZARD_PRODUCT_SOT_ACTIVE",
  "BUZZARD_PAYMENT_LIVE",
  "BUZZARD_SUPPLIER_LIVE",
  "BUZZARD_FULFILLMENT_LIVE",
  "BUZZARD_TRACKING_LIVE",
  "BUZZARD_RETURN_LIVE",
  "BUZZARD_REFUND_LIVE",
  "BUZZARD_CRITICAL_E2E_PASS",
  "BUZZARD_SECURITY_GATE_PASS",
  "PUSAT_RUNTIME_HEALTHY",
];
const saved = Object.fromEntries(FLAGS.map((name) => [name, process.env[name]]));

afterEach(() => {
  for (const name of FLAGS) {
    if (saved[name] === undefined) delete process.env[name];
    else process.env[name] = saved[name];
  }
});

describe("phase 33 sales and order safety", () => {
  it("does not let the unit-runner bypass open sales", () => {
    delete process.env.BUZZARD_SALES_ENABLED;
    process.env.BUZZARD_SALES_GATE_BYPASS = "1";
    expect(isSalesEnabled()).toBe(false);
    expect(evaluateSalesGate().allowed).toBe(false);

    process.env.BUZZARD_SALES_ENABLED = "1";
    process.env.BUZZARD_SALES_GATE_BYPASS = "1";
    expect(evaluateSalesGate().status).toBe("LOCKED");
    expect(isSalesEnabled()).toBe(false);
    const capture = capturePayment({ actorId: "phase33" });
    expect(capture.code).toBe("PAYMENT_NOT_LIVE");
    expect(capture.captured).toBe(false);
    expect(capture.realMoneyMovement).toBe(false);
  });

  it("cancels an unpaid dry-run order without a refund and repeats safely", () => {
    const id = "ord_phase33_cancel";
    db.prepare("INSERT OR REPLACE INTO commerce_orders (id, status, order_type, payment_status) VALUES (?, 'PAYMENT_PENDING', 'DRY_RUN', 'NONE')").run(id);
    const first = cancelOrder(id, { actorId: "phase33" });
    expect(first).toMatchObject({
      ok: true,
      code: "DRY_CANCEL",
      refundIssued: false,
      captured: false,
      realMoneyMovement: false,
      salesEnabled: false,
    });
    expect(first.order.status).toBe("CANCELLED");
    const again = cancelOrder(id, { actorId: "phase33" });
    expect(again).toMatchObject({ ok: true, code: "ALREADY_CANCELLED", idempotent: true, refundIssued: false });
    expect(db.prepare("SELECT status FROM commerce_orders WHERE id = ?").get(id).status).toBe("CANCELLED");
    db.prepare("DELETE FROM commerce_orders WHERE id = ?").run(id);
  });

  it("refuses to turn a paid order into a refund while refunds are not live", () => {
    const id = "ord_phase33_paid";
    db.prepare("INSERT OR REPLACE INTO commerce_orders (id, status, order_type, payment_status) VALUES (?, 'PAID', 'DRY_RUN', 'NONE')").run(id);
    const cancelled = cancelOrder(id, { actorId: "phase33" });
    expect(cancelled.code).toBe("REFUND_NOT_LIVE");
    expect(cancelled.refundIssued).toBe(false);
    const refunded = transitionOrderStatus(id, "REFUNDED", { actorId: "phase33" });
    expect(refunded.code).toBe("REFUND_NOT_LIVE");
    expect(db.prepare("SELECT status FROM commerce_orders WHERE id = ?").get(id).status).toBe("PAID");
    db.prepare("DELETE FROM commerce_orders WHERE id = ?").run(id);
  });
});
