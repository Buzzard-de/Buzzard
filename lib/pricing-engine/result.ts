/** Shared Pricing Engine result envelope. Live commercial effects stay blocked. */
export const PRICING_ENGINE_LIVE = false as const;
export const PRICING_ENGINE_DRY_RUN = true as const;

export interface PricingEngineResult<T = unknown> {
  ok: boolean;
  code?: string;
  live: false;
  dryRun: true;
  data?: T;
  error?: string;
}

export function pricingOk<T>(data: T, code = "OK"): PricingEngineResult<T> {
  return {
    ok: true,
    code,
    live: PRICING_ENGINE_LIVE,
    dryRun: PRICING_ENGINE_DRY_RUN,
    data,
  };
}

export function pricingFail<T = unknown>(
  code: string,
  error: string,
  data?: T
): PricingEngineResult<T> {
  return {
    ok: false,
    code,
    live: PRICING_ENGINE_LIVE,
    dryRun: PRICING_ENGINE_DRY_RUN,
    data,
    error,
  };
}

export function getPricingEngineSafetyStatus(): PricingEngineResult<{
  salesEnabled: false;
  stockBuy: "BLOCKED";
  livePriceWrite: false;
  liveTaxService: false;
  vatChargeable: false;
  realMoneyMovement: false;
}> {
  return pricingOk({
    salesEnabled: false,
    stockBuy: "BLOCKED",
    livePriceWrite: false,
    liveTaxService: false,
    vatChargeable: false,
    realMoneyMovement: false,
  });
}
