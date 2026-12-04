/**
 * Phase 14 change record.
 * Batch 1 refuses a live catalog path.
 * Batch 2 lists stored text differences for one draft.
 * It does not compare a list of drafts.
 * This file loads the Phase 13 draft only. It does not open a database.
 */
const draft = require("./isolatedSuggestionDraft");

const TEXT_FIELDS = Object.freeze(["title", "description", "category", "attributes", "seo"]);
const PROTECTED_FIELDS = Object.freeze([
  "price",
  "stock",
  "ean",
  "gtin",
  "mpn",
  "brand",
  "supplierId",
  "supplierSku",
]);

function assertChangeBoundary(request) {
  const boundary = draft.assertDraftBoundary(request);
  return Object.freeze({
    subphase: "14.1",
    isolated: boundary.isolated,
    compared: false,
    recordCreated: false,
    catalogWrite: false,
    liveCatalogWrites: false,
  });
}

function plainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function storedEqual(left, right) {
  return JSON.stringify(left) === JSON.stringify(right);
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

function invalidDraft(draftResult) {
  const row = draftResult && draftResult.draft;
  return !plainObject(draftResult)
    || draftResult.detached !== true
    || draftResult.applied !== false
    || draftResult.written !== false
    || draftResult.published !== false
    || !plainObject(row);
}

function describeDraftChange(draftResult, product, request) {
  assertChangeBoundary(request);
  if (!plainObject(product)) {
    const error = new Error("Invalid source product");
    error.code = "invalid_source_product";
    throw error;
  }
  if (invalidDraft(draftResult)) {
    const error = new Error("Invalid draft");
    error.code = "invalid_draft";
    throw error;
  }
  const row = draftResult.draft;
  if (product.id !== row.id) {
    const error = new Error("Draft id conflict");
    error.code = "draft_id_mismatch";
    throw error;
  }
  for (const field of PROTECTED_FIELDS) {
    if (!storedEqual(product[field], row[field])) {
      const error = new Error(`Protected field changed: ${field}`);
      error.code = "protected_field_changed";
      error.field = field;
      throw error;
    }
  }
  const changes = [];
  for (const field of TEXT_FIELDS) {
    if (storedEqual(product[field], row[field])) continue;
    changes.push(Object.freeze({
      field,
      before: deepCopy(product[field]),
      after: deepCopy(row[field]),
    }));
  }
  if (changes.length === 0) return null;
  return Object.freeze({
    detached: true,
    applied: false,
    written: false,
    published: false,
    changes: Object.freeze(changes),
  });
}

module.exports = {
  assertChangeBoundary,
  describeDraftChange,
};
