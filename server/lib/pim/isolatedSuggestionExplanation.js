/**
 * Phase 15 change explanation.
 * Batch 1 refuses a live catalog path.
 * Batch 2 explains one stored text field from one approved review.
 * Batch 3 explains every listed field and refuses an omitted approval.
 * It does not compare a product array.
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

function fieldProjections(product, reviews, request) {
  const byField = new Map();
  for (const review of reviews) {
    if (plainObject(review) && review.productId != null && review.productId !== product.id) {
      throw fail("Review product conflict", "review_product_conflict");
    }
    const projected = projection.projectApprovedText(review, product, request);
    const overlay = projected.projected;
    const names = overlay && typeof overlay === "object" ? Object.keys(overlay) : [];
    if (names.length !== 1 || !TEXT_FIELDS.includes(names[0])) continue;
    const name = names[0];
    if (byField.has(name)) throw fail(`Two approved values: ${name}`, "two_approved_values");
    byField.set(name, overlay[name]);
  }
  return byField;
}

function missingApprovedText(product, byField, listed) {
  for (const name of TEXT_FIELDS) {
    if (!byField.has(name)) continue;
    if (storedEqual(byField.get(name), product[name])) continue;
    if (!listed.has(name)) {
      throw fail("Approved text is missing from the record", "approved_text_missing");
    }
  }
}

function explainChange(record, product, reviews, request) {
  assertExplanationBoundary(request);
  if (!plainObject(product) || !hasId(product)) {
    throw fail("Invalid source product", "invalid_source_product");
  }
  if (!Array.isArray(reviews)) throw fail("Invalid reviews", "invalid_reviews");
  const byField = fieldProjections(product, reviews, request);
  if (record === null) {
    missingApprovedText(product, byField, new Set());
    return null;
  }
  if (!plainObject(record)
    || record.detached !== true
    || record.applied !== false
    || record.written !== false
    || record.published !== false
    || !Array.isArray(record.changes)) {
    throw fail("Invalid change record", "invalid_change_record");
  }
  const listRecord = Object.prototype.hasOwnProperty.call(record, "index");
  if (listRecord) {
    if (!Number.isInteger(record.index) || record.index < 0) {
      throw fail("Invalid change record", "invalid_change_record");
    }
    if (record.id !== product.id) throw fail("Product id conflict", "product_id_mismatch");
  } else if (Object.prototype.hasOwnProperty.call(record, "id") && record.id !== product.id) {
    throw fail("Product id conflict", "product_id_mismatch");
  }
  const explained = [];
  const listed = new Set();
  for (const entry of record.changes) {
    const one = explainFieldChange({
      detached: true,
      applied: false,
      written: false,
      published: false,
      changes: [entry],
    }, product, reviews, request);
    if (listed.has(one.field)) throw fail("Invalid change record", "invalid_change_record");
    listed.add(one.field);
    explained.push(Object.freeze({
      field: one.field,
      suggestionId: one.suggestionId,
      before: one.before,
      after: one.after,
    }));
  }
  missingApprovedText(product, byField, listed);
  if (explained.length === 0) throw fail("Invalid change record", "invalid_change_record");
  const result = {
    detached: true,
    applied: false,
    written: false,
    published: false,
    id: product.id,
    fields: Object.freeze(explained),
  };
  if (listRecord) result.index = record.index;
  return Object.freeze(result);
}

module.exports = {
  assertExplanationBoundary,
  explainFieldChange,
  explainChange,
};
