/**
 * Map isolated product records onto existing PIM shapes.
 * Does not open buzzard.db and never reports a live PIM write.
 */
const path = module.require("path");
const { normalizeCanonicalProduct, toFlatCanonicalProduct } = module.require(path.join(
  __dirname,
  "..",
  "..",
  "server",
  "lib",
  "global",
  "productCanonicalModel.js"
));
const { ok, fail } = module.require("./finalWaveEnvelope");

function germanTranslation(product) {
  return (product.translations || []).find((t) => String(t.locale || "").startsWith("de")) || product.translations?.[0];
}

function completenessScore(product) {
  let score = 0;
  if (product.sku) score += 10;
  if (product.ean || product.gtin) score += 10;
  if (product.brand) score += 10;
  if (product.categoryId) score += 10;
  if (product.pricing?.customerPrice > 0) score += 10;
  if (germanTranslation(product)?.name) score += 20;
  if (product.technicalData && Object.keys(product.technicalData).length) score += 10;
  if (product.images?.length) score += 10;
  if (product.seo?.length) score += 10;
  return score;
}

function engineProductToCanonicalInput(product) {
  const de = germanTranslation(product);
  return {
    id: product.productId,
    sku: product.sku,
    ean: product.ean,
    gtin: product.gtin,
    mpn: product.mpn,
    brand: product.brand,
    manufacturer: product.manufacturer,
    category: product.categoryId,
    subcategory: product.subcategoryId,
    title: de?.name,
    description: de?.description,
    status: product.status,
    stock: product.stock?.quantity,
    supplier: product.supplierOffers?.[0]?.supplierId,
    price: product.pricing?.customerPrice,
    currency: product.pricing?.currency,
    images: (product.images || []).map((i) => i.url),
    compatibleVehicles: product.compatibility || [],
    attributes: product.technicalData || {},
    translations: Object.fromEntries(
      (product.translations || []).map((t) => [
        String(t.locale || "de").split("-")[0],
        {
          title: t.name,
          description: t.description,
          shortDescription: t.shortDescription,
          seo: { title: t.seoTitle, description: t.seoDescription, slug: t.slug },
        },
      ])
    ),
    seo: (product.seo || []).reduce((acc, s) => {
      acc[s.locale] = { title: s.seoTitle, description: s.seoDescription, slug: s.slug };
      return acc;
    }, {}),
  };
}

function toPimCatalogProduct(product) {
  const de = germanTranslation(product);
  return {
    id: 0,
    sku: product.sku,
    brand_id: null,
    category_id: null,
    ean: product.ean || null,
    gtin: product.gtin || product.ean || null,
    status: String(product.status || "DRAFT").toLowerCase(),
    price: product.pricing?.customerPrice ?? 0,
    cost: product.pricing?.supplierCost ?? 0,
    weight_kg: product.weight ?? 0,
    stock: product.stock?.quantity ?? 0,
    completeness: completenessScore(product),
    created_at: product.createdAt,
    updated_at: product.updatedAt,
    brand: product.brand || null,
    category: product.categoryId || null,
    title: de?.name || product.productId,
  };
}

function toPimCatalogDetail(product) {
  return {
    product: toPimCatalogProduct(product),
    translations: (product.translations || []).map((t, index) => ({
      id: index + 1,
      product_id: 0,
      language: String(t.locale || "de").split("-")[0],
      title: t.name || "",
      short_description: t.shortDescription || "",
      description: t.description || "",
    })),
    attributes: Object.entries(product.technicalData || {}).map(([key, value], index) => ({
      id: index + 1,
      product_id: 0,
      attribute_key: key,
      attribute_value: value == null ? "" : String(value),
      unit: null,
    })),
    variants: [],
    media: (product.images || []).map((image, index) => ({
      id: index + 1,
      url: image.url,
      alt: image.alt || "",
      sort_order: image.sortOrder,
      type: image.type,
    })),
    seo: product.seo?.[0]
      ? {
          meta_title: product.seo[0].seoTitle || "",
          meta_description: product.seo[0].seoDescription || "",
          slug: product.seo[0].slug,
        }
      : null,
  };
}

function toProductCatalogPimRow(product) {
  const offer = product.supplierOffers?.[0];
  return {
    id: 0,
    sku: product.sku,
    parent_sku: product.sku,
    barcode: product.ean || product.gtin || "",
    brand_id: null,
    category_id: null,
    product_type: product.productType || "general",
    status: String(product.status || "DRAFT").toLowerCase(),
    cost_price: product.pricing?.supplierCost ?? 0,
    selling_price: product.pricing?.customerPrice ?? 0,
    currency: product.pricing?.currency || "EUR",
    tax_class: "standard",
    stock_qty: product.stock?.quantity ?? 0,
    weight_kg: product.weight ?? 0,
    supplier_id: offer?.supplierId || "",
    supplier_sku: offer?.supplierSku || "",
    supplier_feed_ref: offer?.source || "",
    tecdoc_ref: product.compatibility?.[0]?.tecdocReference || "",
    completeness: completenessScore(product),
    brand_name: product.brand || null,
    category_name: product.categoryId || null,
    created_at: product.createdAt,
    updated_at: product.updatedAt,
  };
}

function mapProductToPim(product) {
  if (!product) return fail("PRODUCT_NOT_FOUND", "Product is required for PIM mapping");
  const canonicalInput = engineProductToCanonicalInput(product);
  return ok(
    {
      source: "local-isolated-map",
      persistedToPim: false,
      pimWrite: "BLOCKED",
      livePim: false,
      catalog: toPimCatalogProduct(product),
      detail: toPimCatalogDetail(product),
      productCatalogPim: toProductCatalogPimRow(product),
      canonical: normalizeCanonicalProduct(canonicalInput),
      flat: toFlatCanonicalProduct(canonicalInput),
    },
    "PIM_MAPPED_DRY_RUN",
    { persistedToPim: false, pimWrite: "BLOCKED" }
  );
}

module.exports = {
  engineProductToCanonicalInput,
  toPimCatalogProduct,
  toPimCatalogDetail,
  toProductCatalogPimRow,
  mapProductToPim,
};
