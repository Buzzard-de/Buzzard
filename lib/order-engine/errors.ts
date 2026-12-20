import type { OrderErrorCode } from "./types";

export const ORDER_ERROR_CODES = [
  "OUT_OF_STOCK",
  "RESERVATION_FAILED",
  "PAYMENT_FAILED",
  "SUPPLIER_UNAVAILABLE",
  "PRICING_FAILED",
  "ORDER_CREATION_FAILED",
  "FULFILLMENT_PREPARATION_FAILED",
  "VALIDATION_FAILED",
  "UNAUTHORIZED",
  "IDEMPOTENCY_CONFLICT",
  "TRADE_ROUTE_COUNTRY_MISMATCH",
  "ORIGIN_UNKNOWN",
  "TRADE_ROUTE_UNKNOWN",
  "CUSTOMS_HOLD",
  "SHIPPING_HOLD",
  "INVALID_COUNTRY",
  "SALES_DISABLED",
  "COMMERCIAL_BLOCKED",
  "ORDER_NOT_FOUND",
  "INVALID_TRANSITION",
  "RETURN_NOT_ALLOWED",
  "REFUND_NOT_ALLOWED",
  "REFUND_AMOUNT_INVALID",
  "CHECKOUT_BLOCKED",
  "PERSISTENCE_FAILED",
  "PROTECTED_PATH_REFUSED",
  "ISOLATED_PATH_REQUIRED",
  "ENGINE_LINK_FAILED",
  "ENGINE_UNAVAILABLE",
] as const;

export type StructuredOrderErrorCode = (typeof ORDER_ERROR_CODES)[number] | OrderErrorCode | string;

export interface StructuredOrderError {
  ok: false;
  code: string;
  error: string;
  errorCode: string;
  errorMessage: string;
  live: false;
  dryRun: true;
  salesEnabled: false;
  stockBuy: "BLOCKED";
  realMoneyMovement: false;
  commercialCreated: false;
  labelPurchased: false;
  httpStatus: number;
}

const HTTP_STATUS: Record<string, number> = {
  VALIDATION_FAILED: 400,
  INVALID_COUNTRY: 400,
  INVALID_TRANSITION: 409,
  IDEMPOTENCY_CONFLICT: 409,
  ORDER_NOT_FOUND: 404,
  UNAUTHORIZED: 403,
  SALES_DISABLED: 403,
  COMMERCIAL_BLOCKED: 403,
  CHECKOUT_BLOCKED: 403,
  RETURN_NOT_ALLOWED: 409,
  REFUND_NOT_ALLOWED: 409,
  REFUND_AMOUNT_INVALID: 400,
  OUT_OF_STOCK: 409,
  RESERVATION_FAILED: 409,
  PAYMENT_FAILED: 402,
  SUPPLIER_UNAVAILABLE: 409,
  PRICING_FAILED: 422,
  PROTECTED_PATH_REFUSED: 403,
  ISOLATED_PATH_REQUIRED: 400,
  PERSISTENCE_FAILED: 500,
  ENGINE_LINK_FAILED: 502,
  ENGINE_UNAVAILABLE: 503,
};

export function httpStatusForOrderError(code?: string): number {
  if (!code) return 400;
  return HTTP_STATUS[code] ?? 400;
}

export function structuredOrderError(
  code: StructuredOrderErrorCode,
  message?: string,
  extra?: Record<string, unknown>
): StructuredOrderError {
  const errorCode = String(code || "ORDER_CREATION_FAILED");
  const errorMessage = message || errorCode;
  return {
    ...extra,
    ok: false,
    code: errorCode,
    error: errorMessage,
    errorCode,
    errorMessage,
    live: false,
    dryRun: true,
    salesEnabled: false,
    stockBuy: "BLOCKED",
    realMoneyMovement: false,
    commercialCreated: false,
    labelPurchased: false,
    httpStatus: httpStatusForOrderError(errorCode),
  };
}

export function isStructuredOrderErrorCode(code: string): boolean {
  return (ORDER_ERROR_CODES as readonly string[]).includes(code);
}
