/** Shared dry-run result shape for this wave. `live` is always false. */

export interface SupplierEngineResult<T = unknown> {
  ok: boolean;
  code?: string;
  live: false;
  dryRun: true;
  data?: T;
  error?: string;
}

export function supplierOk<T>(data?: T, code?: string): SupplierEngineResult<T> {
  return {
    ok: true,
    live: false,
    dryRun: true,
    ...(code ? { code } : {}),
    ...(data !== undefined ? { data } : {}),
  };
}

export function supplierFail<T = unknown>(
  code: string,
  error?: string,
  data?: T
): SupplierEngineResult<T> {
  return {
    ok: false,
    code,
    live: false,
    dryRun: true,
    error: error || code,
    ...(data !== undefined ? { data } : {}),
  };
}

export const STOCK_BUY_BLOCKED = "STOCK_BUY_BLOCKED";
export const LIVE_SUPPLIER_CALL_BLOCKED = "LIVE_SUPPLIER_CALL_BLOCKED";
export const REAL_PURCHASE_BLOCKED = "REAL_PURCHASE_BLOCKED";
export const EXTERNAL_ACCESS_REQUIRED = "EXTERNAL ACCESS REQUIRED";
