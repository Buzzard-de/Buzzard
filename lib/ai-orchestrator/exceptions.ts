/**
 * Local exception management for the TypeScript orchestrator.
 * Sensitive commercial failures are recorded and never retried blindly.
 */
import { orchestratorFail, orchestratorOk, type OrchestratorResult } from "./result";

export interface OrchestratorException {
  exceptionId: string;
  taskId: string;
  code: string;
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  message: string;
  retryable: boolean;
  status: "OPEN" | "RESOLVED";
  createdAt: string;
  resolvedAt?: string;
}

const exceptions: OrchestratorException[] = [];
let exceptionCounter = 0;

const NON_RETRYABLE = new Set([
  "PERMISSION_DENIED",
  "SALES_LOCKED",
  "APPROVAL_INVALID",
  "HUMAN_IDENTITY_REQUIRED",
  "AI_SELF_APPROVAL_DENIED",
  "STOCK_BUY_BLOCKED",
  "PAYMENT_BLOCKED",
]);

export function recordOrchestratorException(input: {
  taskId: string;
  code: string;
  message?: string;
  severity?: OrchestratorException["severity"];
}): OrchestratorResult<OrchestratorException> {
  const taskId = String(input.taskId || "").trim();
  const code = String(input.code || "").trim();
  if (!taskId || !code) return orchestratorFail("EXCEPTION_INPUT_REQUIRED", "taskId and code are required");
  exceptionCounter += 1;
  const retryable = !NON_RETRYABLE.has(code);
  const row: OrchestratorException = {
    exceptionId: `BZ-AI-EXC-${String(exceptionCounter).padStart(6, "0")}`,
    taskId,
    code,
    severity: input.severity || (retryable ? "MEDIUM" : "HIGH"),
    message: String(input.message || code).slice(0, 400),
    retryable,
    status: "OPEN",
    createdAt: new Date().toISOString(),
  };
  exceptions.push(row);
  return orchestratorOk(row, "EXCEPTION_RECORDED");
}

export function listOrchestratorExceptions(filter: { taskId?: string; status?: OrchestratorException["status"] } = {}): OrchestratorResult<OrchestratorException[]> {
  return orchestratorOk(
    exceptions.filter((row) => (!filter.taskId || row.taskId === filter.taskId) && (!filter.status || row.status === filter.status))
  );
}

export function resolveOrchestratorException(exceptionId: string): OrchestratorResult<OrchestratorException> {
  const row = exceptions.find((item) => item.exceptionId === exceptionId);
  if (!row) return orchestratorFail("EXCEPTION_NOT_FOUND", "exception not found");
  row.status = "RESOLVED";
  row.resolvedAt = new Date().toISOString();
  return orchestratorOk(row, "EXCEPTION_RESOLVED");
}

export function clearOrchestratorExceptions(): void {
  exceptions.length = 0;
  exceptionCounter = 0;
}
