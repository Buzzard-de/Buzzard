/** Shared Product Engine result envelope. Live commercial effects stay blocked. */
export const PRODUCT_ENGINE_LIVE = false as const;
export const PRODUCT_ENGINE_DRY_RUN = true as const;

export interface ProductEngineResult<T = unknown> {
  ok: boolean;
  code?: string;
  live: false;
  dryRun: true;
  data?: T;
  error?: string;
}

export function productOk<T>(data: T, code = "OK"): ProductEngineResult<T> {
  return {
    ok: true,
    code,
    live: PRODUCT_ENGINE_LIVE,
    dryRun: PRODUCT_ENGINE_DRY_RUN,
    data,
  };
}

export function productFail<T = unknown>(
  code: string,
  error: string,
  data?: T
): ProductEngineResult<T> {
  return {
    ok: false,
    code,
    live: PRODUCT_ENGINE_LIVE,
    dryRun: PRODUCT_ENGINE_DRY_RUN,
    data,
    error,
  };
}

export function getProductEngineSafetyStatus(): ProductEngineResult<{
  salesEnabled: false;
  stockBuy: "BLOCKED";
  realMoneyMovement: false;
  liveCatalogWrite: false;
}> {
  return productOk({
    salesEnabled: false,
    stockBuy: "BLOCKED",
    realMoneyMovement: false,
    liveCatalogWrite: false,
  });
}
