/**
 * Final-wave G04 pricing quote plugin.
 * Dry-run only. live stays false. Marketplace publication stays unpublished.
 */
const path = require("path");

function loadRuntime() {
  const bundled = path.join(__dirname, "..", "..", "lib", "pricing-engine", "finalWaveRuntime.cjs");
  return require(bundled);
}

function collectRequest(req) {
  const query = req.query && typeof req.query === "object" ? req.query : {};
  const body = req.body && typeof req.body === "object" ? req.body : {};
  return { ...query, ...body };
}

function send(res, status, payload) {
  if (typeof res.status === "function") {
    return res.status(status).json(payload);
  }
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(payload));
}

function quoteHandler(req, res) {
  try {
    const runtime = loadRuntime();
    const result = runtime.handleFinalWavePricingQuote(collectRequest(req));
    const status = result.ok ? 200 : result.code === "EXTERNAL ACCESS REQUIRED" ? 409 : 400;
    return send(res, status, result);
  } catch (error) {
    return send(res, 500, {
      ok: false,
      live: false,
      dryRun: true,
      published: false,
      chargeable: false,
      salesEnabled: false,
      stockBuy: "BLOCKED",
      code: "PRICING_QUOTE_FAILED",
      error: error instanceof Error ? error.message : "PRICING_QUOTE_FAILED",
    });
  }
}

module.exports = {
  register(app) {
    app.post("/api/final-wave/pricing/quote", quoteHandler);
    app.get("/api/final-wave/pricing/quote", quoteHandler);
  },
};
