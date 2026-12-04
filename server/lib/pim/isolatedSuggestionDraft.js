/**
 * Phase 13 draft.
 * Batch 1 refuses a live catalog path.
 * It does not copy preview text and does not build a draft row.
 * This file loads the Phase 12 preview only. It does not open a database.
 */
const preview = require("./isolatedSuggestionPreview");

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

module.exports = {
  assertDraftBoundary,
};
