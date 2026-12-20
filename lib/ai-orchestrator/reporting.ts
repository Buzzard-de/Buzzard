/**
 * Local orchestrator reporting. Figures are dry-run counts, never live commerce.
 */
import { listAllTasks, getApprovalsForTask } from "./taskRegistry";
import { getObservabilityMetrics } from "./observability";
import { listOpenConflicts } from "./conflict";
import { getCommunicationCount } from "./communication";
import { memoryHealth } from "./memory";
import { listOrchestratorExceptions } from "./exceptions";
import { orchestratorOk, type OrchestratorResult } from "./result";

export function buildOrchestratorReport(): OrchestratorResult<{
  generatedAt: string;
  live: false;
  dryRun: true;
  tasks: { total: number; byStatus: Record<string, number> };
  approvals: { pending: number };
  exceptions: { open: number };
  communication: { messages: number };
  memory: unknown;
  metrics: ReturnType<typeof getObservabilityMetrics>;
  openConflicts: number;
  salesEnabled: false;
  stockBuy: "BLOCKED";
}> {
  const tasks = listAllTasks();
  const byStatus: Record<string, number> = {};
  let pending = 0;
  for (const task of tasks) {
    byStatus[task.status] = (byStatus[task.status] || 0) + 1;
    pending += getApprovalsForTask(task.taskId).filter((row) => row.status === "PENDING").length;
  }
  const openExceptions = listOrchestratorExceptions({ status: "OPEN" }).data || [];
  const memory = memoryHealth().data;
  return orchestratorOk({
    generatedAt: new Date().toISOString(),
    live: false,
    dryRun: true,
    tasks: { total: tasks.length, byStatus },
    approvals: { pending },
    exceptions: { open: openExceptions.length },
    communication: { messages: getCommunicationCount() },
    memory,
    metrics: getObservabilityMetrics(),
    openConflicts: listOpenConflicts().length,
    salesEnabled: false,
    stockBuy: "BLOCKED",
  });
}
