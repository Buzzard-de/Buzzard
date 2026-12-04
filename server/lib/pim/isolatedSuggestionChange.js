/**
 * Phase 14 change record.
 * Batch 1 refuses a live catalog path.
 * Batch 2 lists stored text differences for one draft.
 * Batch 3 lists stored text differences for one row in two arrays.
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

function listError(message, code) {
  const error = new Error(message);
  error.code = code;
  return error;
}

function hasId(row) {
  const id = row.id;
  return (typeof id === "string" && id !== "") || typeof id === "number";
}

function hasDuplicate(ids) {
  const seen = new Set();
  for (const id of ids) {
    if (seen.has(id)) return true;
    seen.add(id);
  }
  return false;
}

function describeListChange(sourceList, draftList, request) {
  assertChangeBoundary(request);
  if (!Array.isArray(sourceList) || !Array.isArray(draftList)) {
    throw listError("Invalid list", "invalid_list");
  }
  if (sourceList.length !== draftList.length) {
    throw listError("List length mismatch", "list_length_mismatch");
  }
  const sourceIds = [];
  const draftIds = [];
  for (let index = 0; index < sourceList.length; index += 1) {
    const sourceRow = sourceList[index];
    const draftRow = draftList[index];
    if (!plainObject(sourceRow) || !plainObject(draftRow)) {
      throw listError("Invalid list", "invalid_list");
    }
    if (!hasId(sourceRow) || !hasId(draftRow)) {
      throw listError("Missing id", "missing_id");
    }
    sourceIds.push(sourceRow.id);
    draftIds.push(draftRow.id);
  }
  if (hasDuplicate(sourceIds) || hasDuplicate(draftIds)) {
    throw listError("Duplicate id", "duplicate_id");
  }
  for (let index = 0; index < sourceIds.length; index += 1) {
    if (sourceIds[index] !== draftIds[index]) {
      throw listError("Reordered id", "reordered_id");
    }
  }
  const changed = [];
  for (let index = 0; index < sourceList.length; index += 1) {
    const record = describeDraftChange({
      detached: true,
      applied: false,
      written: false,
      published: false,
      draft: draftList[index],
    }, sourceList[index], request);
    if (record !== null) {
      changed.push({
        index,
        id: sourceList[index].id,
        changes: record.changes,
      });
    }
  }
  if (changed.length === 0) return null;
  if (changed.length > 1) {
    throw listError("Multiple rows changed", "multiple_rows_changed");
  }
  const only = changed[0];
  return Object.freeze({
    detached: true,
    applied: false,
    written: false,
    published: false,
    id: only.id,
    index: only.index,
    changes: only.changes,
  });
}

module.exports = {
  assertChangeBoundary,
  describeDraftChange,
  describeListChange,
};
