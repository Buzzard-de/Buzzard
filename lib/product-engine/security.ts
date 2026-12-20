import type { ProductEngineProduct, SupplierOffer } from "./types";
import { isValidAttributeKey, isValidAttributeValue } from "./attributes";
import { validateProductCategoryAssignment } from "./categories";

const TRUSTED_SERVER_FIELDS = new Set([
  "productId",
  "sku",
  "status",
  "updatedAt",
  "createdAt",
]);

function sanitizeTechnicalData(
  technicalData: ProductEngineProduct["technicalData"] | undefined
): ProductEngineProduct["technicalData"] | undefined {
  if (!technicalData || typeof technicalData !== "object") return undefined;
  const safe: ProductEngineProduct["technicalData"] = {};
  for (const [key, value] of Object.entries(technicalData)) {
    if (!isValidAttributeKey(key) || !isValidAttributeValue(value)) continue;
    safe[key] = value;
  }
  return safe;
}

/** Strip untrusted client mutations from critical commercial fields. */
export function sanitizeClientProductUpdate(
  existing: ProductEngineProduct,
  clientPatch: Partial<ProductEngineProduct>
): Partial<ProductEngineProduct> {
  const safe: Partial<ProductEngineProduct> = {};

  if (clientPatch.translations) safe.translations = clientPatch.translations;
  if (clientPatch.images) safe.images = clientPatch.images;
  if (clientPatch.compatibility) safe.compatibility = clientPatch.compatibility;
  if (clientPatch.technicalData) {
    const technicalData = sanitizeTechnicalData(clientPatch.technicalData);
    if (technicalData) safe.technicalData = technicalData;
  }
  if (clientPatch.brand?.trim()) safe.brand = clientPatch.brand.trim();
  if (clientPatch.manufacturer?.trim()) safe.manufacturer = clientPatch.manufacturer.trim();

  if (clientPatch.categoryId) {
    const categoryCheck = validateProductCategoryAssignment(
      clientPatch.categoryId,
      clientPatch.subcategoryId ?? existing.subcategoryId
    );
    if (categoryCheck.valid) {
      safe.categoryId = clientPatch.categoryId;
      if (clientPatch.subcategoryId !== undefined) safe.subcategoryId = clientPatch.subcategoryId;
    }
  } else if (clientPatch.subcategoryId) {
    const categoryCheck = validateProductCategoryAssignment(existing.categoryId, clientPatch.subcategoryId);
    if (categoryCheck.valid) safe.subcategoryId = clientPatch.subcategoryId;
  }

  // Never trust client-provided pricing, stock, supplier offers, or status directly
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

export function validateServerSupplierOffer(offer: SupplierOffer): boolean {
  if (!offer || typeof offer !== "object") return false;
  if (!offer.supplierId?.trim()) return false;
  if (!offer.supplierSku?.trim()) return false;
  if (typeof offer.supplierPrice !== "number" || offer.supplierPrice < 0) return false;
  if (typeof offer.stock !== "number" || offer.stock < 0) return false;
  if (!offer.currency?.trim()) return false;
  return true;
}

export function assertTrustedField(field: string): boolean {
  return TRUSTED_SERVER_FIELDS.has(field);
}
