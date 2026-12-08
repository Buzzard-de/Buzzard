"use strict";

const { validateGtin } = require("../../supplier/supplierIdentity");
const { suggestPlacement } = require("../../buzzardNative/core/specialists/categoryEngine");
const { productSchema } = require("../../buzzardNative/core/specialists/seoEngine");
const { createLanguageRegistry } = require("../translation/languages");

const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const PLACEHOLDER = /^(mock|demo|test|n\/a|na|none)$/i;
const locales = createLanguageRegistry();

function text(value) {
  return String(value || "").trim();
}

function copyDraft(draft) {
  return {
    ...draft,
    specs: (draft.specs || []).map((row) => ({ ...row })),
    images: (draft.images || []).map((row) => ({ ...row })),
    variants: (draft.variants || []).map((row) => ({ ...row, attributes: { ...(row.attributes || {}) } })),
    locales: { ...(draft.locales || {}) },
    catalogWrite: false,
    chargeable: false,
    commercialStarted: false,
  };
}

function applyPatch(draft, patch = {}) {
  const next = copyDraft(draft);
  for (const key of ["sku", "title", "description", "brand", "model", "gtin", "categoryId"]) {
    if (patch[key] != null) next[key] = text(patch[key]);
  }
  if (Array.isArray(patch.specs)) {
    next.specs = patch.specs.map((row) => ({ name: text(row.name), value: text(row.value) }));
  }
  if (Array.isArray(patch.images)) {
    next.images = patch.images.map((row) => ({
      alt: text(row.alt),
      mime: text(row.mime).toLowerCase(),
      bytes: Number(row.bytes),
    }));
  }
  if (Array.isArray(patch.variants)) {
    next.variants = patch.variants.map((row) => ({
      sku: text(row.sku),
      gtin: text(row.gtin),
      attributes: row.attributes && typeof row.attributes === "object" ? { ...row.attributes } : {},
    }));
  }
  if (patch.locales && typeof patch.locales === "object") {
    next.locales = { ...next.locales };
    for (const [locale, value] of Object.entries(patch.locales)) next.locales[locale] = text(value);
  }
  next.catalogWrite = false;
  next.chargeable = false;
  next.commercialStarted = false;
  next.status = "DRAFT";
  return next;
}

function emptyDraft() {
  return applyPatch({
    id: "",
    sku: "",
    title: "",
    description: "",
    brand: "",
    model: "",
    gtin: "",
    categoryId: "",
    specs: [],
    images: [],
    variants: [],
    locales: {},
  }, {});
}

function assessProduct(draft) {
  const issues = [];
  if (!draft.sku) issues.push("SKU_REQUIRED");
  if (!draft.title) issues.push("TITLE_REQUIRED");
  if (!draft.description) issues.push("DESCRIPTION_REQUIRED");
  if (!draft.brand || PLACEHOLDER.test(draft.brand)) issues.push("BRAND_REQUIRED");
  if (!draft.model || PLACEHOLDER.test(draft.model)) issues.push("MODEL_REQUIRED");
  const gtin = validateGtin(draft.gtin);
  if (!gtin.ok) issues.push(gtin.code === "missing_gtin" ? "GTIN_REQUIRED" : "GTIN_INVALID");

  for (const spec of draft.specs) {
    if (!spec.name || !spec.value) issues.push("SPEC_INCOMPLETE");
  }
  for (const image of draft.images) {
    if (!image.alt || !IMAGE_TYPES.has(image.mime) || !Number.isInteger(image.bytes) || image.bytes <= 0) {
      issues.push("IMAGE_METADATA_INVALID");
    }
  }

  const placement = suggestPlacement({ actorId: "category_ai", sku: draft.sku, hint: draft.categoryId });
  if (!placement.ok) issues.push(placement.code || "CATEGORY_UNAVAILABLE");
  if (placement.rejectedRetired) issues.push("CATEGORY_RETIRED");
  if (placement.ok && !placement.suggested) issues.push("CATEGORY_UNMATCHED");

  const seenSku = new Set([draft.sku]);
  const seenGtin = new Set(gtin.ok ? [gtin.value] : []);
  for (const variant of draft.variants) {
    if (!variant.sku || seenSku.has(variant.sku)) issues.push("VARIANT_DUPLICATE");
    seenSku.add(variant.sku);
    if (variant.gtin) {
      const variantGtin = validateGtin(variant.gtin);
      if (!variantGtin.ok) issues.push("GTIN_INVALID");
      else if (seenGtin.has(variantGtin.value)) issues.push("VARIANT_GTIN_DUPLICATE");
      else seenGtin.add(variantGtin.value);
    }
    if (!Object.keys(variant.attributes).length) issues.push("VARIANT_ATTRIBUTE_REQUIRED");
  }

  const localeIssues = {};
  for (const [locale, value] of Object.entries(draft.locales)) {
    const checked = locales.inspect(locale, { text: value });
    localeIssues[locale] = checked;
    if (!checked.ok || checked.passed !== true) issues.push(`LOCALE_${locale.toUpperCase()}`);
    if (checked.weak && checked.autoPass !== false) issues.push("WEAK_LOCALE_AUTO_PASS");
  }

  const schema = productSchema({
    sku: draft.sku,
    name: draft.title,
    description: draft.description,
    lang: "de",
  });
  if (!schema.ok) issues.push(schema.code || "SEO_INCOMPLETE");

  const ready = issues.length === 0;
  return {
    ok: ready,
    code: ready ? "PRODUCT_DRAFT_READY" : "PRODUCT_DRAFT_INCOMPLETE",
    draft: {
      ...draft,
      id: draft.id || `draft_${draft.sku || "new"}`,
      gtin: gtin.ok ? gtin.value : draft.gtin,
      categorySuggestion: placement.suggested || null,
      categoryRejected: placement.rejectedRetired || null,
      categoryApplyLive: false,
      seo: schema.jsonLd || null,
      localeChecks: localeIssues,
      catalogWrite: false,
      chargeable: false,
      commercialStarted: false,
      status: "DRAFT",
    },
    issues,
    catalogWrite: false,
    chargeable: false,
    commercialStarted: false,
  };
}

function createProductDraft(input = {}) {
  return assessProduct(applyPatch(emptyDraft(), input));
}

function updateProductDraft(current, patch = {}) {
  if (!current || current.status === "PUBLISHED" || current.catalogWrite === true) {
    return { ok: false, code: "DRAFT_REQUIRED", catalogWrite: false, chargeable: false, commercialStarted: false };
  }
  return assessProduct(applyPatch(current.draft || current, patch));
}

module.exports = { createProductDraft, updateProductDraft, assessProduct };
