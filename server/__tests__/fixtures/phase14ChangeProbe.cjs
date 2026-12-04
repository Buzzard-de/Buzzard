const path = require("path");
const change = require("../../lib/pim/isolatedSuggestionChange");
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
];
const hits = Object.keys(require.cache).filter((file) => forbidden.includes(path.basename(file)));
const boundary = change.assertChangeBoundary({});
process.stdout.write(`${JSON.stringify({
  subphase: boundary.subphase,
  compared: boundary.compared,
  recordCreated: boundary.recordCreated,
  hits,
})}\n`);
