const path = require("path");
const review = require("../../lib/pim/isolatedSuggestionReview");
const forbidden = ["db.js", "productIdentifiers.js", "productDuplicateDetector.js", "productAi.js"];
const hits = Object.keys(require.cache).filter((file) => forbidden.includes(path.basename(file)));
process.stdout.write(`${JSON.stringify({
  states: review.REVIEW_STATES,
  hits,
})}\n`);
