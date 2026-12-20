import { mkdtempSync } from "fs";
import os from "os";
import path from "path";
import { beforeEach, describe, expect, it } from "vitest";
import {
  seedOrchestratorFixtures,
  buildFinanceAnalysisInput,
  createTask,
  executeTask,
  inspectTask,
  getTaskApprovalStatus,
  resolveApproval,
  createApprovalRequest,
  bindCommunicationFile,
  sendAiMessage,
  listInbox,
  bindMemoryFile,
  putMemory,
  getMemory,
  recordOrchestratorException,
  listOrchestratorExceptions,
  buildOrchestratorReport,
  orchestrateLocalTask,
  requestHumanApproval,
  decideHumanApproval,
  communicateLocal,
  rememberLocal,
  recallLocal,
  reportLocal,
  getCentralOrchestrationStatus,
  clearCommunication,
  clearMemory,
  clearOrchestratorExceptions,
} from "./index";

function tempFile(name: string): string {
  return path.join(mkdtempSync(path.join(os.tmpdir(), "buzzard-g08-ai-")), name);
}

describe("AI orchestrator local completion", () => {
  beforeEach(() => {
    seedOrchestratorFixtures();
    clearCommunication();
    clearMemory();
    clearOrchestratorExceptions();
  });

  it("keeps high-risk approval pending until a human identity is verified", () => {
    const created = createTask(buildFinanceAnalysisInput());
    executeTask(created.task!.taskId);
    const approval = createApprovalRequest({
      taskId: created.task!.taskId,
      requestedAction: "FINANCIAL_RECONCILIATION",
      reason: "High-risk finance review",
      riskLevel: "HIGH",
      financialImpact: 1200,
      requestedBy: "FINANCE_AI",
    });
    expect(approval?.status).toBe("PENDING");
    expect(getTaskApprovalStatus(created.task!.taskId)).toBe("PENDING");

    expect(resolveApproval(approval!.approvalId, "APPROVED", "").errorCode).toBe("HUMAN_IDENTITY_REQUIRED");
    expect(resolveApproval(approval!.approvalId, "APPROVED", "human").errorCode).toBe("HUMAN_IDENTITY_REQUIRED");
    expect(resolveApproval(approval!.approvalId, "APPROVED", "FINANCE_AI").errorCode).toBe("AI_SELF_APPROVAL_DENIED");
    expect(resolveApproval(approval!.approvalId, "APPROVED", "pusat").errorCode).toBe("AI_SELF_APPROVAL_DENIED");
    expect(getTaskApprovalStatus(created.task!.taskId)).toBe("PENDING");

    const decided = decideHumanApproval({
      approvalId: approval!.approvalId,
      decision: "APPROVED",
      approvedBy: "admin@test",
      actorId: "human",
      humanActorId: "admin@test",
    });
    expect(decided.ok).toBe(true);
    expect(decided.live).toBe(false);
    expect(decided.dryRun).toBe(true);
    expect(getTaskApprovalStatus(created.task!.taskId)).toBe("APPROVED");
    expect(inspectTask(created.task!.taskId).approvals[0].approvedBy).toBe("admin@test");
  });

  it("records communication, memory, exceptions, and a dry-run report from temp files", () => {
    const comms = bindCommunicationFile(tempFile("comms.json"));
    const memory = bindMemoryFile(tempFile("memory.json"));
    expect(comms.ok).toBe(true);
    expect(memory.ok).toBe(true);

    const sent = communicateLocal({
      from: "pusat",
      to: "pricing_ai",
      body: "Prepare a dry-run quote",
      correlationId: "corr-g08-1",
    });
    expect(sent.ok).toBe(true);
    expect(listInbox("pricing_ai").data).toHaveLength(1);

    const stored = rememberLocal({ ownerId: "pusat", key: "quote-note", value: { sku: "BZ-1", token: "secret-value" } });
    expect(stored.ok).toBe(true);
    const recalled = recallLocal("pusat", "pusat", "quote-note");
    expect(recalled.ok).toBe(true);
    expect(recallLocal("pusat", "pricing_ai").ok).toBe(false);

    const exception = recordOrchestratorException({
      taskId: "task-g08",
      code: "STOCK_BUY_BLOCKED",
      message: "Stock buy stays blocked",
    });
    expect(exception.ok).toBe(true);
    expect(exception.data?.retryable).toBe(false);
    expect(listOrchestratorExceptions({ status: "OPEN" }).data).toHaveLength(1);

    const report = reportLocal();
    expect(report.ok).toBe(true);
    expect(report.live).toBe(false);
    expect(report.dryRun).toBe(true);
    expect((report.data as { stockBuy: string }).stockBuy).toBe("BLOCKED");
    expect(buildOrchestratorReport().data?.salesEnabled).toBe(false);
    expect(getCentralOrchestrationStatus().data?.hostedFactory).toBe(false);
  });

  it("orchestrates a local analysis task without live side effects", () => {
    const ran = orchestrateLocalTask({
      taskType: "PRODUCT_ANALYSIS",
      workerId: "PRODUCT_AI",
      entityType: "PRODUCT",
      entityId: "prod_tire_225_45_r17",
      context: { productId: "prod_tire_225_45_r17" },
      source: "SYSTEM",
    });
    expect(ran.live).toBe(false);
    expect(ran.dryRun).toBe(true);
    expect(ran.ok).toBe(true);
    expect(ran.data?.executed).toBe(true);
  });

  it("refuses durable files outside the temp directory", () => {
    const blocked = bindMemoryFile("/workspace/server/data/buzzard.db");
    expect(blocked.ok).toBe(false);
    expect(blocked.code).toBe("DURABLE_PATH_BLOCKED");
    const worktree = bindCommunicationFile("/tmp/buzzard-parallel-c293/g08-pusat/comms.json");
    expect(worktree.ok).toBe(false);
  });

  it("leaves a requested commercial approval pending after an AI decide attempt", () => {
    const created = createTask(buildFinanceAnalysisInput());
    const requested = requestHumanApproval({
      taskId: created.task!.taskId,
      requestedAction: "STOCK_BUY",
      reason: "AI asked to purchase stock",
      riskLevel: "CRITICAL",
      requestedBy: "FINANCE_AI",
    });
    expect(requested.ok).toBe(true);
    const approvalId = (requested.data as { approvalId: string }).approvalId;
    const denied = decideHumanApproval({
      approvalId,
      decision: "APPROVED",
      approvedBy: "FINANCE_AI",
    });
    expect(denied.ok).toBe(false);
    expect(denied.code).toBe("AI_SELF_APPROVAL_DENIED");
    expect(getTaskApprovalStatus(created.task!.taskId)).toBe("PENDING");
  });
});
