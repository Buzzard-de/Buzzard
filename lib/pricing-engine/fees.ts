import { roundMoney } from "@/lib/market-engine/money";
import { convertCurrency } from "./currency";
import {
  getMarketplaceFeeScheduleOrNull,
  getPaymentFeeScheduleOrNull,
} from "./registry";
import type { FeeSchedule, PaymentMethod, PricingChannel } from "./types";

export interface ResolvedFees {
  marketplaceFee: number;
  marketplaceFixedFee: number;
  paymentFee: number;
  totalFees: number;
  valid: boolean;
  reason?: string;
}

function isKnownAmount(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function convertScheduleAmount(
  amount: number,
  scheduleCurrency: string,
  targetCurrency: string
): number | null {
  return convertCurrency(amount, scheduleCurrency || "EUR", targetCurrency);
}

function applyFeeSchedule(
  baseAmount: number,
  schedule: FeeSchedule,
  targetCurrency: string
): number | null {
  if (schedule.status === "DISABLED") return 0;
  if (!isKnownAmount(schedule.feePercent) || !isKnownAmount(schedule.fixedFee ?? 0)) {
    return null;
  }

  const percentFee = roundMoney(baseAmount * (schedule.feePercent ?? 0));
  const fixedFee = convertScheduleAmount(schedule.fixedFee ?? 0, schedule.currency, targetCurrency);
  if (fixedFee == null) return null;

  let total = roundMoney(percentFee + fixedFee);

  if (schedule.minimumFee != null) {
    if (!isKnownAmount(schedule.minimumFee)) return null;
    const minimumFee = convertScheduleAmount(schedule.minimumFee, schedule.currency, targetCurrency);
    if (minimumFee == null) return null;
    total = Math.max(total, minimumFee);
  }
  if (schedule.maximumFee != null) {
    if (!isKnownAmount(schedule.maximumFee)) return null;
    const maximumFee = convertScheduleAmount(schedule.maximumFee, schedule.currency, targetCurrency);
    if (maximumFee == null) return null;
    total = Math.min(total, maximumFee);
  }
  return roundMoney(total);
}

/**
 * Resolve marketplace and payment fees from local schedules.
 * Unknown channel or unconvertible fee currency blocks calculation.
 * Fees are computed on supplier cost + shipping to avoid a circular dependency.
 */
export function resolveFees(options: {
  channel: PricingChannel | string;
  marketId: string;
  categoryId?: string;
  paymentMethod?: PaymentMethod | string;
  feeBaseAmount: number;
  currency: string;
}): ResolvedFees {
  void options.marketId;
  void options.categoryId;

  if (!isKnownAmount(options.feeBaseAmount)) {
    return {
      marketplaceFee: 0,
      marketplaceFixedFee: 0,
      paymentFee: 0,
      totalFees: 0,
      valid: false,
      reason: "MISSING_COST",
    };
  }

  const marketplaceSchedule = getMarketplaceFeeScheduleOrNull(String(options.channel));
  const paymentMethod = options.paymentMethod ?? "default";
  const paymentSchedule = getPaymentFeeScheduleOrNull(String(paymentMethod));

  if (!marketplaceSchedule || !paymentSchedule) {
    return {
      marketplaceFee: 0,
      marketplaceFixedFee: 0,
      paymentFee: 0,
      totalFees: 0,
      valid: false,
      reason: "MISSING_FEES",
    };
  }

  const marketplaceFee = applyFeeSchedule(options.feeBaseAmount, marketplaceSchedule, options.currency);
  const paymentFee = applyFeeSchedule(options.feeBaseAmount, paymentSchedule, options.currency);
  const marketplaceFixedFee = convertScheduleAmount(
    marketplaceSchedule.fixedFee ?? 0,
    marketplaceSchedule.currency,
    options.currency
  );

  if (marketplaceFee == null || paymentFee == null || marketplaceFixedFee == null) {
    return {
      marketplaceFee: 0,
      marketplaceFixedFee: 0,
      paymentFee: 0,
      totalFees: 0,
      valid: false,
      reason: "MISSING_CURRENCY",
    };
  }

  return {
    marketplaceFee,
    marketplaceFixedFee,
    paymentFee,
    totalFees: roundMoney(marketplaceFee + paymentFee),
    valid: true,
  };
}
