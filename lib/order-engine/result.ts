import type { OrderEngineResult } from "./types";

export function engineOk<T>(data: T, code?: string): OrderEngineResult<T> {
  return {
    ok: true,
    code,
    live: false,
    dryRun: true,
    data,
    realMoneyMovement: false,
    commercialCreated: false,
  };
}

export function engineFail<T = unknown>(code: string, error: string, data?: T): OrderEngineResult<T> {
  return {
    ok: false,
    code,
    live: false,
    dryRun: true,
    data,
    error,
    realMoneyMovement: false,
    commercialCreated: false,
  };
}

export function dryRunSafetyFields() {
  return {
    live: false as const,
    dryRun: true as const,
    commercialCreated: false as const,
    realMoneyMovement: false as const,
  };
}
