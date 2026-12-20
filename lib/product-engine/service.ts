import type {
  NormalizeSupplierInput,
  ProductEngineProduct,
  ProductEngineStatus,
  SupplierOffer,
} from "./types";
import {
  findEanOwner,
  findSkuOwner,
  getRegistryProduct,
  getRegistryProductByEan,
  getRegistryProductBySku,
  listRegistryProducts,
  removeRegistryProduct,
  upsertRegistryProduct,
} from "./registry";
import { validateProduct } from "./validation";
import { ingestSupplierProduct } from "./ingestion";
import { normalizeSupplierProduct, normalizedRecordToEngineProduct } from "./normalization";
import { updateSupplierOffer, selectBestSupplier } from "./supplier";
import { isProductAvailableInMarket } from "./availability";
import { createProductSnapshot } from "./snapshot";
import { sanitizeClientProductUpdate } from "./security";
import { emitProductEvent } from "./events";
import { applyProductStatus } from "./lifecycle";
import { assignProductCategory } from "./categories";
import { setProductAttributes } from "./attributes";

function cloneProduct(product: ProductEngineProduct): ProductEngineProduct {
  return {
    ...product,
    images: [...(product.images || [])],
    technicalData: { ...(product.technicalData || {}) },
    compatibility: [...(product.compatibility || [])],
    translations: [...(product.translations || [])],
    supplierOffers: [...(product.supplierOffers || [])],
    availability: [...(product.availability || [])],
    seo: [...(product.seo || [])],
    pricing: { ...(product.pricing || { supplierCost: 0, shippingCost: 0, marketplaceFee: 0, paymentFee: 0, vat: 0, margin: 0, customerPrice: 0, currency: "EUR" }) },
    stock: { ...(product.stock || { quantity: 0, availability: "UNKNOWN", lastUpdated: new Date().toISOString() }) },
  };
}

export function getProduct(productId: string): ProductEngineProduct | undefined {
  if (!productId?.trim()) return undefined;
  return getRegistryProduct(productId);
}

export function getProductBySku(sku: string): ProductEngineProduct | undefined {
  if (!sku?.trim()) return undefined;
  return getRegistryProductBySku(sku);
}

export function getProductByEan(ean: string): ProductEngineProduct | undefined {
  if (!ean?.trim()) return undefined;
  return getRegistryProductByEan(ean);
}

export function listProducts(): ProductEngineProduct[] {
  return listRegistryProducts();
}

export function searchProducts(query: string): ProductEngineProduct[] {
  const q = query.toLowerCase().trim();
  if (!q) return [];
  return listRegistryProducts().filter((p) => {
    const de = p.translations.find((t) => t.locale.startsWith("de"));
    return (
      p.productId.toLowerCase().includes(q) ||
      p.sku.toLowerCase().includes(q) ||
      p.brand.toLowerCase().includes(q) ||
      (de?.name || "").toLowerCase().includes(q) ||
      (p.ean || "").includes(q)
    );
  });
}

export function getProductsByCategory(categoryId: string): ProductEngineProduct[] {
  if (!categoryId?.trim()) return [];
  return listRegistryProducts().filter(
    (p) => p.categoryId === categoryId || p.subcategoryId === categoryId
  );
}

export function getProductsForMarket(countryCode: string): ProductEngineProduct[] {
  return listRegistryProducts().filter((p) => isProductAvailableInMarket(p, countryCode).available);
}

export function createProduct(product: ProductEngineProduct): ProductEngineProduct {
  const next = cloneProduct(product);
  const validation = validateProduct(next);
  if (!validation.valid) next.status = "PENDING_REVIEW";

  const skuOwner = next.sku ? findSkuOwner(next.sku) : undefined;
  if (skuOwner && skuOwner !== next.productId) next.status = "PENDING_REVIEW";
  const ean = next.ean || next.gtin;
  const eanOwner = ean ? findEanOwner(ean) : undefined;
  if (eanOwner && eanOwner !== next.productId) next.status = "PENDING_REVIEW";

  const saved = upsertRegistryProduct(next);
  emitProductEvent("PRODUCT_CREATED", saved.productId);
  return saved;
}

export function updateProduct(
  productId: string,
  patch: Partial<ProductEngineProduct>,
  trusted = false
): ProductEngineProduct | undefined {
  const existing = getRegistryProduct(productId);
  if (!existing) return undefined;

  const safePatch = trusted ? { ...patch } : sanitizeClientProductUpdate(existing, patch);
  delete safePatch.productId;
  delete safePatch.status;
  delete safePatch.createdAt;
  if (!trusted) {
    delete safePatch.sku;
    delete safePatch.pricing;
    delete safePatch.stock;
    delete safePatch.supplierOffers;
  }

  const merged = cloneProduct({ ...existing, ...safePatch, productId });
  const validation = validateProduct(merged);
  if (!validation.valid && merged.status !== "ARCHIVED" && merged.status !== "DISCONTINUED") {
    merged.status = "PENDING_REVIEW";
  }

  const updated = upsertRegistryProduct(merged);
  emitProductEvent("PRODUCT_UPDATED", productId);
  return updated;
}

export function setProductStatus(
  productId: string,
  status: ProductEngineStatus
): ProductEngineProduct | undefined {
  const existing = getRegistryProduct(productId);
  if (!existing) return undefined;

  const applied = applyProductStatus(existing, status);
  if (!applied.decision.allowed) return existing;

  const updated = upsertRegistryProduct(applied.product);
  if (status === "ACTIVE") emitProductEvent("PRODUCT_ACTIVATED", productId);
  if (status === "PAUSED") emitProductEvent("PRODUCT_PAUSED", productId);
  if (status === "OUT_OF_STOCK") emitProductEvent("PRODUCT_OUT_OF_STOCK", productId);
  if (status === "DISCONTINUED") emitProductEvent("PRODUCT_DISCONTINUED", productId);
  if (status !== existing.status && status !== "ACTIVE" && status !== "PAUSED" && status !== "OUT_OF_STOCK" && status !== "DISCONTINUED") {
    emitProductEvent("PRODUCT_UPDATED", productId, { status });
  }
  return updated;
}

export function assignCategoryToProduct(
  productId: string,
  categoryId: string,
  subcategoryId?: string
): ProductEngineProduct | undefined {
  const existing = getRegistryProduct(productId);
  if (!existing) return undefined;
  const assigned = assignProductCategory(existing, categoryId, subcategoryId);
  if (!assigned.validation.valid) return existing;
  const updated = upsertRegistryProduct(assigned.product);
  emitProductEvent("PRODUCT_UPDATED", productId, { categoryId, subcategoryId });
  return updated;
}

export function updateProductAttributes(
  productId: string,
  attributes: Record<string, unknown>
): ProductEngineProduct | undefined {
  const existing = getRegistryProduct(productId);
  if (!existing) return undefined;
  const result = setProductAttributes(existing, attributes);
  if (!result.ok) return existing;
  const updated = upsertRegistryProduct(result.product);
  emitProductEvent("PRODUCT_UPDATED", productId, { attributes: Object.keys(attributes) });
  return updated;
}

export function archiveProduct(productId: string): ProductEngineProduct | undefined {
  const existing = getRegistryProduct(productId);
  if (!existing) return undefined;
  if (existing.status === "ARCHIVED") return existing;
  if (existing.status !== "DISCONTINUED" && existing.status !== "DRAFT" && existing.status !== "PENDING_REVIEW" && existing.status !== "ACTIVE" && existing.status !== "PAUSED" && existing.status !== "OUT_OF_STOCK") {
    return existing;
  }
  return setProductStatus(productId, "ARCHIVED");
}

export function removeProduct(productId: string): boolean {
  const existing = getRegistryProduct(productId);
  if (!existing) return false;
  if (existing.status !== "ARCHIVED" && existing.status !== "DRAFT") return false;
  return removeRegistryProduct(productId);
}

export function updateProductSupplierOffer(
  productId: string,
  supplierId: string,
  patch: Partial<Pick<SupplierOffer, "supplierPrice" | "currency" | "stock" | "leadTimeDays">>
): ProductEngineProduct | undefined {
  const existing = getRegistryProduct(productId);
  if (!existing) return undefined;
  return upsertRegistryProduct(updateSupplierOffer(existing, supplierId, patch));
}

export function normalizeAndIngestSupplierProduct(input: NormalizeSupplierInput) {
  return ingestSupplierProduct(input);
}

export {
  validateProduct,
  ingestSupplierProduct,
  normalizeSupplierProduct,
  normalizedRecordToEngineProduct,
  selectBestSupplier,
  isProductAvailableInMarket,
  createProductSnapshot,
};
