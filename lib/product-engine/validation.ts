import type { ProductEngineProduct, ProductValidationResult } from "./types";
import { hasRequiredTranslation } from "./translations";
import { validateProductImages } from "./images";
import { validateSeoEntries } from "./seo";
import { validateServerSupplierOffer } from "./security";
import {
  hasValidEanChecksum,
  isValidEanFormat,
  isValidProductId,
  isValidSku,
  normalizeEan,
} from "./identifiers";
import { validateProductCategoryAssignment } from "./categories";
import { validateProductAttributes } from "./attributes";
import { isKnownProductStatus } from "./lifecycle";

function emptyResult(message: string): ProductValidationResult {
  return {
    valid: false,
    status: "PENDING_REVIEW",
    errors: [{ field: "product", code: "PRODUCT_INVALID", message }],
    warnings: [],
  };
}

export function validateProduct(product: ProductEngineProduct): ProductValidationResult {
  if (!product || typeof product !== "object") {
    return emptyResult("Product payload is required");
  }

  const errors: ProductValidationResult["errors"] = [];
  const warnings: ProductValidationResult["warnings"] = [];

  if (!isValidProductId(product.productId)) {
    errors.push({ field: "productId", code: "PRODUCT_ID_INVALID", message: "Product ID is required and must be well-formed" });
  }
  if (!product.sku?.trim()) {
    errors.push({ field: "sku", code: "SKU_MISSING", message: "SKU is required" });
  } else if (!isValidSku(product.sku)) {
    errors.push({ field: "sku", code: "SKU_INVALID", message: "SKU format is invalid" });
  }
  if (!product.brand?.trim()) errors.push({ field: "brand", code: "BRAND_MISSING", message: "Brand is required" });

  const categoryValidation = validateProductCategoryAssignment(product.categoryId, product.subcategoryId);
  errors.push(...categoryValidation.errors);
  warnings.push(...categoryValidation.warnings);

  if (!isKnownProductStatus(product.status)) {
    errors.push({ field: "status", code: "STATUS_UNKNOWN", message: "Product status is unknown" });
  }

  const offers = Array.isArray(product.supplierOffers) ? product.supplierOffers : [];
  if (!offers.length) {
    errors.push({ field: "supplierOffers", code: "SUPPLIER_MISSING", message: "At least one supplier offer required" });
  } else {
    offers.forEach((offer, index) => {
      if (!validateServerSupplierOffer(offer)) {
        errors.push({
          field: `supplierOffers[${index}]`,
          code: "SUPPLIER_OFFER_INVALID",
          message: "Supplier offer is missing identity, currency, or has a negative price/stock",
        });
      }
    });
  }

  const ean = normalizeEan(product.ean);
  const gtin = normalizeEan(product.gtin);
  if (!ean && !gtin) {
    warnings.push({ field: "ean", code: "EAN_MISSING", message: "EAN/GTIN not provided" });
  } else {
    const candidate = ean || gtin;
    if (!isValidEanFormat(candidate)) {
      errors.push({ field: "ean", code: "EAN_INVALID", message: "EAN/GTIN must be 8 or 12-14 digits" });
    } else if (!hasValidEanChecksum(candidate)) {
      warnings.push({ field: "ean", code: "EAN_CHECKSUM", message: "EAN/GTIN checksum does not match GS1" });
    }
  }

  if (!product.pricing || typeof product.pricing.customerPrice !== "number" || product.pricing.customerPrice <= 0) {
    errors.push({ field: "pricing", code: "PRICE_INVALID", message: "Customer price must be positive" });
  } else if (!product.pricing.currency?.trim()) {
    errors.push({ field: "pricing", code: "CURRENCY_MISSING", message: "Pricing currency is required" });
  }

  if (!product.stock || typeof product.stock.quantity !== "number" || product.stock.quantity < 0) {
    errors.push({ field: "stock", code: "STOCK_INVALID", message: "Stock quantity must be zero or positive" });
  }

  if (product.weight != null && (!(typeof product.weight === "number") || product.weight < 0)) {
    errors.push({ field: "weight", code: "WEIGHT_INVALID", message: "Weight cannot be negative" });
  }

  if (product.dimensions) {
    for (const key of ["length", "width", "height"] as const) {
      const value = product.dimensions[key];
      if (value != null && (!(typeof value === "number") || value < 0)) {
        errors.push({ field: `dimensions.${key}`, code: "DIMENSION_INVALID", message: `${key} cannot be negative` });
      }
    }
  }

  if (!hasRequiredTranslation(product.translations || [])) {
    warnings.push({ field: "translations", code: "TRANSLATION_MISSING", message: "Default translation incomplete" });
  }

  const attributeValidation = validateProductAttributes(product);
  errors.push(...attributeValidation.errors);
  warnings.push(...attributeValidation.warnings);

  for (const imgErr of validateProductImages(product.images || [])) {
    warnings.push({ field: "images", code: imgErr, message: imgErr });
  }
  for (const seoErr of validateSeoEntries(product.seo || [])) {
    warnings.push({ field: "seo", code: seoErr, message: seoErr });
  }

  const valid = errors.length === 0;
  const status = valid
    ? product.status === "DRAFT"
      ? "PENDING_REVIEW"
      : product.status
    : "PENDING_REVIEW";

  return { valid, status, errors, warnings };
}
