/**
 * Phase 13 draft.
 * Batch 1 refuses a live catalog path.
 * Batch 2 copies one Phase 12 preview onto a new product draft.
 * It does not place that draft into a caller list.
 * This file loads the Phase 12 preview only. It does not open a database.
 */
const preview = require("./isolatedSuggestionPreview");

const TEXT_FIELDS = Object.freeze(["title", "description", "category", "attributes", "seo"]);

function assertDraftBoundary(request) {
  const boundary = preview.assertPreviewBoundary(request);
  return Object.freeze({
    subphase: "13.1",
    isolated: boundary.isolated,
    textCopied: false,
    draftWritten: false,
    catalogWrite: false,
    liveCatalogWrites: false,
  });
}

function plainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function deepCopy(value) {
  if (Array.isArray(value)) return value.map((item) => deepCopy(item));
  if (plainObject(value)) {
    const copy = {};
    for (const key of Object.keys(value)) copy[key] = deepCopy(value[key]);
    return copy;
  }
  return value;
}

function deepFreeze(value) {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const key of Object.keys(value)) deepFreeze(value[key]);
  }
  return value;
}

function invalidPreview(previewResult) {
  const body = previewResult && previewResult.preview;
  return !plainObject(previewResult)
    || previewResult.detached !== true
    || previewResult.applied !== false
    || previewResult.written !== false
    || !plainObject(body);
}

function draftFromPreview(previewResult, product, request) {
  assertDraftBoundary(request);
  if (!plainObject(product)) {
    const error = new Error("Invalid source product");
    error.code = "invalid_source_product";
    throw error;
  }
  if (invalidPreview(previewResult)) {
    const error = new Error("Invalid preview");
    error.code = "invalid_preview";
    throw error;
  }
  const body = previewResult.preview;
  if (Object.prototype.hasOwnProperty.call(body, "id") && body.id !== product.id) {
    const error = new Error("Preview id conflict");
    error.code = "preview_id_mismatch";
    throw error;
  }
  const draft = deepCopy(product);
  for (const field of TEXT_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(body, field)) draft[field] = deepCopy(body[field]);
  }
  return Object.freeze({
    detached: true,
    applied: false,
    written: false,
    published: false,
    draft: deepFreeze(draft),
  });
}

module.exports = {
  assertDraftBoundary,
  draftFromPreview,
};
