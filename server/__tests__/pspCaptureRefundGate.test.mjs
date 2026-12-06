import { afterEach, describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  executeControlledPspOperation,
  evaluatePspSafety,
  getPspAudit,
  getPspReconciliation,
  clearPspState,
} = require("../lib/finance/pspCaptureRefundGate.js");
const { PRODUCTION_SAFETY_LOCK } = require("../lib/commerce/productionSafetyLock.js");
const { sandboxAuthorize } = require("../lib/commerce/paymentSandbox.js");
const { refundMoney } = require("../lib/commerce/dryReturnRequest.js");
const { createPaymentConnector } = require("../lib/finance/paymentConnectorRegistry.js");
const { paymentStatus } = require("../lib/finance/bankingAdapter.js");
const { evaluateEgress } = require("../lib/security/egressPolicy.js");

const SECRET = "psp-readiness-secret";
const CARD = "4242424242424242";
const envBackup = { ...process.env };

function records(extra = {}) {
  return {
    order: {
      id: "ord_dry_001",
      persisted: true,
      currency: "EUR",
      total: 46,
      status: "CONFIRMED",
      ...(extra.order || {}),
    },
    payment: {
      id: "pay_dry_001",
      persisted: true,
      orderId: "ord_dry_001",
      currency: "EUR",
      amount: 46,
      authorizedAmount: 46,
      status: "SANDBOX_HOLD",
      approved: true,
      captured: false,
      realMoneyMovement: false,
      capturedAmount: 0,
      refundedAmount: 0,
      ...(extra.payment || {}),
    },
    operation: extra.operation || "capture",
    amount: extra.amount == null ? 46 : extra.amount,
    currency: extra.currency || "EUR",
    provider: "stripe",
    email: "buyer@example.test",
    cardNumber: CARD,
    apiKey: SECRET,
    ...extra.input,
  };
}

afterEach(() => {
  process.env = { ...envBackup };
  clearPspState();
});

describe("T-7.2 controlled PSP capture and refund", () => {
  it("rejects a missing, mismatched, unauthorized, or invalid money record", async () => {
    expect((await executeControlledPspOperation(records({ order: { id: "" } }))).code).toBe("missing_order");
    expect((await executeControlledPspOperation(records({ payment: { id: "" } }))).code).toBe("missing_payment");
    expect((await executeControlledPspOperation(records({ payment: { orderId: "ord_other" } }))).code).toBe("order_payment_mismatch");
    expect((await executeControlledPspOperation(records({ payment: { approved: false } }))).code).toBe("unauthorized_payment");
    expect((await executeControlledPspOperation(records({ currency: "USD" }))).code).toBe("invalid_currency");
    expect((await executeControlledPspOperation(records({ amount: 0 }))).code).toBe("invalid_amount");
    expect((await executeControlledPspOperation(records({ amount: -5 }))).code).toBe("invalid_amount");
    expect((await executeControlledPspOperation(records({ amount: 47 }))).code).toBe("capture_exceeds_authorization");
    const refund = await executeControlledPspOperation(records({ operation: "refund", amount: 10 }));
    expect(refund.code).toBe("refund_without_capture");
    expect(refund.moneyMoved).toBe(false);
    expect(refund.refundIssued).toBe(false);
  });

  it("captures once, refunds only the remaining amount, and voids an open authorization", async () => {
    const captured = await executeControlledPspOperation(records({ amount: 20 }));
    const again = await executeControlledPspOperation(records({ amount: 10, input: { idempotencyKey: "capture-other" } }));
    const partial = await executeControlledPspOperation(records({ operation: "refund", amount: 5, input: { idempotencyKey: "refund-5" } }));
    const second = await executeControlledPspOperation(records({ operation: "refund", amount: 5, input: { idempotencyKey: "refund-5" } }));
    const tooMuch = await executeControlledPspOperation(records({ operation: "refund", amount: 16, input: { idempotencyKey: "refund-16" } }));
    const rest = await executeControlledPspOperation(records({ operation: "refund", amount: 15, input: { idempotencyKey: "refund-15" } }));
    expect(captured.ok).toBe(true);
    expect(captured.state).toBe("CAPTURED");
    expect(captured.capturedAmount).toBe(20);
    expect(captured.captured).toBe(false);
    expect(captured.moneyMoved).toBe(false);
    expect(captured.settlement).toBe("NOT_SETTLED");
    expect(again.code).toBe("duplicate_capture");
    expect(again.capturedAmount).toBe(20);
    expect(partial.refundedAmount).toBe(5);
    expect(partial.remainingCaptured).toBe(15);
    expect(partial.partial).toBe(true);
    expect(partial.state).toBe("CAPTURED");
    expect(partial.connectorCode).toBe("REAL_REFUND_BLOCKED");
    expect(partial.refundIssued).toBe(false);
    expect(second.duplicateOperation).toBe(true);
    expect(second.refundedAmount).toBe(5);
    expect(tooMuch.code).toBe("refund_exceeds_captured");
    expect(rest.state).toBe("REFUNDED");
    expect(rest.remainingCaptured).toBe(0);
    expect(rest.refundIssued).toBe(false);

    const open = await executeControlledPspOperation(records({
      payment: { id: "pay_void_001" },
      operation: "void",
      amount: null,
    }));
    const settled = await executeControlledPspOperation(records({
      payment: { id: "pay_settle_001" },
      operation: "settle",
      amount: 46,
    }));
    expect(open.ok).toBe(true);
    expect(open.state).toBe("CANCELLED");
    expect(open.voided).toBe(true);
    expect(open.moneyMoved).toBe(false);
    expect(settled.code).toBe("settlement_not_supported");
    expect(settled.settlement).toBe("NOT_SETTLED");
    expect(paymentStatus({ from: "AUTHORIZED", event: "capture" }).to).toBe("CAPTURED");
    expect(paymentStatus({ from: "CAPTURED", event: "refund" }).to).toBe("REFUNDED");
  });

  it("blocks live capture and refund without arming, and stops an armed call on egress denial", async () => {
    process.env.BUZZARD_SALES_ENABLED = "0";
    process.env.REAL_SUPPLIER_LIVE_IMPORT = "0";
    process.env.STRIPE_SECRET_KEY = SECRET;
    const unarmed = await executeControlledPspOperation(records({ input: { dryRun: false } }));
    const refundUnarmed = await executeControlledPspOperation(records({
      operation: "refund",
      amount: 5,
      input: { dryRun: false, idempotencyKey: "live-refund" },
    }));
    expect(unarmed.code).toBe("psp_capture_not_armed");
    expect(refundUnarmed.code).toBe("psp_refund_not_armed");
    expect(unarmed.moneyMoved).toBe(false);

    const destination = "https://psp.payment.invalid/v1/capture";
    expect(evaluateEgress({ destinationUrl: destination, payload: { classification: "public" } }).allowed).toBe(false);
    const payload = records({ input: { dryRun: false, captureArmed: true, approvedHost: "psp.payment.invalid" } });
    const first = await executeControlledPspOperation(payload);
    const second = await executeControlledPspOperation(payload);
    expect(first.code).toBe("egress_denied");
    expect(first.networkAttempted).toBe(false);
    expect(first.capturedAmount).toBe(0);
    expect(second.duplicateOperation).toBe(true);
    expect(second.retryAllowed).toBe(false);
  });

  it("keeps a timeout pending and does not send it again", async () => {
    let calls = 0;
    const transport = async () => {
      calls += 1;
      const error = new Error("psp timeout");
      error.name = "AbortError";
      error.code = "timeout";
      throw error;
    };
    const payload = records({ input: { idempotencyKey: "timeout-capture" } });
    const first = await executeControlledPspOperation(payload, { transport });
    const second = await executeControlledPspOperation(records({ input: { idempotencyKey: "timeout-capture-other" } }), { transport });
    expect(first.code).toBe("pending_reconciliation");
    expect(first.uncertain).toBe(true);
    expect(first.retryAllowed).toBe(false);
    expect(first.capturedAmount).toBe(0);
    expect(second.duplicateOperation).toBe(true);
    expect(second.retryAllowed).toBe(false);
    expect(calls).toBe(1);
    const uncertain = getPspReconciliation().filter((row) => row.status === "uncertain");
    expect(uncertain.length).toBe(1);
  });

  it("records a rejected PSP response without moving money", async () => {
    let calls = 0;
    const rejected = await executeControlledPspOperation(records({ input: { idempotencyKey: "reject-capture" } }), {
      transport: async () => {
        calls += 1;
        return { status: 422, rejected: true };
      },
    });
    const repeat = await executeControlledPspOperation(records({ input: { idempotencyKey: "reject-capture" } }), {
      transport: async () => {
        calls += 1;
        return { status: 200 };
      },
    });
    expect(rejected.code).toBe("psp_rejected");
    expect(rejected.capturedAmount).toBe(0);
    expect(rejected.moneyMoved).toBe(false);
    expect(repeat.duplicateOperation).toBe(true);
    expect(calls).toBe(1);
    expect(getPspReconciliation().some((row) => row.status === "failed")).toBe(true);
    expect(getPspReconciliation().some((row) => row.status === "duplicate")).toBe(true);
  });

  it("blocks when sales, the provider flag, or the production lock is closed", async () => {
    process.env.BUZZARD_SALES_ENABLED = "1";
    const sales = await executeControlledPspOperation(records());
    expect(sales.code).toBe("sales_locked");
    process.env.BUZZARD_SALES_ENABLED = "0";
    process.env.BUZZARD_STRIPE_ENABLED = "1";
    const provider = await executeControlledPspOperation(records({ input: { captureArmed: true, dryRun: false } }));
    expect(provider.code).toBe("payment_provider_locked");
    expect(evaluatePspSafety(false).code).toBe("production_safety_lock");
    expect(PRODUCTION_SAFETY_LOCK).toBe(true);
    const audit = JSON.stringify(getPspAudit());
    expect(audit).not.toContain(SECRET);
    expect(audit).not.toContain(CARD);
    expect(audit).not.toContain("buyer@example.test");
  });

  it("preserves the existing sandbox authorization, capture refusal, and refund block", () => {
    process.env.BUZZARD_SALES_ENABLED = "0";
    const auth = sandboxAuthorize({ amount: 46, currency: "EUR" });
    const connector = createPaymentConnector("stripe");
    const refund = refundMoney();
    expect(auth.captured).toBe(false);
    expect(auth.status).toBe("SANDBOX_HOLD");
    expect(auth.live).toBe(false);
    expect(connector.capture({}).moneyMoved).toBe(false);
    expect(connector.refund({}).code).toBe("REAL_REFUND_BLOCKED");
    expect(connector.live).toBe(false);
    expect(refund.refundIssued).toBe(false);
    expect(refund.live).toBe(false);
  });
});
