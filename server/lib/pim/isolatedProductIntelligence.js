/**
 * Phase 10.1 safety boundary.
 * This file loads no other module. It does not load the live catalog,
 * identifier checks, the duplicate detector, or the review queue.
 * The six names match productAiFoundation.AI_CAPABILITIES. Later batches
 * decide what a suggestion contains. This batch does not.
 */
const AI_CAPABILITIES = Object.freeze([
  "title_generation",
  "description_generation",
  "attribute_extraction",
  "category_suggestion",
  "duplicate_detection",
  "seo_suggestion",
]);

const FORBIDDEN_LOADS = Object.freeze([
  "server/lib/db.js",
  "productIdentifiers.js",
  "productDuplicateDetector.js",
  "productAi.enqueueReview",
]);

function describeBoundary() {
  return {
    subphase: "10.1",
    isolated: true,
    liveCatalogWrites: false,
    reviewQueueWrites: false,
    modelCalls: false,
    orchestratorCalls: false,
    supplierConnections: false,
    salesChange: false,
    forbiddenLoads: FORBIDDEN_LOADS,
    capabilities: AI_CAPABILITIES,
  };
}

module.exports = {
  AI_CAPABILITIES,
  FORBIDDEN_LOADS,
  describeBoundary,
};
