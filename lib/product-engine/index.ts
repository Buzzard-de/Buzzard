export type {
  AutomotiveCompatibility,
  DuplicateMatchResult,
  MarketAvailabilityEntry,
  NormalizeSupplierInput,
  ProductEngineAdminRow,
  ProductEngineProduct,
  ProductEngineStatus,
  ProductEvent,
  ProductEventType,
  ProductImage,
  ProductImageType,
  ProductPricing,
  ProductSeoByLocale,
  ProductSnapshot,
  ProductStock,
  ProductTechnicalData,
  ProductTranslation,
  ProductType,
  ProductValidationResult,
  SupplierOffer,
  SupplierSelectionCriteria,
  SupplierSelectionResult,
  SupplierSourceType,
} from "./types";

export { canTransitionStatus, listAllowedStatusTransitions, mapStorefrontStatus, resolveStatusFromStock } from "./status";
export type { ProductEngineResult } from "./result";
export {
  PRODUCT_ENGINE_DRY_RUN,
  PRODUCT_ENGINE_LIVE,
  getProductEngineSafetyStatus,
  productFail,
  productOk,
} from "./result";
export {
  hasValidEanChecksum,
  isValidEanFormat,
  isValidProductId,
  isValidSku,
  normalizeEan,
  normalizeSku,
} from "./identifiers";
export {
  applyProductStatus,
  evaluateProductTransition,
  getAllowedProductTransitions,
  isKnownProductStatus,
} from "./lifecycle";
export {
  assignProductCategory,
  categoriesShareLineage,
  describeProductCategory,
  getParentProductCategoryId,
  getProductCategory,
  getProductCategoryPath,
  isKnownProductCategory,
  listDescendantCategoryIds,
  validateProductCategoryAssignment,
} from "./categories";
export {
  CATEGORY_ATTRIBUTE_SCHEMA,
  getProductAttribute,
  getProductAttributes,
  isValidAttributeKey,
  mergeProductAttributes,
  removeProductAttribute,
  setProductAttribute,
  setProductAttributes,
  validateProductAttributes,
} from "./attributes";
export {
  archiveProductSafe,
  assignProductCategorySafe,
  createProductSafe,
  getProductAttributesSafe,
  getProductByEanSafe,
  getProductBySkuSafe,
  getProductSafe,
  listProductsSafe,
  removeProductSafe,
  searchProductsSafe,
  setProductAttributesSafe,
  setProductStatusSafe,
  updateProductSafe,
  validateProductSafe,
} from "./management";
export { fromBuzzardProduct, toBuzzardProduct } from "./adapters/buzzardProduct";
export {
  engineProductToCanonical,
  engineProductToFlat,
  normalizeCanonicalProduct,
  toFlatCanonicalProduct,
} from "./adapters/canonical";
export { FIXTURE_PRODUCT_IDS, loadFixtureProduct, loadFixtureProducts } from "./fixtures";
export {
  findEanOwner,
  findSkuOwner,
  getRegistryCount,
  getRegistryProduct,
  getRegistryProductByEan,
  getRegistryProductBySku,
  isolateProductRegistryForTests,
  listRegistryProducts,
  removeRegistryProduct,
  resetProductRegistryForTests,
  upsertRegistryProduct,
} from "./registry";
export {
  createProductTranslation,
  getTranslationForLocale,
  hasRequiredTranslation,
  splitRawProductFields,
} from "./translations";
export {
  extractTechnicalFromAttributes,
  mergeTechnicalData,
  normalizeTechnicalData,
  validateTechnicalConsistency,
} from "./technicalData";
export {
  normalizeCompatibilityEntry,
  normalizeCompatibilityList,
  toTecdocReadyFormat,
} from "./compatibility";
export { normalizeProductImage, normalizeProductImages, sanitizeImageUrl, validateProductImages } from "./images";
export { createSeoEntry, getSlugForLocale, validateSeoEntries } from "./seo";
export { createSupplierOffer, updateSupplierOffer, selectBestSupplier, addSupplierOffer } from "./supplier";
export { buildProductPricing, calculateProductDisplayPrice, recalculatePricingFromBestOffer } from "./pricing";
export { setMarketAvailability, isProductAvailableInMarket, getActiveMarkets } from "./availability";
export { validateProduct } from "./validation";
export { compareProducts, findDuplicateProduct } from "./duplicate";
export { updateProductStock, aggregateSupplierStock } from "./stock";
export { emitProductEvent, getProductEvents, clearProductEvents } from "./events";
export { createProductSnapshot } from "./snapshot";
export { normalizeSupplierProduct, normalizedRecordToEngineProduct } from "./normalization";
export { ingestSupplierProduct } from "./ingestion";
export { sanitizeClientProductUpdate, validateServerSupplierOffer } from "./security";
export { getProductEngineAdminOverview } from "./admin";
export {
  getProduct,
  getProductBySku,
  getProductByEan,
  listProducts,
  searchProducts,
  getProductsByCategory,
  getProductsForMarket,
  createProduct,
  updateProduct,
  setProductStatus,
  assignCategoryToProduct,
  updateProductAttributes,
  archiveProduct,
  removeProduct,
  updateProductSupplierOffer,
  normalizeAndIngestSupplierProduct,
} from "./service";
