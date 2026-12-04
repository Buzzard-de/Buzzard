/**
 * Phase 12 preview.
 * Batch 1 refuses a live catalog path.
 * Batch 2 copies one approved suggestion field onto a new in-memory preview.
 * Batch 3 composes several reviews in caller order and refuses a field conflict.
 * This file loads the Phase 11 projection only. It does not open a database.
 */
const projection = require("./isolatedSuggestionProjection");

const TEXT_FIELDS = Object.freeze(["title", "description", "category", "attributes", "seo"]);

function assertPreviewBoundary(request) {
  const boundary = projection.assertProjectionBoundary(request);
  return Object.freeze({
    subphase: "12.1",
    isolated: boundary.isolated,
    textCopied: false,
    previewWritten: false,
    catalogWrite: false,
    liveCatalogWrites: false,
  });
}

function detachedCopy(value) {
  if (Array.isArray(value)) return Object.freeze(value.map((item) => detachedCopy(item)));
  if (value && typeof value === "object") {
    const copy = {};
    for (const key of Object.keys(value)) copy[key] = detachedCopy(value[key]);
    return Object.freeze(copy);
  }
  return value;
}

function sourceText(product) {
  const preview = {};
  if (!product || typeof product !== "object") return preview;
  if (Object.prototype.hasOwnProperty.call(product, "id")) preview.id = product.id;
  for (const key of TEXT_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(product, key)) preview[key] = detachedCopy(product[key]);
  }
  return preview;
}

function previewApprovedText(review, product, request) {
  const projected = projection.projectApprovedText(review, product, request);
  const preview = sourceText(product);
  const overlay = projected.projected;
  const fields = overlay && typeof overlay === "object" ? Object.keys(overlay) : [];
  if (fields.length === 1 && TEXT_FIELDS.includes(fields[0])) {
    preview[fields[0]] = overlay[fields[0]];
  }
  return Object.freeze({
    detached: true,
    applied: false,
    written: false,
    suggestionId: projected.suggestionId,
    preview: Object.freeze(preview),
  });
}

function sameProjectedValue(left, right) {
  return JSON.stringify(left) === JSON.stringify(right);
}

function projectedField(review, product, request) {
  const projected = projection.projectApprovedText(review, product, request);
  const overlay = projected.projected;
  const fields = overlay && typeof overlay === "object" ? Object.keys(overlay) : [];
  if (fields.length !== 1 || !TEXT_FIELDS.includes(fields[0])) return null;
  return { field: fields[0], value: overlay[fields[0]] };
}

function previewApprovedTexts(reviews, product, request) {
  projection.assertProjectionBoundary(request);
  const list = Array.isArray(reviews) ? reviews : [];
  const seen = {};
  for (const review of list) {
    const overlay = projectedField(review, product, request);
    if (!overlay) continue;
    if (Object.prototype.hasOwnProperty.call(seen, overlay.field)) {
      if (!sameProjectedValue(seen[overlay.field], overlay.value)) {
        const error = new Error(`Preview field conflict: ${overlay.field}`);
        error.code = "preview_field_conflict";
        error.field = overlay.field;
        throw error;
      }
      continue;
    }
    seen[overlay.field] = overlay.value;
  }
  const preview = sourceText(product);
  for (const field of Object.keys(seen)) preview[field] = seen[field];
  return Object.freeze({
    detached: true,
    applied: false,
    written: false,
    preview: Object.freeze(preview),
  });
}

module.exports = {
  assertPreviewBoundary,
  previewApprovedText,
  previewApprovedTexts,
};
