/**
 * Phase 15 change explanation.
 * Batch 1 refuses a live catalog path.
 * Batch 2 explains one stored text field from one approved review.
 * It does not explain a list of fields.
 * This file loads the Phase 14 change record and the Phase 11 projection.
 * It does not open a database.
 */
const change = require("./isolatedSuggestionChange");
const projection = require("./isolatedSuggestionProjection");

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

function assertExplanationBoundary(request) {
  const boundary = change.assertChangeBoundary(request);
  return Object.freeze({
    subphase: "15.1",
    isolated: boundary.isolated,
    explained: false,
    recordCreated: false,
    catalogWrite: false,
    liveCatalogWrites: false,
  });
}

function fail(message, code) {
  const error = new Error(message);
  error.code = code;
  return error;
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

function hasId(row) {
  const id = row.id;
  return (typeof id === "string" && id !== "") || typeof id === "number";
}

function explainFieldChange(record, product, reviews, request) {
  assertExplanationBoundary(request);
  if (!plainObject(product) || !hasId(product)) {
    throw fail("Invalid source product", "invalid_source_product");
  }
  const entry = record && Array.isArray(record.changes) ? record.changes[0] : null;
  if (!plainObject(record)
    || record.detached !== true
    || record.applied !== false
    || record.written !== false
    || record.published !== false
    || Object.prototype.hasOwnProperty.call(record, "index")
    || !Array.isArray(record.changes)
    || record.changes.length !== 1
    || !plainObject(entry)) {
    throw fail("Invalid change record", "invalid_change_record");
  }
  if (Object.prototype.hasOwnProperty.call(record, "id") && record.id !== product.id) {
    throw fail("Product id conflict", "product_id_mismatch");
  }
  const field = entry.field;
  if (PROTECTED_FIELDS.includes(field)) {
    throw fail(`Protected field is not explained: ${field}`, "protected_field");
  }
  if (!TEXT_FIELDS.includes(field)) {
    throw fail("Invalid change record", "invalid_change_record");
  }
  if (!storedEqual(entry.before, product[field])) {
    throw fail("Stored value does not match", "stored_value_mismatch");
  }
  if (!Array.isArray(reviews)) {
    throw fail("Invalid reviews", "invalid_reviews");
  }
  const matches = [];
  const values = [];
  for (const review of reviews) {
    if (plainObject(review) && review.productId != null && review.productId !== product.id) {
      throw fail("Review product conflict", "review_product_conflict");
    }
    const projected = projection.projectApprovedText(review, product, request);
    const overlay = projected.projected;
    const fields = overlay && typeof overlay === "object" ? Object.keys(overlay) : [];
    if (fields.length !== 1 || fields[0] !== field) continue;
    const value = overlay[field];
    if (!values.some((item) => storedEqual(item, value))) values.push(value);
    matches.push({ suggestionId: projected.suggestionId, value });
  }
  if (values.length > 1) {
    throw fail(`Two approved values: ${field}`, "two_approved_values");
  }
  const fitting = matches.filter((item) => storedEqual(item.value, entry.after));
  if (fitting.length === 0) {
    throw fail("Approved text does not match", "approved_text_mismatch");
  }
  if (fitting.length > 1) {
    throw fail(`Two approved values: ${field}`, "two_approved_values");
  }
  return Object.freeze({
    detached: true,
    applied: false,
    written: false,
    published: false,
    id: product.id,
    field,
    suggestionId: fitting[0].suggestionId,
    before: deepCopy(product[field]),
    after: deepCopy(fitting[0].value),
  });
}

module.exports = {
  assertExplanationBoundary,
  explainFieldChange,
};
