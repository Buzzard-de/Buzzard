const path = require("path");
const explanation = require("../../lib/pim/isolatedSuggestionExplanation");
const forbidden = [
  "db.js",
  "productCore.js",
  "productCatalogPublish.js",
  "productStagingService.js",
  "importPipeline.js",
  "pimCatalog.js",
  "productCatalogPim.js",
  "productStore.js",
  "productIdentifiers.js",
  "productDuplicateDetector.js",
  "productAi.js",
  "isolatedOfferSchema.js",
  "sandboxPimOfferFlow.js",
  "sandboxIntegrationHarness.js",
  "better-sqlite3.js",
  "isolatedSuggestionReview.js",
];
const hits = Object.keys(require.cache).filter((file) => forbidden.includes(path.basename(file)));
const boundary = explanation.assertExplanationBoundary({});
process.stdout.write(`${JSON.stringify({
  subphase: boundary.subphase,
  explained: boundary.explained,
  recordCreated: boundary.recordCreated,
  catalogWrite: boundary.catalogWrite,
  hits,
})}\n`);
