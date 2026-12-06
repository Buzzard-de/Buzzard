import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const { createPaymentStore, recordPayment, requestCapture, requestRefund } = require("../lib/finance/localPaymentLedger.js");

function store() {
  return createPaymentStore({ dbPath: `/tmp/buzzard-test-sqlite/local-pay-${Date.now()}-${Math.random().toString(16).slice(2)}.sqlite` });
}

describe("local payment ledger", () => {
  it("records a matching payment without capturing money", () => {
    const db = store();
    const payment = recordPayment(db, {
      orderId: "ord_local1",
      amountCents: 8990,
      orderTotalCents: 8990,
      idempotencyKey: "pay-key-1",
    });
    expect(payment.ok).toBe(true);
    expect(payment.paymentId.startsWith("pay_")).toBe(true);
    expect(payment.orderId).toBe("ord_local1");
    expect(payment.status).toBe("RECORDED");
    expect(payment.captured).toBe(false);
    expect(payment.moneyMoved).toBe(false);
    expect(payment.posted).toBe(false);
    expect(payment.accounting.map((entry) => entry.status)).toEqual(["UNPOSTED", "UNPOSTED"]);
    const debit = payment.accounting.find((entry) => entry.side === "DEBIT").cents;
    const credit = payment.accounting.find((entry) => entry.side === "CREDIT").cents;
    expect(debit).toBe(credit);
    expect(recordPayment(db, { orderId: "ord_local1", amountCents: 8990, orderTotalCents: 8990, idempotencyKey: "pay-key-1" }).duplicate).toBe(true);
  });

  it("keeps a mismatch and refuses capture and refund", () => {
    const db = store();
    const mismatch = recordPayment(db, { orderId: "ord_local2", amountCents: 1000, orderTotalCents: 8990 });
    expect(mismatch.ok).toBe(false);
    expect(mismatch.code).toBe("AMOUNT_MISMATCH");
    expect(mismatch.captured).toBe(false);
    expect(mismatch.accounting).toEqual([]);

    const payment = recordPayment(db, { orderId: "ord_local3", amountCents: 8990, orderTotalCents: 8990 });
    const capture = requestCapture(db, payment.paymentId);
    expect(capture.status).toBe("CAPTURE_WAITING");
    expect(capture.code).toBe("PSP_ACCOUNT_REQUIRED");
    expect(capture.captured).toBe(false);
    expect(capture.moneyMoved).toBe(false);

    const partial = requestRefund(db, payment.paymentId, { amountCents: 1000 });
    expect(partial).toMatchObject({ ok: false, code: "REFUND_WITHOUT_CAPTURE", partial: true, refundIssued: false });
    const full = requestRefund(db, payment.paymentId, { full: true });
    expect(full).toMatchObject({ ok: false, code: "REFUND_WITHOUT_CAPTURE", partial: false, refundIssued: false });
    expect(requestRefund(db, payment.paymentId, { amountCents: 9000 }).code).toBe("REFUND_EXCEEDS_ORDER");
    expect(db.events(payment.paymentId).map((entry) => entry.event)).toEqual([
      "PAYMENT_RECORDED",
      "CAPTURE_WAITING",
      "REFUND_REFUSED",
      "REFUND_REFUSED",
      "REFUND_REFUSED",
    ]);
  });
});
