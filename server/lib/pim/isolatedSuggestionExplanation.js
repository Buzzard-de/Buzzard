/**
 * Phase 15 change explanation.
 * Batch 1 refuses a live catalog path.
 * It does not read a review and it does not explain a field.
 * This file loads the Phase 14 change record only. It does not open a database.
 */
const change = require("./isolatedSuggestionChange");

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

module.exports = {
  assertExplanationBoundary,
};
