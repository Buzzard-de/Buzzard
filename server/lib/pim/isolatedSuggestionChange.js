/**
 * Phase 14 change record.
 * Batch 1 refuses a live catalog path.
 * It does not compare a draft and does not create a change record.
 * This file loads the Phase 13 draft only. It does not open a database.
 */
const draft = require("./isolatedSuggestionDraft");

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

module.exports = {
  assertChangeBoundary,
};
