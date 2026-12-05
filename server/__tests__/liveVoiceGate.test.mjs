import { afterEach, describe, expect, it } from "vitest";
import { mkdtempSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  requestStaffTask,
  evaluateVoiceSafety,
  getVoiceAudit,
  clearVoiceState,
} = require("../lib/voice/liveVoiceGate.js");
const { getMember, roster, canShare, CLASSIFICATION } = require("../lib/pusat/council.js");
const { assessVoice } = require("../lib/voice/voiceReadiness.js");
const { authorizeOutbound } = require("../lib/voice/councilVoice.js");
const { createApprovalCenter } = require("../lib/pusat/humanApproval.js");
const { PRODUCTION_SAFETY_LOCK } = require("../lib/commerce/productionSafetyLock.js");
const { evaluateEgress } = require("../lib/security/egressPolicy.js");

const SECRET = "sip-voice-secret";
const envBackup = { ...process.env };

function task(extra = {}) {
  return {
    actorId: "pusat",
    idempotencyKey: "voice-task-1",
    taskKind: "security_review",
    sipPassword: SECRET,
    ...extra,
  };
}

afterEach(() => {
  process.env = { ...envBackup };
  clearVoiceState();
});

describe("T-13.2 live voice gate", () => {
  it("routes a task to the authorized specialist and refuses another role", async () => {
    const security = await requestStaffTask(task());
    const stock = await requestStaffTask(task({
      idempotencyKey: "voice-task-stock",
      actorId: "stock_ai",
      assigneeId: "stock_ai",
    }));
    const category = await requestStaffTask(task({
      idempotencyKey: "voice-task-textile",
      taskKind: "category_read",
      categoryCode: "bz.17",
    }));
    const missing = await requestStaffTask(task({
      idempotencyKey: "voice-task-missing",
      taskKind: "category_read",
      categoryCode: "bz.missing",
    }));
    expect(security.ok).toBe(true);
    expect(security.assigneeId).toBe("esat_bey");
    expect(security.status).toBe("recorded");
    expect(security.liveCalls).toBe(false);
    expect(stock.code).toBe("role_not_authorized");
    expect(stock.executed).toBe(false);
    expect(category.assigneeId).toBe("textile_ai");
    expect(missing.code).toBe("route_not_authorized");
    expect(missing.complete).toBe(false);
    expect(roster().some((member) => member.id === "pusat")).toBe(true);
    expect(roster().some((member) => member.id === "sinan_bey")).toBe(true);
    expect(getMember("phone_ai").liveCalls).toBe(false);
  });

  it("does not execute a duplicate, a timeout, or a conflicting answer", async () => {
    let calls = 0;
    const first = await requestStaffTask(task({ idempotencyKey: "voice-once" }), {
      worker: async () => {
        calls += 1;
        return { answers: ["one"] };
      },
    });
    const second = await requestStaffTask(task({ idempotencyKey: "voice-once", reportComplete: true }), {
      worker: async () => {
        calls += 1;
        return { answers: ["two"] };
      },
    });
    expect(first.complete).toBe(true);
    expect(second.duplicateOperation).toBe(true);
    expect(calls).toBe(1);

    const timeout = await requestStaffTask(task({ idempotencyKey: "voice-timeout", reportComplete: true }), {
      worker: async () => {
        const error = new Error("worker timeout");
        error.name = "AbortError";
        error.code = "timeout";
        throw error;
      },
    });
    expect(timeout.code).toBe("pending_reconciliation");
    expect(timeout.complete).toBe(false);
    expect(timeout.retryAllowed).toBe(false);

    const conflict = await requestStaffTask(task({ idempotencyKey: "voice-conflict", reportComplete: true }), {
      worker: async () => ({ answers: ["allow", "deny"] }),
    });
    expect(conflict.code).toBe("conflicting_response");
    expect(conflict.status).toBe("escalated");
    expect(conflict.complete).toBe(false);
  });

  it("keeps restricted memory private and requires a human for a sensitive action", async () => {
    const memory = await requestStaffTask(task({
      idempotencyKey: "voice-memory",
      memory: { fromId: "esat_bey", toId: "customer_ai", classification: CLASSIFICATION.RESTRICTED },
    }));
    const shared = canShare({ fromId: "pusat", toId: "dogu_bey", classification: CLASSIFICATION.SHARED });
    const refund = await requestStaffTask(task({ idempotencyKey: "voice-refund", taskKind: "refund" }));
    const self = await requestStaffTask(task({
      idempotencyKey: "voice-self",
      taskKind: "voice_call",
      actorId: "phone_ai",
      humanApproved: true,
      approverId: "phone_ai",
    }));
    const approved = await requestStaffTask(task({
      idempotencyKey: "voice-approved",
      taskKind: "voice_call",
      humanApproved: true,
      approverId: "human",
      destination: "+490000000",
    }));
    expect(memory.code).toBe("memory_denied");
    expect(memory.memoryAllowed).toBe(false);
    expect(shared).toBe(true);
    expect(refund.code).toBe("human_approval_required");
    expect(refund.refundIssued).toBe(false);
    expect(self.code).toBe("self_approval_denied");
    expect(self.callPlaced).toBe(false);
    expect(approved.code).toBe("live_voice_not_verified");
    expect(approved.status).toBe("approved_not_executed");
    expect(approved.complete).toBe(false);
    expect(approved.callPlaced).toBe(false);
    expect(approved.outboundCode).toBe("PROVIDER_NOT_CONFIGURED");
    expect(JSON.stringify(getVoiceAudit())).not.toContain(SECRET);
    expect(JSON.stringify(approved)).not.toContain("+490000000");
  });

  it("blocks a live call when credentials exist, sales are on, or egress denies it", async () => {
    process.env.BUZZARD_SIP_URI = "sip:blocked@example.test";
    process.env.BUZZARD_SIP_USER = "blocked";
    process.env.BUZZARD_SIP_PASSWORD = SECRET;
    process.env.BUZZARD_STT_ENDPOINT = "https://stt.example.test";
    process.env.BUZZARD_TTS_ENDPOINT = "https://tts.example.test";
    expect(assessVoice().status).toBe("CODE_READY");
    expect(assessVoice().liveCalls).toBe(false);
    const unarmed = await requestStaffTask(task({
      idempotencyKey: "voice-unarmed",
      taskKind: "voice_call",
      dryRun: false,
      humanApproved: true,
      approverId: "human",
    }));
    expect(unarmed.code).toBe("voice_not_armed");
    expect(unarmed.liveCalls).toBe(false);
    expect(unarmed.credentialsAreNotArming).toBe(true);

    process.env.BUZZARD_SALES_ENABLED = "1";
    expect((await requestStaffTask(task({ idempotencyKey: "voice-sales" }))).code).toBe("sales_locked");
    process.env.BUZZARD_SALES_ENABLED = "0";
    expect(evaluateVoiceSafety(false).code).toBe("production_safety_lock");
    expect(PRODUCTION_SAFETY_LOCK).toBe(true);

    clearVoiceState();
    const destination = "https://sip.example.test/sip";
    expect(evaluateEgress({ destinationUrl: destination, payload: { classification: "public" } }).allowed).toBe(false);
    const armed = await requestStaffTask(task({
      idempotencyKey: "voice-armed",
      taskKind: "voice_call",
      dryRun: false,
      voiceArmed: true,
      humanApproved: true,
      approverId: "operator",
      approvedHost: "sip.example.test",
    }));
    expect(armed.code).toBe("egress_denied");
    expect(armed.callPlaced).toBe(false);
    expect(armed.providerCalled).toBe(false);
    expect(armed.networkAttempted).toBe(false);
    expect(JSON.stringify(getVoiceAudit())).not.toContain(SECRET);

    const direct = authorizeOutbound({
      actorId: "phone_ai",
      destination: "+490000000",
      purpose: "voice_call",
      userAuthorized: true,
    });
    expect(direct.placed).toBe(false);
    expect(direct.liveCalls).toBe(false);

    const center = createApprovalCenter({
      dbPath: path.join(mkdtempSync(path.join(os.tmpdir(), "buzzard-voice-")), "approvals.sqlite"),
    });
    const submitted = center.submit({
      action: "voice_call",
      requestedBy: "phone_ai",
      reason: "synthetic",
      taskId: "voice-approval-1",
    });
    const decided = center.decide({ id: submitted.item.id, approved: true, actorId: "phone_ai" });
    center.close();
    expect(decided.code).toBe("PERMISSION_DENIED");
  });
});
