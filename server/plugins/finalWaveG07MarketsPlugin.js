/**
 * Final-wave market HTTP plugin.
 * Dry-run only. VAT, customs, and sanctions stay unverified.
 */
const runtime = require("../../lib/market-engine/finalWaveRuntime");
const { envelope, fail } = require("../lib/finalWave/envelope");

function send(res, result, okStatus = 200) {
  const status = result && result.ok ? okStatus : result && result.code === "UNKNOWN_MARKET" ? 404 : 400;
  const body = envelope(Boolean(result && result.ok), {
    ...(result || fail("MARKET_ENGINE_ERROR")),
    live: false,
    dryRun: true,
    vatVerified: false,
    chargeable: false,
    customsVerified: false,
    sanctionsVerified: false,
    productionApproved: false,
  });
  if (typeof res.status === "function") {
    return res.status(status).json(body);
  }
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(body));
}

module.exports = {
  register(app) {
    app.get("/api/final-wave/markets", (req, res) => {
      send(res, runtime.coverage());
    });

    app.get("/api/final-wave/markets/vat-sources", (req, res) => {
      const rows = runtime.coverage().data.markets.map((row) => runtime.resolveVat(row.countryCode));
      send(
        res,
        envelope(true, {
          code: "VAT_SOURCES_UNVERIFIED",
          data: {
            markets: rows.length,
            vatVerifiedCount: 0,
            chargeableCount: 0,
            officialSource: false,
            productionApproved: false,
            sources: rows,
          },
        })
      );
    });

    app.post("/api/final-wave/markets/customs", (req, res) => {
      send(res, runtime.bridgeCustoms(req.body || {}));
    });

    app.post("/api/final-wave/markets/sanctions", (req, res) => {
      send(res, runtime.screenSanctions(req.body || {}));
    });

    app.post("/api/final-wave/markets/convert", (req, res) => {
      const body = req.body || {};
      send(res, runtime.convertCurrency(body.amount, body.fromCurrency, body.toCurrency));
    });

    app.post("/api/final-wave/markets/persist", (req, res) => {
      const filePath = (req.body && req.body.path) || runtime.DEFAULT_STORE;
      send(res, runtime.persistCoverage(filePath));
    });

    app.get("/api/final-wave/markets/:code", (req, res) => {
      send(res, runtime.marketDetail(req.params.code));
    });

    app.get("/api/final-wave/markets/:code/vat", (req, res) => {
      const vat = runtime.resolveVat(req.params.code);
      if (vat.source === "NONE") {
        return send(res, fail("UNKNOWN_VAT_SOURCE", { error: "No local VAT source", data: vat }));
      }
      send(res, envelope(true, { code: vat.sourceConflict ? "LOCAL_SOURCE_CONFLICT" : "VAT_SOURCE_UNVERIFIED", data: vat }));
    });

    app.get("/api/final-wave/markets/:code/shipping", (req, res) => {
      send(res, runtime.shippingRule(req.params.code, (req.query && req.query.sellerCountry) || "DE"));
    });

    app.get("/api/final-wave/markets/:code/currency", (req, res) => {
      send(res, runtime.currencyProfile(req.params.code));
    });

    app.get("/api/final-wave/markets/:code/trade-rules", (req, res) => {
      send(res, runtime.tradeRules((req.query && req.query.originCountry) || "DE", req.params.code));
    });

    app.get("/api/final-wave/markets/:code/marketplace-eligibility", (req, res) => {
      send(res, runtime.marketplaceEligibility(req.params.code));
    });
  },
};
