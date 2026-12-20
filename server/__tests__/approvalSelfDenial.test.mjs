import { createRequire } from "node:module";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const { createApprovalCenter, RISK } = require("../lib/pusat/humanApproval.js");
const { createOrchestrator } = require("../lib/pusat/orchestrator.js");
const { buyStock } = require("../lib/buzzardNative/core/specialists/stockEngine.js");

const dirs = [];

function tempDir(prefix) {
  const dir = mkdtempSync(path.join(os.tmpdir(), prefix));
  dirs.push(dir);
  return dir;
}

afterEach(() => {
  while (dirs.length) rmSync(dirs.pop(), { recursive: true, force: true });
});

describe("AI_SELF_APPROVAL_DENIED", () => {
  it("rejects an AI approving its own task", () => {
    const center = createApprovalCenter({ dbPath: path.join(tempDir("self-"), "approvals.sqlite") });
    const held = center.submit({
      action: "PRICE_CALCULATE",
      requestedBy: "pricing_ai",
      risk: RISK.HIGH,
      taskId: "self-1",
    });
    const denied = center.decide({
      id: held.item.id,
      approved: true,
      actorId: "pricing_ai",
      humanActorId: "pricing_ai",
    });
    expect(denied.ok).toBe(false);
    expect(denied.code).toBe("AI_SELF_APPROVAL_DENIED");
    expect(center.pending()).toHaveLength(1);
    center.close();
  });

  it("rejects an AI disguised as a human role", () => {
    const center = createApprovalCenter({ dbPath: path.join(tempDir("disguise-"), "approvals.sqlite") });
    const held = center.submit({
      action: "CAPTURE_PAYMENT",
      requestedBy: "finance_ai",
      risk: RISK.CRITICAL,
      taskId: "pay-self",
    });
    expect(center.decide({
      id: held.item.id,
      approved: true,
      actorId: "human",
      humanActorId: "finance_ai",
    }).code).toBe("AI_SELF_APPROVAL_DENIED");
    expect(center.decide({
      id: held.item.id,
      approved: true,
      actorId: "human",
    }).code).toBe("HUMAN_IDENTITY_REQUIRED");
    center.close();
  });

  it("accepts a verified human identity and records it", () => {
    const center = createApprovalCenter({ dbPath: path.join(tempDir("human-"), "approvals.sqlite") });
    const held = center.submit({
      action: "READ",
      requestedBy: "pricing_ai",
      risk: RISK.HIGH,
      taskId: "human-1",
    });
    const decided = center.decide({
      id: held.item.id,
      approved: true,
      actorId: "operator",
      humanActorId: "ops.lead.1",
    });
    expect(decided.ok).toBe(true);
    expect(decided.item.decided_by).toBe("ops.lead.1");
    expect(decided.item.requested_by).toBe("pricing_ai");
    center.close();
  });

  it("keeps STOCK_BUY blocked after any approval attempt", () => {
    const orch = createOrchestrator({ dbPath: path.join(tempDir("stock-"), "orch.sqlite") });
    const queued = orch.schedule({
      title: "stock-buy-attempt",
      assigneeId: "stock_ai",
      ownerId: "pusat",
      kind: "STOCK_BUY",
      needsApproval: true,
    });
    if (queued.approval?.id) {
      const denied = orch.approvals.decide({
        id: queued.approval.id,
        approved: true,
        actorId: "stock_ai",
        humanActorId: "stock_ai",
      });
      expect(denied.code).toBe("AI_SELF_APPROVAL_DENIED");
    }
    expect(buyStock().code).toBe("BLOCKED");
    expect(buyStock().purchased).toBe(false);
    orch.close();
  });
});
