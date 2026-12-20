/**
 * G06 final-wave marketplace HTTP plugin.
 * Sandbox only. Real-account calls return EXTERNAL ACCESS REQUIRED.
 * live stays false. published stays false. No marketplace network calls.
 */

const marketplaceHttp = require("../../lib/marketplace-engine/sandbox-http");

function sendResult(res, result, successStatus = 200) {
  const status = result.ok ? successStatus : result.httpStatus || marketplaceHttp.httpStatusForCode(result.code);
  const body = {
    ...result,
    live: false,
    dryRun: true,
    published: false,
    salesEnabled: false,
    stockBuy: "BLOCKED",
    networkCalls: false,
  };
  if (typeof res.status === "function" && typeof res.json === "function") {
    return res.status(status).json(body);
  }
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
  return body;
}

function readMode(req) {
  return req.body?.mode || req.query?.mode || undefined;
}

module.exports = {
  register(app) {
    app.get("/api/final-wave/marketplaces", (_req, res) => {
      return sendResult(res, marketplaceHttp.getMarketplaceHttpOverview());
    });

    app.get("/api/final-wave/marketplaces/status", (_req, res) => {
      return sendResult(res, marketplaceHttp.listMarketplaceHttpStatuses());
    });

    app.post("/api/final-wave/marketplaces/sync", (req, res) => {
      const result = marketplaceHttp.runSandboxSyncAll(req.body?.type || "PRODUCT_SYNC", {
        mode: readMode(req),
        products: req.body?.products,
        prices: req.body?.prices,
        stocks: req.body?.stocks,
      });
      return sendResult(res, result);
    });

    app.get("/api/final-wave/marketplaces/:channel", (req, res) => {
      return sendResult(res, marketplaceHttp.channelStatus(req.params.channel));
    });

    app.get("/api/final-wave/marketplaces/:channel/health", (req, res) => {
      return sendResult(res, marketplaceHttp.healthSandboxHttp(req.params.channel, { mode: req.query?.mode }));
    });

    app.post("/api/final-wave/marketplaces/:channel/mode", (req, res) => {
      return sendResult(res, marketplaceHttp.setMarketplaceHttpMode(req.params.channel, req.body?.mode));
    });

    app.post("/api/final-wave/marketplaces/:channel/products", (req, res) => {
      return sendResult(
        res,
        marketplaceHttp.upsertSandboxProduct(req.params.channel, req.body || {}, { mode: readMode(req) }),
        201
      );
    });

    app.get("/api/final-wave/marketplaces/:channel/products", (req, res) => {
      const status = marketplaceHttp.channelStatus(req.params.channel);
      if (!status.ok) return sendResult(res, status);
      if (status.data.mode === "real-account") {
        return sendResult(res, marketplaceHttp.callRealAccountMarketplace(req.params.channel, "products"));
      }
      return sendResult(
        res,
        marketplaceHttp.ok(
          {
            channel: status.data.channel,
            products: marketplaceHttp.listSandboxProducts(req.params.channel),
            live: false,
            published: false,
          },
          "SANDBOX_PRODUCTS"
        )
      );
    });

    app.post("/api/final-wave/marketplaces/:channel/prices", (req, res) => {
      return sendResult(
        res,
        marketplaceHttp.updateSandboxPrice(req.params.channel, req.body || {}, { mode: readMode(req) })
      );
    });

    app.post("/api/final-wave/marketplaces/:channel/stock", (req, res) => {
      return sendResult(
        res,
        marketplaceHttp.updateSandboxStock(req.params.channel, req.body || {}, { mode: readMode(req) })
      );
    });

    app.get("/api/final-wave/marketplaces/:channel/orders", (req, res) => {
      return sendResult(
        res,
        marketplaceHttp.fetchSandboxOrders(req.params.channel, {}, { mode: req.query?.mode })
      );
    });

    app.post("/api/final-wave/marketplaces/:channel/orders", (req, res) => {
      return sendResult(
        res,
        marketplaceHttp.seedSandboxOrder(req.params.channel, req.body || {}, { mode: readMode(req) }),
        201
      );
    });

    app.post("/api/final-wave/marketplaces/:channel/sync", (req, res) => {
      return sendResult(
        res,
        marketplaceHttp.runSandboxSync(req.params.channel, req.body?.type || "PRODUCT_SYNC", {
          mode: readMode(req),
          product: req.body?.product,
          products: req.body?.products,
          price: req.body?.price,
          prices: req.body?.prices,
          stock: req.body?.stock,
          stocks: req.body?.stocks,
          order: req.body?.order,
        })
      );
    });

    app.post("/api/final-wave/marketplaces/:channel/publish", (req, res) => {
      return sendResult(res, marketplaceHttp.publishMarketplaceHttp(req.params.channel, req.body?.sku));
    });

    app.post("/api/final-wave/marketplaces/:channel/real-account", (req, res) => {
      return sendResult(
        res,
        marketplaceHttp.callRealAccountMarketplace(req.params.channel, req.body?.action || "real-account")
      );
    });

    app.post("/api/final-wave/marketplaces/:channel/credentials", (req, res) => {
      return sendResult(res, marketplaceHttp.purchaseMarketplaceHttpCredentials(req.params.channel));
    });
  },
};
