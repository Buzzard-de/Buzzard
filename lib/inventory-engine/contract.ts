/**
 * Shared inventory-engine result envelope for this wave.
 * Commercial side effects stay blocked: live is always false.
 */

export const INVENTORY_LIVE = false as const;
export const INVENTORY_DRY_RUN = true as const;
export const STOCK_BUY_STATUS = "BLOCKED" as const;

export interface InventoryEngineResult<T = unknown> {
  ok: boolean;
  code?: string;
  live: false;
  dryRun: true;
  data?: T;
  error?: string;
  stockBuy: "BLOCKED";
  purchased: false;
}

export interface InventorySafetyState {
  live: false;
  dryRun: true;
  stockBuy: "BLOCKED";
  salesEnabled: false;
  purchased: false;
  supplierPurchase: false;
  realMoneyMovement: false;
}

export function inventoryOk<T>(data: T, code = "OK"): InventoryEngineResult<T> {
  return {
    ok: true,
    code,
    live: INVENTORY_LIVE,
    dryRun: INVENTORY_DRY_RUN,
    data,
    stockBuy: STOCK_BUY_STATUS,
    purchased: false,
  };
}

export function inventoryFail<T = unknown>(
  code: string,
  error: string,
  data?: T
): InventoryEngineResult<T> {
  return {
    ok: false,
    code,
    live: INVENTORY_LIVE,
    dryRun: INVENTORY_DRY_RUN,
    data,
    error,
    stockBuy: STOCK_BUY_STATUS,
    purchased: false,
  };
}

export function getInventorySafetyState(): InventoryEngineResult<InventorySafetyState> {
  return inventoryOk({
    live: false,
    dryRun: true,
    stockBuy: "BLOCKED",
    salesEnabled: false,
    purchased: false,
    supplierPurchase: false,
    realMoneyMovement: false,
  });
}

/** STOCK_BUY is blocked in this wave. Never purchases supplier stock. */
export function requestStockBuy(_input?: {
  sku?: string;
  productId?: string;
  supplierId?: string;
  quantity?: number;
}): InventoryEngineResult<{ purchased: false; stockBuy: "BLOCKED" }> {
  return inventoryFail("STOCK_BUY_BLOCKED", "STOCK_BUY stays BLOCKED. No real supplier stock purchase.", {
    purchased: false,
    stockBuy: "BLOCKED",
  });
}
