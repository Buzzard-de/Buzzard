const path = require("path");
const suggestions = require("../../lib/pim/isolatedSuggestionRecords");
const forbidden = ["db.js", "productIdentifiers.js", "productDuplicateDetector.js", "productAi.js"];
const hits = Object.keys(require.cache).filter((file) => forbidden.includes(path.basename(file)));
process.stdout.write(`${JSON.stringify({
  flags: suggestions.SAFETY,
  hits,
})}\n`);
