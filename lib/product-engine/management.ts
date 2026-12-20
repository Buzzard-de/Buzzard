import type { ProductEngineProduct, ProductEngineStatus } from "./types";
import { productFail, productOk, type ProductEngineResult } from "./result";
import {
  archiveProduct,
  assignCategoryToProduct,
  createProduct,
  getProduct,
  getProductByEan,
  getProductBySku,
  listProducts,
  removeProduct,
  searchProducts,
  setProductStatus,
  updateProduct,
  updateProductAttributes,
} from "./service";
import { findEanOwner, findSkuOwner, getRegistryProduct } from "./registry";
import { validateProduct } from "./validation";
import { evaluateProductTransition } from "./lifecycle";
import { validateProductCategoryAssignment } from "./categories";
import { getProductAttributes, validateProductAttributes } from "./attributes";

function asError(error: unknown): string {
  return error instanceof Error ? error.message : "PRODUCT_ENGINE_ERROR";
}

export function getProductSafe(productId: string): ProductEngineResult<ProductEngineProduct> {
  try {
    if (!productId?.trim()) return productFail("PRODUCT_ID_INVALID", "Product ID is required");
    const product = getProduct(productId);
    if (!product) return productFail("PRODUCT_NOT_FOUND", `Product ${productId} was not found`);
    return productOk(product);
  } catch (error) {
    return productFail("PRODUCT_LOOKUP_FAILED", asError(error));
  }
}

export function getProductBySkuSafe(sku: string): ProductEngineResult<ProductEngineProduct> {
  try {
    if (!sku?.trim()) return productFail("SKU_MISSING", "SKU is required");
    const product = getProductBySku(sku);
    if (!product) return productFail("PRODUCT_NOT_FOUND", `SKU ${sku} was not found`);
    return productOk(product);
  } catch (error) {
    return productFail("PRODUCT_LOOKUP_FAILED", asError(error));
  }
}

export function getProductByEanSafe(ean: string): ProductEngineResult<ProductEngineProduct> {
  try {
    if (!ean?.trim()) return productFail("EAN_MISSING", "EAN is required");
    const product = getProductByEan(ean);
    if (!product) return productFail("PRODUCT_NOT_FOUND", `EAN ${ean} was not found`);
    return productOk(product);
  } catch (error) {
    return productFail("PRODUCT_LOOKUP_FAILED", asError(error));
  }
}

export function listProductsSafe(): ProductEngineResult<ProductEngineProduct[]> {
  try {
    return productOk(listProducts());
  } catch (error) {
    return productFail("PRODUCT_LIST_FAILED", asError(error));
  }
}

export function searchProductsSafe(query: string): ProductEngineResult<ProductEngineProduct[]> {
  try {
    return productOk(searchProducts(query));
  } catch (error) {
    return productFail("PRODUCT_SEARCH_FAILED", asError(error));
  }
}

export function validateProductSafe(product: ProductEngineProduct): ProductEngineResult<ReturnType<typeof validateProduct>> {
  try {
    const validation = validateProduct(product);
    if (!validation.valid) {
      return productFail("VALIDATION_FAILED", validation.errors.map((e) => e.code).join(","), validation);
    }
    return productOk(validation);
  } catch (error) {
    return productFail("VALIDATION_ERROR", asError(error));
  }
}

export function createProductSafe(product: ProductEngineProduct): ProductEngineResult<ProductEngineProduct> {
  try {
    if (!product || typeof product !== "object") {
      return productFail("PRODUCT_INVALID", "Product payload is required");
    }
    if (product.productId && getRegistryProduct(product.productId)) {
      return productFail("PRODUCT_EXISTS", `Product ${product.productId} already exists`);
    }
    const skuOwner = product.sku ? findSkuOwner(product.sku) : undefined;
    if (skuOwner) {
      return productFail("DUPLICATE_SKU", `SKU ${product.sku} is already assigned to ${skuOwner}`);
    }
    const ean = product.ean || product.gtin;
    const eanOwner = ean ? findEanOwner(ean) : undefined;
    if (eanOwner) {
      return productFail("DUPLICATE_EAN", `EAN ${ean} is already assigned to ${eanOwner}`);
    }

    const saved = createProduct(product);
    const validation = validateProduct(saved);
    if (!validation.valid) {
      return productFail("VALIDATION_FAILED", validation.errors.map((e) => e.code).join(","), saved);
    }
    return productOk(saved, "PRODUCT_CREATED");
  } catch (error) {
    return productFail("PRODUCT_CREATE_FAILED", asError(error));
  }
}

export function updateProductSafe(
  productId: string,
  patch: Partial<ProductEngineProduct>,
  trusted = false
): ProductEngineResult<ProductEngineProduct> {
  try {
    if (!getRegistryProduct(productId)) {
      return productFail("PRODUCT_NOT_FOUND", `Product ${productId} was not found`);
    }
    const updated = updateProduct(productId, patch, trusted);
    if (!updated) return productFail("PRODUCT_UPDATE_FAILED", `Product ${productId} could not be updated`);
    const validation = validateProduct(updated);
    if (!validation.valid) {
      return productFail("VALIDATION_FAILED", validation.errors.map((e) => e.code).join(","), updated);
    }
    return productOk(updated, "PRODUCT_UPDATED");
  } catch (error) {
    return productFail("PRODUCT_UPDATE_FAILED", asError(error));
  }
}

export function setProductStatusSafe(
  productId: string,
  status: ProductEngineStatus
): ProductEngineResult<ProductEngineProduct> {
  try {
    const existing = getRegistryProduct(productId);
    if (!existing) return productFail("PRODUCT_NOT_FOUND", `Product ${productId} was not found`);
    const decision = evaluateProductTransition(existing, status);
    if (!decision.allowed) {
      return productFail(decision.code || "INVALID_TRANSITION", decision.error || "Transition denied", existing);
    }
    const updated = setProductStatus(productId, status);
    if (!updated) return productFail("STATUS_UPDATE_FAILED", "Status could not be updated");
    return productOk(updated, decision.code || "STATUS_UPDATED");
  } catch (error) {
    return productFail("STATUS_UPDATE_FAILED", asError(error));
  }
}

export function assignProductCategorySafe(
  productId: string,
  categoryId: string,
  subcategoryId?: string
): ProductEngineResult<ProductEngineProduct> {
  try {
    const existing = getRegistryProduct(productId);
    if (!existing) return productFail("PRODUCT_NOT_FOUND", `Product ${productId} was not found`);
    const validation = validateProductCategoryAssignment(categoryId, subcategoryId);
    if (!validation.valid) {
      return productFail("CATEGORY_INVALID", validation.errors.map((e) => e.code).join(","), existing);
    }
    const updated = assignCategoryToProduct(productId, categoryId, subcategoryId);
    if (!updated) return productFail("CATEGORY_ASSIGN_FAILED", "Category could not be assigned");
    return productOk(updated, "CATEGORY_ASSIGNED");
  } catch (error) {
    return productFail("CATEGORY_ASSIGN_FAILED", asError(error));
  }
}

export function setProductAttributesSafe(
  productId: string,
  attributes: Record<string, unknown>
): ProductEngineResult<ProductEngineProduct> {
  try {
    const existing = getRegistryProduct(productId);
    if (!existing) return productFail("PRODUCT_NOT_FOUND", `Product ${productId} was not found`);
    const updated = updateProductAttributes(productId, attributes);
    if (!updated) return productFail("ATTRIBUTE_UPDATE_FAILED", "Attributes could not be updated");
    const current = getRegistryProduct(productId);
    const requestedKeys = Object.keys(attributes || {});
    const applied = requestedKeys.every((key) => current?.technicalData?.[key] === attributes[key] || String(current?.technicalData?.[key]) === String(attributes[key]));
    if (!applied && requestedKeys.length) {
      return productFail("ATTRIBUTE_INVALID", "One or more attributes were rejected", updated);
    }
    return productOk(updated, "ATTRIBUTES_UPDATED");
  } catch (error) {
    return productFail("ATTRIBUTE_UPDATE_FAILED", asError(error));
  }
}

export function getProductAttributesSafe(productId: string): ProductEngineResult<ReturnType<typeof getProductAttributes>> {
  try {
    const existing = getRegistryProduct(productId);
    if (!existing) return productFail("PRODUCT_NOT_FOUND", `Product ${productId} was not found`);
    const validation = validateProductAttributes(existing);
    if (!validation.valid) {
      return productFail("ATTRIBUTE_INVALID", validation.errors.map((e) => e.code).join(","), getProductAttributes(existing));
    }
    return productOk(getProductAttributes(existing));
  } catch (error) {
    return productFail("ATTRIBUTE_LOOKUP_FAILED", asError(error));
  }
}

export function archiveProductSafe(productId: string): ProductEngineResult<ProductEngineProduct> {
  try {
    const existing = getRegistryProduct(productId);
    if (!existing) return productFail("PRODUCT_NOT_FOUND", `Product ${productId} was not found`);
    const archived = archiveProduct(productId);
    if (!archived || archived.status !== "ARCHIVED") {
      return productFail("ARCHIVE_BLOCKED", "Product could not be archived", existing);
    }
    return productOk(archived, "PRODUCT_ARCHIVED");
  } catch (error) {
    return productFail("ARCHIVE_FAILED", asError(error));
  }
}

export function removeProductSafe(productId: string): ProductEngineResult<{ productId: string; removed: true }> {
  try {
    const existing = getRegistryProduct(productId);
    if (!existing) return productFail("PRODUCT_NOT_FOUND", `Product ${productId} was not found`);
    const removed = removeProduct(productId);
    if (!removed) {
      return productFail("REMOVE_BLOCKED", "Only DRAFT or ARCHIVED products can be removed from the local registry");
    }
    return productOk({ productId, removed: true }, "PRODUCT_REMOVED");
  } catch (error) {
    return productFail("REMOVE_FAILED", asError(error));
  }
}
