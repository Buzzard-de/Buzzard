/**
 * Phase 12 preview.
 * Batch 1 refuses a live catalog path.
 * It does not copy suggestion text and does not compose reviews.
 * This file loads the Phase 11 projection only. It does not open a database.
 */
const projection = require("./isolatedSuggestionProjection");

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

module.exports = {
  assertPreviewBoundary,
};
