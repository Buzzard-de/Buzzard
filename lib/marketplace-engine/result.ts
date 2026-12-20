import type { MarketplaceEngineResult } from "./types";

export function engineOk<T>(data?: T, code?: string): MarketplaceEngineResult<T> {
  return {
    ok: true,
    code,
    live: false,
    dryRun: true,
    published: false,
    data,
  };
}

export function engineFail<T = unknown>(
  code: string,
  error: string,
  data?: T
): MarketplaceEngineResult<T> {
  return {
    ok: false,
    code,
    live: false,
    dryRun: true,
    published: false,
    data,
    error,
  };
}

export function assertSandboxFlags<T extends { live?: unknown; published?: unknown; dryRun?: unknown }>(
  value: T
): T & { live: false; published: false } {
  return {
    ...value,
    live: false,
    published: false,
  };
}
