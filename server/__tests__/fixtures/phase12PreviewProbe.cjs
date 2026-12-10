const path = require("path");
const preview = require("../../lib/pim/isolatedSuggestionPreview");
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
const boundary = preview.assertPreviewBoundary({});
process.stdout.write(`${JSON.stringify({
  subphase: boundary.subphase,
  textCopied: boundary.textCopied,
  previewWritten: boundary.previewWritten,
  hits,
})}\n`);
