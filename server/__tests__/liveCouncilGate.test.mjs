import { afterEach, describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  requestSpecialistCouncil,
  evaluateCouncilSafety,
  getCouncilAudit,
  clearCouncilState,
} = require("../lib/buzzardNative/core/liveCouncilGate.js");
const { dispatch } = require("../lib/buzzardNative/core/specialistDispatch.js");
const { evaluatePhase14AiSpecialists } = require("../lib/platform/phase14AiSpecialists.js");
const { PRODUCTION_SAFETY_LOCK } = require("../lib/commerce/productionSafetyLock.js");
const { evaluateEgress } = require("../lib/security/egressPolicy.js");

const SECRET = "openai-council-secret";
const OTHER = "other-customer@example.test";
const envBackup = { ...process.env };

function task(extra = {}) {
  return {
    actorId: "pusat",
    idempotencyKey: "council-1",
    taskKind: "seo_draft",
    apiKey: SECRET,
    input: {
      titleFacts: ["Bremsbelag", "Vorderachse"],
      customerEmail: OTHER,
    },
    ...extra,
  };
}

afterEach(() => {
  process.env = { ...envBackup };
  clearCouncilState();
});

describe("T-14.2 live LLM council gate", () => {
  it("keeps the phase gate blocked and routes only the authorized specialist", () => {
    const phase = evaluatePhase14AiSpecialists();
    const refund = dispatch({ agentId: "banu_hanim", kind: "CUSTOMER_REFUND", input: {} });
    expect(phase.blockedExternal).toContain("SPEC_LIVE_COUNCIL");
    expect(phase.completeClaim).toBe(false);
    expect(refund.ok).toBe(false);
    expect(refund.code).toBe("HUMAN_GATE_REQUIRED");
    expect(refund.llmCompleted).toBe(false);
  });

  it("drafts inside the specialist role and refuses another role", async () => {
    const seo = await requestSpecialistCouncil(task());
    const price = await requestSpecialistCouncil(task({
      idempotencyKey: "council-price",
      taskKind: "price_read",
      input: { supplierCost: 10 },
    }));
    const foreign = await requestSpecialistCouncil(task({
      idempotencyKey: "council-foreign",
      taskKind: "customer_refund",
      actorId: "pricing_ai",
    }));
    const customer = await requestSpecialistCouncil(task({
      idempotencyKey: "council-customer",
      taskKind: "customer_read",
      input: { customerEmail: OTHER },
    }));
    expect(seo.ok).toBe(true);
    expect(seo.agentId).toBe("seo_ai");
    expect(seo.status).toBe("draft");
    expect(seo.complete).toBe(false);
    expect(seo.liveCouncilComplete).toBe(false);
    expect(seo.llmCompleted).toBe(false);
    expect(seo.hostedProvider).toBeNull();
    expect(JSON.stringify(seo)).not.toContain(OTHER);
    expect(price.code).toBe("specialist_incomplete");
    expect(price.complete).toBe(false);
    expect(foreign.code).toBe("role_not_authorized");
    expect(foreign.refundIssued).toBe(false);
    expect(customer.code).toBe("specialist_incomplete");
    expect(customer.specialistCode).toBe("UNVERIFIED_ORDER");
    expect(JSON.stringify(customer)).not.toContain(OTHER);
  });

  it("does not run a duplicate, a timeout, or a conflict as a completed council", async () => {
    let calls = 0;
    const first = await requestSpecialistCouncil(task({ idempotencyKey: "council-once" }), {
      worker: async () => {
        calls += 1;
        return { answers: ["draft"] };
      },
    });
    const second = await requestSpecialistCouncil(task({ idempotencyKey: "council-once", reportComplete: true }), {
      worker: async () => {
        calls += 1;
        return { answers: ["other"] };
      },
    });
    const timeout = await requestSpecialistCouncil(task({ idempotencyKey: "council-timeout", reportComplete: true }), {
      worker: async () => {
        const error = new Error("council timeout");
        error.name = "AbortError";
        error.code = "timeout";
        throw error;
      },
    });
    const conflict = await requestSpecialistCouncil(task({ idempotencyKey: "council-conflict", reportComplete: true }), {
      worker: async () => ({ answers: ["publish", "hold"] }),
    });
    expect(first.status).toBe("draft");
    expect(second.duplicateOperation).toBe(true);
    expect(second.complete).toBe(false);
    expect(calls).toBe(1);
    expect(timeout.code).toBe("pending_reconciliation");
    expect(timeout.complete).toBe(false);
    expect(timeout.llmCompleted).toBe(false);
    expect(conflict.code).toBe("conflicting_response");
    expect(conflict.status).toBe("escalated");
    expect(conflict.liveCouncilComplete).toBe(false);
  });

  it("isolates memory and blocks a live model call", async () => {
    const memory = await requestSpecialistCouncil(task({
      idempotencyKey: "council-memory",
      memory: { ownerId: "banu_hanim", readerId: "pricing_ai" },
    }));
    const refund = await requestSpecialistCouncil(task({
      idempotencyKey: "council-refund",
      taskKind: "customer_refund",
      actorId: "banu_hanim",
      input: { humanApproved: true, customerEmail: OTHER },
    }));
    expect(memory.code).toBe("memory_denied");
    expect(memory.memoryAllowed).toBe(false);
    expect(refund.code).toBe("human_approval_required");
    expect(refund.refundIssued).toBe(false);
    expect(refund.complete).toBe(false);
    expect(JSON.stringify(getCouncilAudit())).not.toContain(SECRET);
    expect(JSON.stringify(getCouncilAudit())).not.toContain(OTHER);

    process.env.OPENAI_API_KEY = SECRET;
    const unarmed = await requestSpecialistCouncil(task({
      idempotencyKey: "council-live",
      taskKind: "live_council",
      dryRun: false,
    }));
    expect(unarmed.code).toBe("llm_council_not_armed");
    expect(unarmed.providerCalled).toBe(false);
    expect(unarmed.credentialsAreNotArming).toBe(true);

    process.env.BUZZARD_SALES_ENABLED = "1";
    expect((await requestSpecialistCouncil(task({ idempotencyKey: "council-sales" }))).code).toBe("sales_locked");
    process.env.BUZZARD_SALES_ENABLED = "0";
    expect(evaluateCouncilSafety(false).code).toBe("production_safety_lock");
    expect(PRODUCTION_SAFETY_LOCK).toBe(true);

    clearCouncilState();
    const destination = "https://api.openai.com/v1/chat";
    expect(evaluateEgress({ destinationUrl: destination, payload: { classification: "public" } }).allowed).toBe(false);
    const armed = await requestSpecialistCouncil(task({
      idempotencyKey: "council-armed",
      taskKind: "live_council",
      dryRun: false,
      llmCouncilArmed: true,
      approvedHost: "api.openai.com",
    }));
    expect(armed.code).toBe("egress_denied");
    expect(armed.networkAttempted).toBe(false);
    expect(armed.llmCompleted).toBe(false);
    expect(armed.liveCouncilComplete).toBe(false);
    expect(JSON.stringify(getCouncilAudit())).not.toContain(SECRET);
  });
});
