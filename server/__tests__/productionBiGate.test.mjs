import { afterEach, describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  requestProductionBi,
  evaluateBiSafety,
  getProductionBiAudit,
  clearProductionBiState,
} = require("../lib/admin/productionBiGate.js");
const { evaluatePhase19AdminReporting } = require("../lib/platform/phase19AdminReporting.js");
const { explainReserve, postNetIncome, resetPools, POOL_COUNTRIES, RESERVE_RATE } = require("../lib/commerce/taxPools.js");
const { can } = require("../lib/rbac.js");
const { PRODUCTION_SAFETY_LOCK } = require("../lib/commerce/productionSafetyLock.js");
const { evaluateEgress } = require("../lib/security/egressPolicy.js");

const SECRET = "bi-warehouse-secret";
const envBackup = { ...process.env };
const figures = {
  country: "FR",
  grossSales: 20000,
  productCosts: 4000,
  shippingCosts: 1000,
  commissions: 500,
  paymentFees: 500,
  refunds: 1000,
  operatingExpenses: 3000,
  vatEstimate: 2000,
};

afterEach(() => {
  process.env = { ...envBackup };
  clearProductionBiState();
  resetPools();
});

describe("T-19.2 production BI gate", () => {
  it("does not treat a local JSON report as a warehouse result", async () => {
    const phase = evaluatePhase19AdminReporting();
    const live = phase.checks.find((check) => check.id === "ADM_LIVE_BI");
    const report = await requestProductionBi({ ...figures, apiKey: SECRET, email: "buyer@example.test" });
    const again = await requestProductionBi({ ...figures, apiKey: SECRET });
    const posted = postNetIncome({ country: "FR", netIncome: 10000 });
    expect(live.ok).toBe(false);
    expect(live.status).toBe("BLOCKED_EXTERNAL");
    expect(phase.blockedExternal).toContain("ADM_LIVE_BI");
    expect(phase.completeClaim).toBe(false);
    expect(phase.evidence.salesEnabled).toBe(false);
    expect(POOL_COUNTRIES).toHaveLength(26);
    expect(POOL_COUNTRIES).not.toContain("DE");
    expect(RESERVE_RATE).toBe(0.25);
    expect(report.ok).toBe(false);
    expect(report.code).toBe("local_json_not_warehouse");
    expect(report.warehouseConnected).toBe(false);
    expect(report.actuals).toBe(false);
    expect(report.grossCents).toBe(20000);
    expect(report.netIncomeCents).toBe(10000);
    expect(report.reserveCents).toBe(2500);
    expect(report.reserveRate).toBe(0.25);
    expect(report.profitCents).toBe(7500);
    expect(report.vatEstimateCents).toBe(2000);
    expect(report.cashCents).toBeNull();
    expect(report.profitCents + report.reserveCents).toBe(report.netIncomeCents);
    expect(report.vatEstimateCents).not.toBe(report.reserveCents);
    expect(explainReserve(10000).reserve).toBe(2500);
    expect(posted.entry.reserve).toBe(2500);
    expect(posted.paymentAuthority).toBe(false);
    expect(again.duplicateOperation).toBe(true);
    expect(again.actuals).toBe(false);
    expect(JSON.stringify(getProductionBiAudit())).not.toContain(SECRET);
    expect(JSON.stringify(getProductionBiAudit())).not.toContain("buyer@example.test");
  });

  it("keeps Germany, losses, missing figures, roles, and AI tasks out of a success report", async () => {
    const germany = await requestProductionBi({ ...figures, country: "DE", idempotencyKey: "de" });
    const greece = await requestProductionBi({ ...figures, country: "GR", idempotencyKey: "gr" });
    const outside = await requestProductionBi({ ...figures, country: "US", idempotencyKey: "us" });
    const missing = await requestProductionBi({ ...figures, vatEstimate: undefined, idempotencyKey: "missing" });
    const loss = await requestProductionBi({
      ...figures,
      grossSales: 1000,
      productCosts: 4000,
      idempotencyKey: "loss",
    });
    const staff = await requestProductionBi({ ...figures, role: "staff", export: true, idempotencyKey: "staff" });
    const customers = await requestProductionBi({ ...figures, customerExport: true, idempotencyKey: "customers" });
    const self = await requestProductionBi({
      ...figures,
      idempotencyKey: "self",
      task: { actorId: "seo_ai", completedBy: "seo_ai", state: "completed" },
    });
    const approval = await requestProductionBi({
      ...figures,
      idempotencyKey: "approval",
      task: { actorId: "pusat", approvalActor: "pusat", state: "completed" },
    });
    const timeout = await requestProductionBi({
      ...figures,
      idempotencyKey: "task-timeout",
      task: { actorId: "pusat", state: "timeout" },
    });
    const liveClaim = await requestProductionBi({ ...figures, claimsLive: true, idempotencyKey: "live" });
    expect(germany.code).toBe("germany_separate");
    expect(germany.reserveCents).toBeNull();
    expect(germany.reserveRate).toBeNull();
    expect(postNetIncome({ country: "DE", netIncome: 10000 }).code).toBe("DE_USES_PRIOR_APPROVAL_RULE");
    expect(greece.code).toBe("local_json_not_warehouse");
    expect(greece.country).toBe("EL");
    expect(greece.reserveRate).toBe(0.25);
    expect(outside.code).toBe("not_a_pool_country");
    expect(missing.code).toBe("missing_figure");
    expect(loss.code).toBe("loss_estimate");
    expect(loss.profitCents).toBeNull();
    expect(loss.reserveCents).toBe(0);
    expect(can("staff", "analytics.export")).toBe(false);
    expect(can("catalog_manager", "analytics.export")).toBe(true);
    expect(staff.code).toBe("export_denied");
    expect(customers.code).toBe("customer_export_denied");
    expect(customers.customerExported).toBe(false);
    expect(self.code).toBe("self_completion_denied");
    expect(self.completed).toBe(false);
    expect(approval.code).toBe("self_approval_denied");
    expect(timeout.code).toBe("task_timeout");
    expect(timeout.completed).toBe(false);
    expect(liveClaim.code).toBe("simulated_status_rejected");
    expect(liveClaim.actuals).toBe(false);
  });

  it("does not open a warehouse when a token exists, sales are on, or the host times out", async () => {
    let calls = 0;
    const timeout = await requestProductionBi(figures, {
      transport: async () => {
        calls += 1;
        const error = new Error("warehouse timeout");
        error.name = "AbortError";
        error.code = "timeout";
        throw error;
      },
    });
    const again = await requestProductionBi(figures, {
      transport: async () => {
        calls += 1;
        return { status: 200, actuals: true, warehouseConnected: true };
      },
    });
    expect(timeout.code).toBe("pending_reconciliation");
    expect(timeout.warehouseConnected).toBe(false);
    expect(timeout.actuals).toBe(false);
    expect(timeout.retryAllowed).toBe(false);
    expect(again.duplicateOperation).toBe(true);
    expect(calls).toBe(1);

    clearProductionBiState();
    const accepted = await requestProductionBi({ ...figures, idempotencyKey: "bi-200" }, {
      transport: async () => ({ status: 200, actuals: true }),
    });
    expect(accepted.code).toBe("local_json_not_warehouse");
    expect(accepted.actuals).toBe(false);
    expect(accepted.warehouseConnected).toBe(false);

    process.env.BI_WAREHOUSE_TOKEN = SECRET;
    const unarmed = await requestProductionBi({ ...figures, dryRun: false, apiKey: SECRET, idempotencyKey: "unarmed" });
    expect(unarmed.code).toBe("bi_warehouse_not_armed");
    expect(unarmed.warehouseConnected).toBe(false);
    expect(unarmed.credentialsAreNotArming).toBe(true);

    process.env.BUZZARD_SALES_ENABLED = "1";
    expect((await requestProductionBi(figures)).code).toBe("sales_locked");
    process.env.BUZZARD_SALES_ENABLED = "0";
    expect(evaluateBiSafety(false).code).toBe("production_safety_lock");
    expect(PRODUCTION_SAFETY_LOCK).toBe(true);

    clearProductionBiState();
    const destination = "https://bi.example.test/query";
    expect(evaluateEgress({ destinationUrl: destination, payload: { classification: "finance" } }).allowed).toBe(false);
    let armedCalls = 0;
    const armed = await requestProductionBi({
      ...figures,
      dryRun: false,
      biWarehouseArmed: true,
      approvedHost: "bi.example.test",
      apiKey: SECRET,
      idempotencyKey: "armed",
    }, {
      transport: async () => {
        armedCalls += 1;
        return { status: 200, actuals: true };
      },
    });
    expect(armed.code).toBe("egress_denied");
    expect(armed.warehouseConnected).toBe(false);
    expect(armed.actuals).toBe(false);
    expect(armed.networkAttempted).toBe(false);
    expect(armed.customerExported).toBe(false);
    expect(armedCalls).toBe(0);
    expect(JSON.stringify(getProductionBiAudit())).not.toContain(SECRET);
  });
});
