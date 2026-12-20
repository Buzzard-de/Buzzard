/** Shared Pusat / AI orchestrator result envelope. Live commercial effects stay blocked. */
export const ORCHESTRATOR_LIVE = false as const;
export const ORCHESTRATOR_DRY_RUN = true as const;

export interface OrchestratorResult<T = unknown> {
  ok: boolean;
  code?: string;
  live: false;
  dryRun: true;
  data?: T;
  error?: string;
}

export function orchestratorOk<T>(data: T, code = "OK"): OrchestratorResult<T> {
  return {
    ok: true,
    code,
    live: ORCHESTRATOR_LIVE,
    dryRun: ORCHESTRATOR_DRY_RUN,
    data,
  };
}

export function orchestratorFail<T = unknown>(
  code: string,
  error: string,
  data?: T
): OrchestratorResult<T> {
  return {
    ok: false,
    code,
    live: ORCHESTRATOR_LIVE,
    dryRun: ORCHESTRATOR_DRY_RUN,
    data,
    error,
  };
}
