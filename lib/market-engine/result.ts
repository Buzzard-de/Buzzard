import type { MarketEngineResult } from "./types";

export function marketOk<T>(data: T, code?: string): MarketEngineResult<T> {
  return {
    ok: true,
    code,
    live: false,
    dryRun: true,
    data,
  };
}

export function marketFail<T = unknown>(code: string, error: string, data?: T): MarketEngineResult<T> {
  return {
    ok: false,
    code,
    live: false,
    dryRun: true,
    data,
    error,
  };
}
