const {
  hasValidEanChecksum,
  isValidEanFormat,
  isValidProductId,
  isValidSku,
  normalizeEan,
} = module.require("./finalWaveIdentifiers");
const { validateProductCategoryAssignment } = module.require("./finalWaveCategories");
const { validateProductAttributes, isValidAttributeKey, isValidAttributeValue } = module.require("./finalWaveAttributes");

const KNOWN_STATUSES = new Set([
  "DRAFT",
  "PENDING_REVIEW",
  "ACTIVE",
  "PAUSED",
  "OUT_OF_STOCK",
  "DISCONTINUED",
  "ARCHIVED",
]);

function isKnownProductStatus(status) {
  return KNOWN_STATUSES.has(status);
}

function validateServerSupplierOffer(offer) {
  if (!offer || typeof offer !== "object") return false;
  if (!offer.supplierId?.trim()) return false;
  if (!offer.supplierSku?.trim()) return false;
  if (typeof offer.supplierPrice !== "number" || offer.supplierPrice < 0) return false;
  if (typeof offer.stock !== "number" || offer.stock < 0) return false;
  if (!offer.currency?.trim()) return false;
  return true;
}

function hasRequiredTranslation(translations) {
  return (translations || []).some((t) => String(t?.name || "").trim());
}

function validateProduct(product) {
  if (!product || typeof product !== "object") {
    return {
      valid: false,
      status: "PENDING_REVIEW",
      errors: [{ field: "product", code: "PRODUCT_INVALID", message: "Product payload is required" }],
      warnings: [],
    };
  }

  const errors = [];
  const warnings = [];

  if (!isValidProductId(product.productId)) {
    errors.push({ field: "productId", code: "PRODUCT_ID_INVALID", message: "Product ID is required and must be well-formed" });
  }
  if (!product.sku?.trim()) {
    errors.push({ field: "sku", code: "SKU_MISSING", message: "SKU is required" });
  } else if (!isValidSku(product.sku)) {
    errors.push({ field: "sku", code: "SKU_INVALID", message: "SKU format is invalid" });
  }
  if (!product.brand?.trim()) {
    errors.push({ field: "brand", code: "BRAND_MISSING", message: "Brand is required" });
  }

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
    for (const key of ["length", "width", "height"]) {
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

  const valid = errors.length === 0;
  const status = valid ? (product.status === "DRAFT" ? "PENDING_REVIEW" : product.status) : "PENDING_REVIEW";
  return { valid, status, errors, warnings };
}

function sanitizeTechnicalData(technicalData) {
  if (!technicalData || typeof technicalData !== "object") return undefined;
  const safe = {};
  for (const [key, value] of Object.entries(technicalData)) {
    if (!isValidAttributeKey(key) || !isValidAttributeValue(value)) continue;
    safe[key] = value;
  }
  return safe;
}

function sanitizeClientProductUpdate(existing, clientPatch) {
  const patch = clientPatch && typeof clientPatch === "object" ? clientPatch : {};
  const safe = {};
  if (patch.translations) safe.translations = patch.translations;
  if (patch.images) safe.images = patch.images;
  if (patch.compatibility) safe.compatibility = patch.compatibility;
  if (patch.technicalData) {
    const technicalData = sanitizeTechnicalData(patch.technicalData);
    if (technicalData) safe.technicalData = technicalData;
  }
  if (patch.brand?.trim()) safe.brand = patch.brand.trim();
  if (patch.manufacturer?.trim()) safe.manufacturer = patch.manufacturer.trim();

  if (patch.categoryId) {
    const categoryCheck = validateProductCategoryAssignment(
      patch.categoryId,
      patch.subcategoryId ?? existing.subcategoryId
    );
    if (categoryCheck.valid) {
      safe.categoryId = patch.categoryId;
      if (patch.subcategoryId !== undefined) safe.subcategoryId = patch.subcategoryId;
    }
  } else if (patch.subcategoryId) {
    const categoryCheck = validateProductCategoryAssignment(existing.categoryId, patch.subcategoryId);
    if (categoryCheck.valid) safe.subcategoryId = patch.subcategoryId;
  }

  return {
    ...safe,
    productId: existing.productId,
    sku: existing.sku,
    pricing: existing.pricing,
    stock: existing.stock,
    supplierOffers: existing.supplierOffers,
    status: existing.status,
  };
}

module.exports = {
  KNOWN_STATUSES,
  isKnownProductStatus,
  validateServerSupplierOffer,
  validateProduct,
  sanitizeClientProductUpdate,
};
