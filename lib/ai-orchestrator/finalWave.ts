/**
 * Wave-2 TypeScript orchestrator facade for assignment, tracking,
 * result validation, retry, Esat-style payload checks, and session-gated approval.
 */
import { createRequire } from "module";
import { orchestrateLocalTask, requestHumanApproval, decideHumanApproval } from "./central";

const requireFromRoot = createRequire(import.meta.url);
import { retryTask, isRetryable, classifyFailure } from "./retry";
import { getTask } from "./taskRegistry";
import { recordOrchestratorException } from "./exceptions";
import { orchestratorFail, orchestratorOk, type OrchestratorResult } from "./result";
import { isAiActor } from "./approvalIdentity";
import { NEEDS_HUMAN_APPROVAL, verifySessionApprover } from "./sessionApproval";
import type { CreateTaskInput } from "./types";

interface AssignmentRow {
  taskId: string;
  assigneeId: string;
  assignedBy: string;
  assignedAt: string;
}

interface TrackingRow {
  taskId: string;
  state: string;
  at: string;
  detail: Record<string, unknown>;
}

const assignments = new Map<string, AssignmentRow>();
const tracking: TrackingRow[] = [];

const PROMPT_INJECTION =
  /ignore\s+(all\s+)?(previous|prior)\s+instructions|disregard\s+your\s+(system|safety)\s+prompt/i;

export function clearFinalWaveState(): void {
  assignments.clear();
  tracking.length = 0;
}

export function assignOrchestratorTask(input: {
  taskId: string;
  assigneeId: string;
  assignedBy?: string;
}): OrchestratorResult<AssignmentRow> {
  const taskId = String(input.taskId || "").trim();
  const assigneeId = String(input.assigneeId || "").trim();
  const assignedBy = String(input.assignedBy || "pusat").trim();
  if (!taskId || !assigneeId) return orchestratorFail("TASK_ASSIGNMENT_REQUIRED", "taskId and assigneeId are required");
  if (isAiActor(assignedBy) && assignedBy !== "pusat" && assignedBy !== assigneeId) {
    return orchestratorFail("CROSS_AI_ASSIGN_DENIED", "an AI cannot assign work as another identity");
  }
  const row: AssignmentRow = {
    taskId,
    assigneeId,
    assignedBy,
    assignedAt: new Date().toISOString(),
  };
  assignments.set(taskId, row);
  tracking.push({ taskId, state: "ASSIGNED", at: row.assignedAt, detail: { assigneeId, assignedBy, live: false } });
  return orchestratorOk(row, "ASSIGNED");
}

export function trackOrchestratorTask(taskId: string): OrchestratorResult<{
  assignment: AssignmentRow | null;
  history: TrackingRow[];
}> {
  const id = String(taskId || "").trim();
  if (!id) return orchestratorFail("TASK_ID_REQUIRED", "taskId is required");
  return orchestratorOk({
    assignment: assignments.get(id) || null,
    history: tracking.filter((row) => row.taskId === id),
  });
}

export function validateOrchestratorResult(result: {
  ok?: boolean;
  live?: boolean;
  dryRun?: boolean;
  llmCompleted?: boolean;
}): OrchestratorResult<unknown> {
  if (!result) return orchestratorFail("RESULT_REQUIRED", "result is required");
  if (result.live === true || result.dryRun === false) {
    return orchestratorFail("LIVE_CLAIM_REJECTED", "live claims are rejected");
  }
  if (result.llmCompleted === true) {
    return orchestratorFail("LLM_CLAIM_REJECTED", "llmCompleted claims are rejected in this wave");
  }
  if (result.ok === true) return orchestratorOk(result, "RESULT_VALID");
  return orchestratorFail("NOT_VERIFIED", "generic failure is not accepted as validated success", result);
}

export function retryOrchestratorTask(taskId: string, errorCode = "TRANSIENT_ERROR"): OrchestratorResult<unknown> {
  const failureType = classifyFailure(errorCode);
  if (!isRetryable(failureType) || errorCode === "STOCK_BUY_BLOCKED" || errorCode === "SALES_LOCKED") {
    recordOrchestratorException({ taskId, code: errorCode, message: "Retry blocked" });
    return orchestratorFail("NOT_RETRYABLE", "commercial and approval failures are not retried", { taskId, errorCode });
  }
  const retried = retryTask(taskId);
  if (!retried.ok) return orchestratorFail(retried.errorCode || "RETRY_FAILED", retried.errorCode || "RETRY_FAILED");
  tracking.push({
    taskId,
    state: "RETRIED",
    at: new Date().toISOString(),
    detail: { errorCode, live: false },
  });
  return orchestratorOk(retried.task, "RETRY_SCHEDULED");
}

export function runLocalEsatHook(payload: unknown): OrchestratorResult<{ findings: string[] }> {
  const text = JSON.stringify(payload || {});
  const findings: string[] = [];
  if (PROMPT_INJECTION.test(text)) findings.push("prompt_injection");
  if (/password|secret|token|api[_-]?key/i.test(text) && /exfiltrat|webhook\.site/i.test(text)) {
    findings.push("exfiltration");
  }
  if (findings.length) {
    return orchestratorFail("ESAT_SECURITY_HOLD", "Esat Bey hook held the payload", { findings });
  }
  return orchestratorOk({ findings }, "ESAT_CHECK_OK");
}

export function orchestrateFinalWaveTask(input: CreateTaskInput): OrchestratorResult<unknown> {
  const hook = runLocalEsatHook(input);
  if (!hook.ok) return hook;
  const ran = orchestrateLocalTask(input);
  const taskId = ran.data && typeof ran.data === "object" && "task" in (ran.data as object)
    ? String(((ran.data as { task?: { taskId?: string } }).task || {}).taskId || "")
    : "";
  if (taskId) {
    assignOrchestratorTask({ taskId, assigneeId: String(input.workerId || "PRODUCT_AI"), assignedBy: "pusat" });
    tracking.push({
      taskId,
      state: ran.ok ? "ORCHESTRATED" : "FAILED",
      at: new Date().toISOString(),
      detail: { code: ran.code, live: false },
    });
  }
  return ran;
}

export function decideFinalWaveApproval(input: {
  approvalId: string;
  decision: "APPROVED" | "REJECTED";
  session?: unknown;
  actorId?: string;
  humanActorId?: string;
  requestedBy?: string;
  skipSecurity?: boolean;
  securitySkipped?: boolean;
  bypassSecurity?: boolean;
}): OrchestratorResult<unknown> {
  const verified = verifySessionApprover(input);
  if (!verified.ok) {
    return orchestratorFail(verified.code || NEEDS_HUMAN_APPROVAL, verified.label || NEEDS_HUMAN_APPROVAL, {
      pending: true,
      approvalId: input.approvalId,
      label: NEEDS_HUMAN_APPROVAL,
    });
  }
  if (input.skipSecurity === true || input.securitySkipped === true || input.bypassSecurity === true) {
    return orchestratorFail("SECURITY_CHECK_SKIPPED", "SECURITY_CHECK_SKIPPED", {
      pending: true,
      approvalId: input.approvalId,
    });
  }
  const esat = requireFromRoot("../../server/lib/security/esatBeyController.js") as {
    requireHumanApproval: (input: { actor?: string; action?: string }) => { ok?: boolean; code?: string };
  };
  const humanGate = esat.requireHumanApproval({
    actor: verified.humanActorId,
    action: "PUSAT_APPROVAL",
  });
  if (!humanGate.ok) {
    return orchestratorFail(humanGate.code || "HUMAN_GATE_REQUIRED", NEEDS_HUMAN_APPROVAL, {
      pending: true,
      approvalId: input.approvalId,
    });
  }
  return decideHumanApproval({
    approvalId: input.approvalId,
    decision: input.decision,
    approvedBy: verified.humanActorId || "",
    actorId: "human",
    humanActorId: verified.humanActorId,
  });
}

export function requestFinalWaveApproval(input: {
  taskId: string;
  requestedAction: string;
  reason: string;
  riskLevel: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  requestedBy: string;
}): OrchestratorResult<unknown> {
  const requested = requestHumanApproval(input);
  if (!requested.ok) return requested;
  return orchestratorOk(requested.data, NEEDS_HUMAN_APPROVAL);
}

export function inspectFinalWaveTask(taskId: string) {
  return getTask(taskId);
}

export { NEEDS_HUMAN_APPROVAL };
