/**
 * Loads only the Phase 10.1 boundary, then reports which forbidden modules
 * entered the require cache. Does not open the catalog.
 */
const path = require("path");
const boundary = require("../../lib/pim/isolatedProductIntelligence");
const forbidden = ["db.js", "productIdentifiers.js", "productDuplicateDetector.js", "productAi.js"];
const hits = Object.keys(require.cache).filter((file) => {
  const base = path.basename(file);
  return forbidden.includes(base);
});
process.stdout.write(`${JSON.stringify({
  isolated: boundary.describeBoundary().isolated,
  hits,
})}\n`);
