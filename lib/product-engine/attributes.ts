import type { ProductEngineProduct, ProductTechnicalData } from "./types";
import { mergeTechnicalData, normalizeTechnicalData, validateTechnicalConsistency } from "./technicalData";

const ATTRIBUTE_KEY_PATTERN = /^[A-Za-z][A-Za-z0-9_]{0,63}$/;

/** Local category attribute expectations. Missing values are warnings, invalid values are errors. */
export const CATEGORY_ATTRIBUTE_SCHEMA: Record<string, string[]> = {
  "cat-05-01": ["viscosity", "capacity", "acea", "api"],
  "cat-05-02": ["width", "aspectRatio", "rimDiameter", "loadIndex", "speedRating", "season"],
  "cat-05-03": ["diameter", "thickness", "axlePosition"],
  "cat-05-07": ["capacityAh", "voltage", "terminalType"],
};

export interface ProductAttributeValidation {
  valid: boolean;
  errors: Array<{ field: string; code: string; message: string }>;
  warnings: Array<{ field: string; code: string; message: string }>;
}

export function isValidAttributeKey(key: string): boolean {
  return ATTRIBUTE_KEY_PATTERN.test(String(key || "").trim());
}

export function isValidAttributeValue(value: unknown): value is string | number | boolean | null {
  if (value === null) return true;
  if (typeof value === "string" || typeof value === "boolean") return true;
  if (typeof value === "number") return Number.isFinite(value);
  return false;
}

export function getProductAttributes(product: ProductEngineProduct): ProductTechnicalData {
  return { ...(product.technicalData || {}) };
}

export function getProductAttribute(
  product: ProductEngineProduct,
  key: string
): string | number | boolean | null | undefined {
  if (!product?.technicalData) return undefined;
  return product.technicalData[key];
}

export function setProductAttribute(
  product: ProductEngineProduct,
  key: string,
  value: string | number | boolean | null
): { product: ProductEngineProduct; ok: boolean; error?: string } {
  const normalizedKey = String(key || "").trim();
  if (!isValidAttributeKey(normalizedKey)) {
    return { product, ok: false, error: "ATTRIBUTE_KEY_INVALID" };
  }
  if (!isValidAttributeValue(value)) {
    return { product, ok: false, error: "ATTRIBUTE_VALUE_INVALID" };
  }

  return {
    ok: true,
    product: {
      ...product,
      technicalData: {
        ...(product.technicalData || {}),
        [normalizedKey]: value,
      },
      updatedAt: new Date().toISOString(),
    },
  };
}

export function setProductAttributes(
  product: ProductEngineProduct,
  attributes: Record<string, unknown>
): { product: ProductEngineProduct; ok: boolean; errors: string[] } {
  const errors: string[] = [];
  let next = product;
  for (const [key, value] of Object.entries(attributes || {})) {
    if (!isValidAttributeValue(value)) {
      errors.push(`ATTRIBUTE_VALUE_INVALID:${key}`);
      continue;
    }
    const result = setProductAttribute(next, key, value);
    if (!result.ok) {
      errors.push(`${result.error}:${key}`);
      continue;
    }
    next = result.product;
  }
  return { product: next, ok: errors.length === 0, errors };
}

export function removeProductAttribute(
  product: ProductEngineProduct,
  key: string
): ProductEngineProduct {
  const next = { ...(product.technicalData || {}) };
  delete next[key];
  return {
    ...product,
    technicalData: next,
    updatedAt: new Date().toISOString(),
  };
}

export function mergeProductAttributes(
  product: ProductEngineProduct,
  patch: Record<string, unknown>
): ProductEngineProduct {
  const normalized = normalizeTechnicalData(patch);
  return {
    ...product,
    technicalData: mergeTechnicalData(product.technicalData || {}, normalized),
    updatedAt: new Date().toISOString(),
  };
}

export function validateProductAttributes(product: ProductEngineProduct): ProductAttributeValidation {
  const errors: ProductAttributeValidation["errors"] = [];
  const warnings: ProductAttributeValidation["warnings"] = [];
  const data = product?.technicalData || {};

  for (const [key, value] of Object.entries(data)) {
    if (!isValidAttributeKey(key)) {
      errors.push({
        field: `technicalData.${key}`,
        code: "ATTRIBUTE_KEY_INVALID",
        message: `Attribute key ${key} is invalid`,
      });
    }
    if (!isValidAttributeValue(value)) {
      errors.push({
        field: `technicalData.${key}`,
        code: "ATTRIBUTE_VALUE_INVALID",
        message: `Attribute ${key} must be a string, number, boolean, or null`,
      });
    }
    if (typeof value === "number" && value < 0 && /diameter|width|weight|capacity|voltage/i.test(key)) {
      errors.push({
        field: `technicalData.${key}`,
        code: "ATTRIBUTE_NEGATIVE",
        message: `Attribute ${key} cannot be negative`,
      });
    }
  }

  for (const warning of validateTechnicalConsistency(data)) {
    warnings.push({ field: "technicalData", code: warning, message: warning });
  }

  const required = CATEGORY_ATTRIBUTE_SCHEMA[product.categoryId] || [];
  for (const attr of required) {
    const value = data[attr];
    if (value === undefined || value === null || value === "") {
      warnings.push({
        field: `technicalData.${attr}`,
        code: "ATTRIBUTE_MISSING",
        message: `Recommended attribute ${attr} is missing for ${product.categoryId}`,
      });
    }
  }

  return { valid: errors.length === 0, errors, warnings };
}
