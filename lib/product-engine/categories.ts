import {
  collectDescendantIds,
  getCategoryAncestors,
  getCategoryById,
  getParentCategory,
  isCategoryOrDescendant,
} from "@/lib/categories/service";
import type { ProductEngineProduct } from "./types";

export interface ProductCategoryAssignment {
  categoryId: string;
  subcategoryId?: string;
  known: boolean;
  lineageOk: boolean;
}

export interface ProductCategoryValidation {
  valid: boolean;
  errors: Array<{ field: string; code: string; message: string }>;
  warnings: Array<{ field: string; code: string; message: string }>;
}

export function isKnownProductCategory(categoryId?: string | null): boolean {
  const id = String(categoryId ?? "").trim();
  if (!id) return false;
  return Boolean(getCategoryById(id));
}

export function getProductCategory(categoryId: string) {
  return getCategoryById(categoryId);
}

export function getProductCategoryPath(categoryId: string): string[] {
  const node = getCategoryById(categoryId);
  if (!node) return [];
  return [...getCategoryAncestors(categoryId).map((c) => c.id), node.id];
}

/**
 * Catalog records store `[leafOrMid, parent]` in `category_ids`, so the engine
 * `subcategoryId` may be an ancestor rather than a child. Accept either lineage.
 */
export function categoriesShareLineage(categoryId: string, relatedId: string): boolean {
  if (!categoryId || !relatedId) return false;
  if (categoryId === relatedId) return true;
  return (
    isCategoryOrDescendant(relatedId, categoryId) ||
    isCategoryOrDescendant(categoryId, relatedId)
  );
}

export function validateProductCategoryAssignment(
  categoryId?: string | null,
  subcategoryId?: string | null
): ProductCategoryValidation {
  const errors: ProductCategoryValidation["errors"] = [];
  const warnings: ProductCategoryValidation["warnings"] = [];
  const category = String(categoryId ?? "").trim();
  const subcategory = String(subcategoryId ?? "").trim();

  if (!category) {
    errors.push({ field: "categoryId", code: "CATEGORY_MISSING", message: "Category is required" });
    return { valid: false, errors, warnings };
  }

  if (!isKnownProductCategory(category)) {
    warnings.push({
      field: "categoryId",
      code: "CATEGORY_UNKNOWN",
      message: `Category ${category} is not in the local catalog`,
    });
  }

  if (subcategory) {
    if (!isKnownProductCategory(subcategory)) {
      warnings.push({
        field: "subcategoryId",
        code: "SUBCATEGORY_UNKNOWN",
        message: `Subcategory ${subcategory} is not in the local catalog`,
      });
    } else if (isKnownProductCategory(category) && !categoriesShareLineage(category, subcategory)) {
      errors.push({
        field: "subcategoryId",
        code: "CATEGORY_LINEAGE_MISMATCH",
        message: "Subcategory must share a catalog lineage with categoryId",
      });
    }
  }

  return { valid: errors.length === 0, errors, warnings };
}

export function assignProductCategory(
  product: ProductEngineProduct,
  categoryId: string,
  subcategoryId?: string
): { product: ProductEngineProduct; validation: ProductCategoryValidation } {
  const validation = validateProductCategoryAssignment(categoryId, subcategoryId);
  if (!validation.valid) {
    return { product, validation };
  }

  return {
    product: {
      ...product,
      categoryId: categoryId.trim(),
      subcategoryId: subcategoryId?.trim() || undefined,
      productType: categoryId.trim().startsWith("cat-05") ? "automotive" : product.productType || "general",
      updatedAt: new Date().toISOString(),
    },
    validation,
  };
}

export function listDescendantCategoryIds(categoryId: string): string[] {
  return collectDescendantIds(categoryId);
}

export function getParentProductCategoryId(categoryId: string): string | undefined {
  return getParentCategory(categoryId)?.id;
}

export function describeProductCategory(product: ProductEngineProduct): ProductCategoryAssignment {
  const categoryId = product.categoryId || "";
  const subcategoryId = product.subcategoryId;
  return {
    categoryId,
    subcategoryId,
    known: isKnownProductCategory(categoryId),
    lineageOk: !subcategoryId || categoriesShareLineage(categoryId, subcategoryId),
  };
}
