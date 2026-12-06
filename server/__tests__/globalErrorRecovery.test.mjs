import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const { SUPPLIER_ERROR_CODE } = require("../core/supplierIntegrationConstants.js");
const { planSupplierRecovery, runSupplierRecovery } = require("../lib/supplier/supplierErrorRecovery.js");

describe("global error recovery", () => {
  it("retries a transient timeout and stops at the attempt ceiling", () => {
    const first = planSupplierRecovery({ code: SUPPLIER_ERROR_CODE.TIMEOUT }, { attempt: 1, maxAttempts: 3 });
    const second = planSupplierRecovery({ code: SUPPLIER_ERROR_CODE.TIMEOUT }, { attempt: 2, maxAttempts: 3 });
    const last = planSupplierRecovery({ code: SUPPLIER_ERROR_CODE.TIMEOUT }, { attempt: 3, maxAttempts: 3 });
    expect(first).toMatchObject({ ok: true, retry: true, attempt: 2, backoffMs: 500, live: false, dryRunOnly: true });
    expect(second).toMatchObject({ ok: true, retry: true, attempt: 3, backoffMs: 1000, live: false });
    expect(last).toMatchObject({ ok: false, retry: false, code: "MAX_ATTEMPTS", attempts: 3, live: false, escalate: "HUMAN_REVIEW" });

    const run = runSupplierRecovery({ code: SUPPLIER_ERROR_CODE.RATE_LIMITED }, { maxAttempts: 3 });
    expect(run.externalCall).toBe(false);
    expect(run.live).toBe(false);
    expect(run.bounded).toBe(true);
    expect(run.steps).toBe(3);
    expect(run.record.map((step) => step.errorCode)).toEqual(["rateLimited", "rateLimited", "rateLimited"]);
    expect(run.record.map((step) => step.retry)).toEqual([true, true, false]);
    expect(run.record.every((step) => step.live === false)).toBe(true);
    expect(run.final).toMatchObject({ planCode: "MAX_ATTEMPTS", retry: false, escalate: "HUMAN_REVIEW" });
  });

  it("does not retry a permanent supplier failure", () => {
    const permanent = planSupplierRecovery(
      { code: SUPPLIER_ERROR_CODE.AUTHENTICATION_FAILED },
      { attempt: 1, maxAttempts: 3 }
    );
    expect(permanent).toMatchObject({
      ok: false,
      retry: false,
      code: "authenticationFailed",
      live: false,
      escalate: "HUMAN_REVIEW",
    });
    const run = runSupplierRecovery({ code: SUPPLIER_ERROR_CODE.FEED_INVALID }, { maxAttempts: 5 });
    expect(run.steps).toBe(1);
    expect(run.bounded).toBe(true);
    expect(run.final).toMatchObject({ errorCode: "feedInvalid", planCode: "feedInvalid", retry: false, live: false });
    expect(run.record[0].backoffMs).toBe(0);
  });

  it("stops even when the caller asks for an unbounded attempt count", () => {
    const run = runSupplierRecovery({ code: "networkBlocked" }, { maxAttempts: Number.POSITIVE_INFINITY });
    expect(run.steps).toBeLessThanOrEqual(3);
    expect(run.final.retry).toBe(false);
    expect(run.final.live).toBe(false);
    expect(run.externalCall).toBe(false);
  });
});
