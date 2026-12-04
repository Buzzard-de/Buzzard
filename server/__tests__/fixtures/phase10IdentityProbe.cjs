const path = require("path");
const identity = require("../../lib/pim/isolatedIdentityDecision");
const forbidden = ["db.js", "productIdentifiers.js", "productDuplicateDetector.js", "productAi.js"];
const hits = Object.keys(require.cache).filter((file) => forbidden.includes(path.basename(file)));
process.stdout.write(`${JSON.stringify({
  outcomes: identity.OUTCOMES,
  hits,
})}\n`);
