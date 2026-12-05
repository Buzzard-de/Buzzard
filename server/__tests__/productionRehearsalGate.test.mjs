import { afterEach, describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const {
  requestProductionRehearsal,
  getProductionRehearsalAudit,
  clearProductionRehearsalState,
} = require("../lib/commerce/productionRehearsalGate.js");
const { evaluatePhase21E2eAutomation } = require("../lib/platform/phase21E2eAutomation.js");
const { PRODUCTION_SAFETY_LOCK } = require("../lib/commerce/productionSafetyLock.js");
const { evaluateSalesGate } = require("../lib/salesSafetyGate.js");
const { evaluateEgress } = require("../lib/security/egressPolicy.js");

const catalogPath = path.resolve(import.meta.dirname, "../data/buzzard.db");
const expectedHash = "111b338cbdf7b95b0fc388e34d477ec1fe98dc0e72fb09900c14228b2e6a05c8";
const SECRET = "rehearsal-token-secret";
const envBackup = { ...process.env };

function catalogHash() {
  return createHash("sha256").update(readFileSync(catalogPath)).digest("hex");
}

afterEach(() => {
  process.env = { ...envBackup };
  clearProductionRehearsalState();
});

describe("T-21.3 production rehearsal gate", () => {
  it("keeps the live production rehearsal blocked", () => {
    const phase = evaluatePhase21E2eAutomation();
    const live = phase.checks.find((check) => check.id === "E2E_PRODUCTION_RUN");
    expect(live.ok).toBe(false);
    expect(live.status).toBe("BLOCKED_EXTERNAL");
    expect(phase.completeClaim).toBe(false);
    expect(PRODUCTION_SAFETY_LOCK).toBe(true);
    expect(evaluateSalesGate().status).toBe("LOCKED");
    expect(process.env.BUZZARD_SALES_ENABLED).not.toBe("1");
    expect(process.env.REAL_SUPPLIER_LIVE_IMPORT).not.toBe("1");
    expect(evaluateEgress({
      destinationUrl: "https://rehearsal.example.test/rehearsal",
      payload: { classification: "finance" },
    }).allowed).toBe(false);
  });

  it("walks the fifteen synthetic scenarios without a live side effect", async () => {
    const before = catalogHash();
    const result = await requestProductionRehearsal({
      idempotencyKey: "synthetic-suite",
      apiKey: SECRET,
    });
    const again = await requestProductionRehearsal({
      idempotencyKey: "synthetic-suite",
      apiKey: SECRET,
    });
    const scenarios = result.scenarios;
    expect(result.code).toBe("synthetic_rehearsal_not_production");
    expect(result.ok).toBe(false);
    expect(result.productionRun).toBe(false);
    expect(result.live).toBe(false);
    expect(result.executed).toBe(false);
    expect(result.networkAttempted).toBe(false);
    expect(result.completion).toBe("NOT_VERIFIED_COMPLETE");
    expect(result.classification.production).toBe("BLOCKED_EXTERNAL");
    expect(result.classification.live).toBe("LIVE_OPERATION_NOT_VERIFIED");
    expect(scenarios.productEligible).toBe(true);
    expect(scenarios.published).toBe(false);
    expect(scenarios.missingStock).toBe(true);
    expect(scenarios.profitRejected).toBe(true);
    expect(scenarios.paymentState).toBe("AUTHORIZED");
    expect(scenarios.paymentCaptured).toBe(true);
    expect(scenarios.paymentTimeout).toBe(true);
    expect(scenarios.supplierPurchase).toBe(true);
    expect(scenarios.supplierTimeout).toBe(true);
    expect(scenarios.supplierDuplicate).toBe(true);
    expect(scenarios.carrierIsolated).toBe(true);
    expect(scenarios.listingPublished).toBe(false);
    expect(scenarios.listingCode).toBe("channel_unknown");
    expect(scenarios.refundCode).toBe("HUMAN_GATE_REQUIRED");
    expect(scenarios.approvalStatus).toBe("WAITING_APPROVAL");
    expect(scenarios.selfApproval).toBe("PERMISSION_DENIED");
    expect(scenarios.approvedNotExecuted).toBe(true);
    expect(scenarios.rejected).toBe(true);
    expect(scenarios.approvalExecuted).toBe(false);
    expect(scenarios.approvalStates).toEqual({
      suggested: true,
      drafted: true,
      pendingApproval: true,
      approvedNotExecuted: true,
      executed: false,
      rejected: true,
      failed: false,
      pendingReconciliation: true,
    });
    expect(scenarios.identityRestricted).toBe(true);
    expect(scenarios.sanctionsOutcome).not.toBe("CLEARED");
    expect(scenarios.aiDenied).toBe(true);
    expect(scenarios.queueDuplicate).toBe(true);
    expect(scenarios.queueDenied).toBe(true);
    expect(scenarios.workerIncomplete).toBe(true);
    expect(scenarios.journeyOk).toBe(true);
    expect(scenarios.journeyCaptured).toBe(true);
    expect(scenarios.salesLocked).toBe(true);
    expect(scenarios.reserveRate).toBe(0.25);
    expect(scenarios.germanySeparate).toBe(true);
    expect(scenarios.actuals).toBe(false);
    expect(again.duplicateOperation).toBe(true);
    expect(again.productionRun).toBe(false);
    expect(JSON.stringify(getProductionRehearsalAudit())).not.toContain(SECRET);
    expect(catalogHash()).toBe(before);
    expect(catalogHash()).toBe(expectedHash);
  });

  it("refuses a production target, an unarmed token, and an uncertain retry", async () => {
    const blocked = await requestProductionRehearsal({ production: true, idempotencyKey: "live" });
    expect(blocked.code).toBe("production_rehearsal_blocked");
    expect(blocked.executed).toBe(false);
    expect(blocked.scenarios).toBeUndefined();

    const token = await requestProductionRehearsal({
      dryRun: false,
      apiKey: SECRET,
      idempotencyKey: "token",
    });
    expect(token.code).toBe("production_rehearsal_not_armed");
    expect(token.productionRun).toBe(false);

    const armed = await requestProductionRehearsal({
      dryRun: false,
      productionRehearsalArmed: true,
      approvedHost: "rehearsal.example.test",
      apiKey: SECRET,
      idempotencyKey: "armed",
    });
    expect(armed.code).toBe("egress_denied");
    expect(armed.networkAttempted).toBe(false);
    expect(armed.productionRun).toBe(false);

    const timeout = await requestProductionRehearsal({ idempotencyKey: "timeout" }, {
      transport: async () => {
        const error = new Error("timeout");
        error.name = "AbortError";
        throw error;
      },
    });
    const retried = await requestProductionRehearsal({ idempotencyKey: "timeout" }, {
      transport: async () => ({ status: 200, executed: true }),
    });
    expect(timeout.code).toBe("pending_reconciliation");
    expect(timeout.uncertain).toBe(true);
    expect(timeout.retryAllowed).toBe(false);
    expect(timeout.executed).toBe(false);
    expect(retried.duplicateOperation).toBe(true);
    expect(retried.code).toBe("pending_reconciliation");
    expect(retried.executed).toBe(false);
  });
});
