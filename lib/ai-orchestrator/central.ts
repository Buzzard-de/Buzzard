/**
 * Central local AI orchestration facade.
 * Coordinates tasks, communication, memory, approvals, exceptions, and reporting.
 * Never marks work LIVE and never opens a production database.
 */
import { createTask } from "./task";
import { executeTask } from "./execution";
import { enqueueTask } from "./taskQueue";
import { createApprovalRequest, resolveApproval, getTaskApprovalStatus } from "./approval";
import { sendAiMessage, listInbox } from "./communication";
import { putMemory, getMemory } from "./memory";
import { recordOrchestratorException } from "./exceptions";
import { buildOrchestratorReport } from "./reporting";
import { getTask } from "./taskRegistry";
import { orchestratorFail, orchestratorOk, type OrchestratorResult } from "./result";
import type { CreateTaskInput, AiTask } from "./types";

export function orchestrateLocalTask(input: CreateTaskInput): OrchestratorResult<{
  task: AiTask;
  approvalStatus: string;
  executed: boolean;
}> {
  const created = createTask(input);
  if (!created.ok || !created.task) {
    return orchestratorFail(created.errorCode || "TASK_CREATE_FAILED", created.errorMessage || "Task was not created");
  }
  enqueueTask(created.task.taskId);
  const executed = executeTask(created.task.taskId);
  const task = getTask(created.task.taskId) || created.task;
  if (!executed.ok && executed.errorCode === "APPROVAL_REQUIRED") {
    return orchestratorOk(
      { task, approvalStatus: getTaskApprovalStatus(task.taskId), executed: false },
      "WAITING_FOR_HUMAN_APPROVAL"
    );
  }
  if (!executed.ok) {
    recordOrchestratorException({
      taskId: task.taskId,
      code: executed.errorCode || "TASK_FAILED",
      message: executed.errorMessage,
    });
    return orchestratorFail(executed.errorCode || "TASK_FAILED", executed.errorMessage || "Task failed", {
      task,
      approvalStatus: getTaskApprovalStatus(task.taskId),
      executed: false,
    });
  }
  return orchestratorOk({
    task,
    approvalStatus: getTaskApprovalStatus(task.taskId),
    executed: true,
  });
}

export function requestHumanApproval(input: {
  taskId: string;
  requestedAction: string;
  reason: string;
  riskLevel: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  financialImpact?: number;
  requestedBy: string;
}): OrchestratorResult<ReturnType<typeof createApprovalRequest>> {
  const approval = createApprovalRequest(input);
  if (!approval) return orchestratorFail("TASK_NOT_FOUND", "task not found");
  return orchestratorOk(approval, "WAITING_FOR_HUMAN_APPROVAL");
}

export function decideHumanApproval(input: {
  approvalId: string;
  decision: "APPROVED" | "REJECTED";
  approvedBy: string;
  actorId?: string;
  humanActorId?: string;
}): OrchestratorResult<unknown> {
  const resolved = resolveApproval(input.approvalId, input.decision, input.approvedBy, {
    actorId: input.actorId,
    humanActorId: input.humanActorId,
  });
  if (!resolved.ok) {
    return orchestratorFail(resolved.errorCode || "APPROVAL_DENIED", resolved.errorCode || "APPROVAL_DENIED", resolved.approval);
  }
  return orchestratorOk(resolved.approval, input.decision);
}

export function communicateLocal(input: {
  from: string;
  to: string;
  body: string;
  correlationId?: string;
  taskId?: string;
}): OrchestratorResult<unknown> {
  return sendAiMessage(input);
}

export function rememberLocal(input: {
  ownerId: string;
  key: string;
  value: unknown;
  taskId?: string;
}): OrchestratorResult<unknown> {
  return putMemory(input);
}

export function recallLocal(ownerId: string, requesterId: string, key?: string): OrchestratorResult<unknown> {
  return getMemory(ownerId, requesterId, key);
}

export function inboxLocal(agentId: string): OrchestratorResult<unknown> {
  return listInbox(agentId);
}

export function reportLocal(): OrchestratorResult<unknown> {
  return buildOrchestratorReport();
}

export function getCentralOrchestrationStatus(): OrchestratorResult<{
  live: false;
  dryRun: true;
  hostedFactory: false;
  salesEnabled: false;
  stockBuy: "BLOCKED";
}> {
  return orchestratorOk({
    live: false,
    dryRun: true,
    hostedFactory: false,
    salesEnabled: false,
    stockBuy: "BLOCKED",
  });
}
