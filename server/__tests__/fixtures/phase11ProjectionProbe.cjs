const path = require("path");
const projection = require("../../lib/pim/isolatedSuggestionProjection");
const forbidden = ["db.js", "productIdentifiers.js", "productDuplicateDetector.js", "productAi.js", "productCore.js"];
const hits = Object.keys(require.cache).filter((file) => forbidden.includes(path.basename(file)));
const boundary = projection.assertProjectionBoundary({});
process.stdout.write(`${JSON.stringify({
  subphase: boundary.subphase,
  textCopied: boundary.textCopied,
  hits,
})}\n`);
