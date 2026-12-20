import { getMarket } from "@/lib/market-engine/registry";
import { getProduct } from "@/lib/product-engine";
import type { AddressSnapshot, CreateOrderInput, OrderChannel, OrderErrorCode } from "./types";

export interface ValidationResult {
  valid: boolean;
  errors: Array<{ code: OrderErrorCode | string; message: string }>;
}

const KNOWN_CHANNELS: OrderChannel[] = [
  "direct",
  "amazon",
  "ebay",
  "kaufland",
  "allegro",
  "bol",
  "cdiscount",
  "otto",
];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const COUNTRY_PATTERN = /^[A-Za-z]{2}$/;
const MAX_LINE_QUANTITY = 99;
const MAX_ORDER_LINES = 50;

function validateAddress(
  address: AddressSnapshot | undefined,
  prefix: "SHIPPING" | "BILLING",
  errors: ValidationResult["errors"],
  required: boolean
): void {
  if (!address) {
    if (required) {
      errors.push({ code: "VALIDATION_FAILED", message: `${prefix}_ADDRESS_MISSING` });
    }
    return;
  }
  if (!address.recipientName?.trim()) {
    errors.push({ code: "VALIDATION_FAILED", message: `${prefix}_RECIPIENT_MISSING` });
  }
  if (!address.street?.trim()) {
    errors.push({ code: "VALIDATION_FAILED", message: `${prefix}_STREET_MISSING` });
  }
  if (!address.postalCode?.trim()) {
    errors.push({ code: "VALIDATION_FAILED", message: `${prefix}_POSTAL_CODE_MISSING` });
  }
  if (!address.city?.trim()) {
    errors.push({ code: "VALIDATION_FAILED", message: `${prefix}_CITY_MISSING` });
  }
  if (!address.country?.trim()) {
    errors.push({
      code: prefix === "SHIPPING" ? "INVALID_COUNTRY" : "VALIDATION_FAILED",
      message: `${prefix}_COUNTRY_MISSING`,
    });
  } else if (!COUNTRY_PATTERN.test(address.country.trim())) {
    errors.push({ code: "INVALID_COUNTRY", message: `${prefix}_COUNTRY_INVALID` });
  }
}

export function validateCreateOrderInput(input: CreateOrderInput): ValidationResult {
  const errors: ValidationResult["errors"] = [];

  if (!input || typeof input !== "object") {
    return { valid: false, errors: [{ code: "VALIDATION_FAILED", message: "INPUT_MISSING" }] };
  }

  if (!input.customerId?.trim()) {
    errors.push({ code: "VALIDATION_FAILED", message: "CUSTOMER_ID_MISSING" });
  }
  if (!input.customerEmail?.trim() || !EMAIL_PATTERN.test(input.customerEmail.trim())) {
    errors.push({ code: "VALIDATION_FAILED", message: "CUSTOMER_EMAIL_INVALID" });
  }
  if (!input.marketId?.trim()) {
    errors.push({ code: "VALIDATION_FAILED", message: "MARKET_ID_MISSING" });
  } else if (!getMarket(input.marketId)) {
    errors.push({ code: "VALIDATION_FAILED", message: "UNKNOWN_MARKET" });
  } else if (input.currency?.trim()) {
    const market = getMarket(input.marketId)!;
    if (input.currency.trim().toUpperCase() !== market.currency.toUpperCase()) {
      errors.push({ code: "VALIDATION_FAILED", message: "CURRENCY_MARKET_MISMATCH" });
    }
  }
  if (!input.channel?.trim()) {
    errors.push({ code: "VALIDATION_FAILED", message: "CHANNEL_MISSING" });
  } else if (!KNOWN_CHANNELS.includes(input.channel)) {
    errors.push({ code: "VALIDATION_FAILED", message: "CHANNEL_UNKNOWN" });
  }
  if (!input.idempotencyKey?.trim()) {
    errors.push({ code: "VALIDATION_FAILED", message: "IDEMPOTENCY_KEY_MISSING" });
  }
  if (!Array.isArray(input.items) || input.items.length === 0) {
    errors.push({ code: "VALIDATION_FAILED", message: "ITEMS_MISSING" });
  } else if (input.items.length > MAX_ORDER_LINES) {
    errors.push({ code: "VALIDATION_FAILED", message: "TOO_MANY_ITEMS" });
  }

  const seenProductIds = new Set<string>();
  for (const item of input.items ?? []) {
    if (!item.productId?.trim()) {
      errors.push({ code: "VALIDATION_FAILED", message: "PRODUCT_ID_MISSING" });
    } else if (!getProduct(item.productId)) {
      errors.push({ code: "VALIDATION_FAILED", message: `UNKNOWN_PRODUCT:${item.productId}` });
    } else if (seenProductIds.has(item.productId)) {
      errors.push({ code: "VALIDATION_FAILED", message: `DUPLICATE_PRODUCT:${item.productId}` });
    } else {
      seenProductIds.add(item.productId);
    }
    if (!Number.isFinite(item.quantity) || item.quantity <= 0 || !Number.isInteger(item.quantity)) {
      errors.push({ code: "VALIDATION_FAILED", message: "INVALID_QUANTITY" });
    } else if (item.quantity > MAX_LINE_QUANTITY) {
      errors.push({ code: "VALIDATION_FAILED", message: "QUANTITY_EXCEEDS_LIMIT" });
    }
  }

  validateAddress(input.shippingAddress, "SHIPPING", errors, true);
  if (input.billingAddress) {
    validateAddress(input.billingAddress, "BILLING", errors, false);
  }

  if (input.orderType && !["DRY_RUN", "TEST_ORDER", "READINESS_TEST", "COMMERCIAL"].includes(input.orderType)) {
    errors.push({ code: "VALIDATION_FAILED", message: "ORDER_TYPE_INVALID" });
  }

  return { valid: errors.length === 0, errors };
}
