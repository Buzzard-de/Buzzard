/**
 * Isolated Product Engine runtime for the final completion wave.
 * Persistence is SQLite via isolatedStore.js. Wave-1 in-memory APIs stay unchanged.
 */
const { ok, fail, safetyStatus } = module.require("./finalWaveEnvelope");
const { isValidProductId } = module.require("./finalWaveIdentifiers");
const { validateProduct, sanitizeClientProductUpdate } = module.require("./finalWaveValidation");
const { applyProductStatus } = module.require("./finalWaveLifecycle");
const { assignProductCategory } = module.require("./finalWaveCategories");
const { getProductAttributes, setProductAttributes, validateProductAttributes } = module.require("./finalWaveAttributes");
const store = module.require("./finalWaveStore");
const { mapProductToPim } = module.require("./finalWavePimBridge");
const supplierBridge = module.require("./finalWaveSupplierBridge");
const { getProductAvailability } = module.require("./finalWaveInventoryBridge");
const { exportMarketplaceProductPayload } = module.require("./finalWaveMarketplaceExport");

const BLOCKED_COMMERCIAL_ACTIONS = new Set([
  "purchase",
  "buy",
  "order",
  "pay",
  "payment",
  "label",
  "ship",
  "publish",
  "stock-buy",
  "stock_buy",
]);

function nowIso() {
  return new Date().toISOString();
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function defaultPricing() {
  return {
    supplierCost: 0,
    shippingCost: 0,
    marketplaceFee: 0,
    paymentFee: 0,
    vat: 0,
    margin: 0,
    customerPrice: 0,
    currency: "EUR",
  };
}

function defaultStock() {
  return { quantity: 0, availability: "UNKNOWN", lastUpdated: nowIso() };
}

function normalizeProduct(input) {
  const raw = input && typeof input === "object" ? clone(input) : {};
  const createdAt = raw.createdAt || nowIso();
  return {
    productId: String(raw.productId || "").trim(),
    sku: String(raw.sku || "").trim(),
    ean: raw.ean,
    gtin: raw.gtin || raw.ean,
    mpn: raw.mpn,
    oem: raw.oem,
    brand: raw.brand || "",
    manufacturer: raw.manufacturer,
    categoryId: raw.categoryId || "",
    subcategoryId: raw.subcategoryId,
    productType: raw.productType || (String(raw.categoryId || "").startsWith("cat-05") ? "automotive" : "general"),
    status: raw.status || "DRAFT",
    weight: raw.weight,
    weightUnit: raw.weightUnit,
    dimensions: raw.dimensions,
    images: Array.isArray(raw.images) ? raw.images : [],
    technicalData: raw.technicalData && typeof raw.technicalData === "object" ? raw.technicalData : {},
    compatibility: Array.isArray(raw.compatibility) ? raw.compatibility : [],
    translations: Array.isArray(raw.translations) ? raw.translations : [],
    supplierOffers: Array.isArray(raw.supplierOffers) ? raw.supplierOffers : [],
    pricing: { ...defaultPricing(), ...(raw.pricing || {}) },
    stock: { ...defaultStock(), ...(raw.stock || {}) },
    availability: Array.isArray(raw.availability) ? raw.availability : [],
    seo: Array.isArray(raw.seo) ? raw.seo : [],
    createdAt,
    updatedAt: raw.updatedAt || createdAt,
  };
}

function openStore(filePath) {
  try {
    if (!filePath && store.getStorePath()) {
      return ok({ storePath: store.getStorePath(), isolated: true, buzzardDbOpened: false }, "STORE_OPEN");
    }
    const opened = store.openProductStore(filePath);
    return ok({ storePath: opened.storePath, isolated: true, buzzardDbOpened: false }, "STORE_OPEN");
  } catch (error) {
    return fail(error.code || "STORE_OPEN_FAILED", error.message);
  }
}

function closeStore() {
  store.closeProductStore();
  return ok({ closed: true }, "STORE_CLOSED");
}

function listProducts() {
  try {
    return ok(store.listStoredProducts(), "PRODUCT_LIST");
  } catch (error) {
    return fail(error.code || "PRODUCT_LIST_FAILED", error.message);
  }
}

function getProduct(productId) {
  if (!String(productId || "").trim()) return fail("PRODUCT_ID_INVALID", "Product ID is required");
  const product = store.getStoredProduct(productId);
  if (!product) return fail("PRODUCT_NOT_FOUND", `Product ${productId} was not found`);
  return ok(product, "PRODUCT_FOUND");
}

function createProduct(input) {
  try {
    const product = normalizeProduct(input);
    if (!product.productId) return fail("PRODUCT_ID_INVALID", "Product ID is required");
    if (store.getStoredProduct(product.productId)) {
      return fail("PRODUCT_EXISTS", `Product ${product.productId} already exists`);
    }
    if (product.sku && store.findSkuOwner(product.sku)) {
      return fail("DUPLICATE_SKU", `SKU ${product.sku} is already assigned`);
    }
    const ean = product.ean || product.gtin;
    if (ean && store.findEanOwner(ean)) {
      return fail("DUPLICATE_EAN", `EAN ${ean} is already assigned`);
    }
    const validation = validateProduct(product);
    if (!validation.valid) product.status = "PENDING_REVIEW";
    const saved = store.upsertStoredProduct(product);
    if (!validation.valid) {
      return fail("VALIDATION_FAILED", validation.errors.map((e) => e.code).join(","), { data: saved });
    }
    return ok(saved, "PRODUCT_CREATED");
  } catch (error) {
    return fail(error.code || "PRODUCT_CREATE_FAILED", error.message);
  }
}

function updateProduct(productId, patch, trusted = false) {
  try {
    const existing = store.getStoredProduct(productId);
    if (!existing) return fail("PRODUCT_NOT_FOUND", `Product ${productId} was not found`);
    const safePatch = trusted ? { ...(patch || {}) } : sanitizeClientProductUpdate(existing, patch || {});
    delete safePatch.productId;
    delete safePatch.status;
    delete safePatch.createdAt;
    if (!trusted) {
      delete safePatch.sku;
      delete safePatch.pricing;
      delete safePatch.stock;
      delete safePatch.supplierOffers;
    }
    const merged = normalizeProduct({ ...existing, ...safePatch, productId });
    const validation = validateProduct(merged);
    if (!validation.valid && merged.status !== "ARCHIVED" && merged.status !== "DISCONTINUED") {
      merged.status = "PENDING_REVIEW";
    }
    const updated = store.upsertStoredProduct(merged);
    if (!validation.valid) {
      return fail("VALIDATION_FAILED", validation.errors.map((e) => e.code).join(","), { data: updated });
    }
    return ok(updated, "PRODUCT_UPDATED");
  } catch (error) {
    return fail(error.code || "PRODUCT_UPDATE_FAILED", error.message);
  }
}

function validateStoredOrPayload(productId, payload) {
  const product = productId ? store.getStoredProduct(productId) : normalizeProduct(payload);
  if (productId && !product) return fail("PRODUCT_NOT_FOUND", `Product ${productId} was not found`);
  const target = productId ? product : normalizeProduct(payload || product);
  const validation = validateProduct(target);
  if (!validation.valid) {
    return fail("VALIDATION_FAILED", validation.errors.map((e) => e.code).join(","), { data: validation });
  }
  return ok(validation, "VALIDATION_OK");
}

function setLifecycle(productId, status) {
  const existing = store.getStoredProduct(productId);
  if (!existing) return fail("PRODUCT_NOT_FOUND", `Product ${productId} was not found`);
  const applied = applyProductStatus(existing, status);
  if (!applied.decision.allowed) {
    return fail(applied.decision.code || "INVALID_TRANSITION", applied.decision.error, { data: existing });
  }
  const saved = store.upsertStoredProduct(applied.product);
  return ok(saved, applied.decision.code || "STATUS_UPDATED");
}

function setCategory(productId, categoryId, subcategoryId) {
  const existing = store.getStoredProduct(productId);
  if (!existing) return fail("PRODUCT_NOT_FOUND", `Product ${productId} was not found`);
  const assigned = assignProductCategory(existing, categoryId, subcategoryId);
  if (!assigned.validation.valid) {
    return fail("CATEGORY_INVALID", assigned.validation.errors.map((e) => e.code).join(","), { data: existing });
  }
  return ok(store.upsertStoredProduct(assigned.product), "CATEGORY_ASSIGNED");
}

function setAttributes(productId, attributes) {
  const existing = store.getStoredProduct(productId);
  if (!existing) return fail("PRODUCT_NOT_FOUND", `Product ${productId} was not found`);
  const result = setProductAttributes(existing, attributes || {});
  if (!result.ok) {
    return fail("ATTRIBUTE_INVALID", result.errors.join(","), { data: existing });
  }
  const validation = validateProductAttributes(result.product);
  if (!validation.valid) {
    return fail("ATTRIBUTE_INVALID", validation.errors.map((e) => e.code).join(","), { data: existing });
  }
  return ok(store.upsertStoredProduct(result.product), "ATTRIBUTES_UPDATED");
}

function readAttributes(productId) {
  const existing = store.getStoredProduct(productId);
  if (!existing) return fail("PRODUCT_NOT_FOUND", `Product ${productId} was not found`);
  return ok(getProductAttributes(existing), "ATTRIBUTES_FOUND");
}

function mapPim(productId) {
  const existing = store.getStoredProduct(productId);
  if (!existing) return fail("PRODUCT_NOT_FOUND", `Product ${productId} was not found`);
  return mapProductToPim(existing);
}

function listOffers(productId) {
  const existing = store.getStoredProduct(productId);
  if (!existing) return fail("PRODUCT_NOT_FOUND", `Product ${productId} was not found`);
  return supplierBridge.listSupplierOffers(existing);
}

function selectOffer(productId, market) {
  const existing = store.getStoredProduct(productId);
  if (!existing) return fail("PRODUCT_NOT_FOUND", `Product ${productId} was not found`);
  return supplierBridge.selectBestSupplierOffer(existing, market);
}

function readAvailability(productId, query) {
  const existing = store.getStoredProduct(productId);
  if (!existing) return fail("PRODUCT_NOT_FOUND", `Product ${productId} was not found`);
  return getProductAvailability(existing, query);
}

function exportMarketplace(productId, options) {
  const existing = store.getStoredProduct(productId);
  if (!existing) return fail("PRODUCT_NOT_FOUND", `Product ${productId} was not found`);
  return exportMarketplaceProductPayload(existing, options);
}

function refuseCommercialAction(action) {
  const normalized = String(action || "").toLowerCase();
  if (normalized.includes("stock") && normalized.includes("buy")) {
    return supplierBridge.requestSupplierStockBuy();
  }
  if (BLOCKED_COMMERCIAL_ACTIONS.has(normalized) || /purchase|payment|order|label|publish/.test(normalized)) {
    return fail("COMMERCIAL_ACTION_BLOCKED", "Commercial side effects are blocked", {
      data: { action: normalized, salesEnabled: false, stockBuy: "BLOCKED", purchased: false, published: false },
    });
  }
  return fail("UNKNOWN_ACTION", `Unknown action ${action}`);
}

function isKnownProductId(productId) {
  return isValidProductId(productId);
}

module.exports = {
  safetyStatus,
  openStore,
  closeStore,
  listProducts,
  getProduct,
  createProduct,
  updateProduct,
  validateStoredOrPayload,
  setLifecycle,
  setCategory,
  setAttributes,
  readAttributes,
  mapPim,
  listOffers,
  selectOffer,
  readAvailability,
  exportMarketplace,
  refuseCommercialAction,
  isKnownProductId,
  normalizeProduct,
  store,
};
