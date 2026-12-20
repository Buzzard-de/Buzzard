import { roundMoney } from "@/lib/market-engine/money";
import { convertCurrency } from "./currency";
import { getDefaultShippingCurrency, getReturnReserveConfig, hasReturnReserveConfig } from "./registry";
import type { ReturnReserveConfig } from "./types";

export interface ResolvedReturnReserves {
  returnCostReserve: number;
  refundCostReserve: number;
  totalReserve: number;
  config: ReturnReserveConfig;
  valid: boolean;
  reason?: string;
  breakdown: {
    expectedReturnLoss: number;
    expectedRefundLoss: number;
    supplierCreditFactor: number;
  };
}

function isKnownRate(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

/**
 * Financial risk-management layer for returns/refunds.
 * Uses local reserve tables only. Unknown reserve inputs block quoting.
 */
export function calculateReturnReserves(
  supplierCostInMarketCurrency: number,
  categoryId?: string,
  marketCurrency = "EUR"
): ResolvedReturnReserves {
  const emptyConfig: ReturnReserveConfig = {
    returnRate: 0,
    refundRate: 0,
    averageReturnShippingCost: 0,
    averageRefundLoss: 0,
    supplierReturnAcceptanceRate: 0,
  };

  if (!hasReturnReserveConfig() || !isKnownRate(supplierCostInMarketCurrency)) {
    return {
      returnCostReserve: 0,
      refundCostReserve: 0,
      totalReserve: 0,
      config: emptyConfig,
      valid: false,
      reason: "MISSING_RETURN_RESERVE",
      breakdown: { expectedReturnLoss: 0, expectedRefundLoss: 0, supplierCreditFactor: 0 },
    };
  }

  const config = getReturnReserveConfig(categoryId);
  if (
    !isKnownRate(config.returnRate) ||
    !isKnownRate(config.refundRate) ||
    !isKnownRate(config.averageReturnShippingCost) ||
    !isKnownRate(config.averageRefundLoss) ||
    !isKnownRate(config.supplierReturnAcceptanceRate)
  ) {
    return {
      returnCostReserve: 0,
      refundCostReserve: 0,
      totalReserve: 0,
      config,
      valid: false,
      reason: "MISSING_RETURN_RESERVE",
      breakdown: { expectedReturnLoss: 0, expectedRefundLoss: 0, supplierCreditFactor: 0 },
    };
  }

  const shippingCurrency = getDefaultShippingCurrency();
  const returnShipping = convertCurrency(
    config.averageReturnShippingCost,
    shippingCurrency,
    marketCurrency
  );
  const refundLoss = convertCurrency(config.averageRefundLoss, shippingCurrency, marketCurrency);
  if (returnShipping == null || refundLoss == null) {
    return {
      returnCostReserve: 0,
      refundCostReserve: 0,
      totalReserve: 0,
      config,
      valid: false,
      reason: "MISSING_CURRENCY",
      breakdown: { expectedReturnLoss: 0, expectedRefundLoss: 0, supplierCreditFactor: 0 },
    };
  }

  const supplierCreditFactor = 1 - config.supplierReturnAcceptanceRate;

  const expectedReturnLoss = roundMoney(
    config.returnRate * (returnShipping + supplierCostInMarketCurrency * supplierCreditFactor)
  );

  const expectedRefundLoss = roundMoney(
    config.refundRate * (refundLoss + supplierCostInMarketCurrency * supplierCreditFactor)
  );

  const damagedLoss = roundMoney(
    (config.damagedReturnRate ?? 0) * supplierCostInMarketCurrency * 0.5
  );

  const returnCostReserve = roundMoney(expectedReturnLoss + damagedLoss);
  const refundCostReserve = roundMoney(expectedRefundLoss);

  return {
    returnCostReserve,
    refundCostReserve,
    totalReserve: roundMoney(returnCostReserve + refundCostReserve),
    config,
    valid: true,
    breakdown: {
      expectedReturnLoss,
      expectedRefundLoss,
      supplierCreditFactor,
    },
  };
}
