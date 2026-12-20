/**
 * Final-wave Group 03 inventory HTTP plugin.
 * Isolated SQLite only. live stays false. STOCK_BUY stays BLOCKED.
 */
const inventory = require("../../lib/inventory-engine/persistentInventory");
const { envelope, fail } = require("../lib/finalWave/envelope");

function send(res, result, status) {
  const body = {
    ...result,
    live: false,
    dryRun: true,
    stockBuy: "BLOCKED",
    purchased: false,
  };
  const code = status || (body.ok ? 200 : body.code === "STOCK_RECORD_NOT_FOUND" || body.code === "RESERVATION_NOT_FOUND" ? 404 : 400);
  if (typeof res.status === "function") {
    res.status(code).json(body);
    return;
  }
  res.statusCode = code;
  res.json(body);
}

function queryOf(req) {
  return req.query || {};
}

function bodyOf(req) {
  return req.body || {};
}

module.exports = {
  register(app) {
    app.get("/api/final-wave/inventory", (req, res) => {
      send(res, inventory.getInventorySafetyState());
    });

    app.get("/api/final-wave/inventory/availability", (req, res) => {
      const query = queryOf(req);
      send(
        res,
        inventory.getStockAvailability({
          productId: query.productId,
          sku: query.sku,
          ean: query.ean,
          supplierId: query.supplierId,
          supplierOfferId: query.supplierOfferId,
          quantity: query.quantity != null ? Number(query.quantity) : undefined,
        })
      );
    });

    app.post("/api/final-wave/inventory/availability", (req, res) => {
      send(res, inventory.getStockAvailability(bodyOf(req)));
    });

    app.post("/api/final-wave/inventory/reserve", (req, res) => {
      const body = bodyOf(req);
      send(
        res,
        inventory.reserveStock({
          productId: body.productId,
          supplierId: body.supplierId,
          supplierOfferId: body.supplierOfferId,
          sku: body.sku,
          ean: body.ean,
          quantity: body.quantity,
          orderId: body.orderId,
        })
      );
    });

    app.post("/api/final-wave/inventory/release", (req, res) => {
      const body = bodyOf(req);
      send(res, inventory.releaseStock(body.reservationId));
    });

    app.get("/api/final-wave/inventory/consistency", (req, res) => {
      const query = queryOf(req);
      send(res, inventory.checkStockConsistency({ productId: query.productId, supplierId: query.supplierId }));
    });

    app.post("/api/final-wave/inventory/consistency/repair", (req, res) => {
      const body = bodyOf(req);
      send(res, inventory.repairStockConsistency({ productId: body.productId, supplierId: body.supplierId }));
    });

    app.get("/api/final-wave/inventory/monitoring", (req, res) => {
      const query = queryOf(req);
      send(
        res,
        inventory.getInventoryMonitoringSnapshot({ productId: query.productId, supplierId: query.supplierId })
      );
    });

    app.get("/api/final-wave/inventory/anomaly", (req, res) => {
      const query = queryOf(req);
      send(res, inventory.detectInventoryAnomalies({ productId: query.productId, supplierId: query.supplierId }));
    });

    app.post("/api/final-wave/inventory/sync", (req, res) => {
      send(res, inventory.syncSupplierStockLocal(bodyOf(req)));
    });

    app.get("/api/final-wave/inventory/ledger", (req, res) => {
      const query = queryOf(req);
      send(
        res,
        inventory.listStockLedger({
          productId: query.productId,
          orderId: query.orderId,
          changeType: query.changeType,
          limit: query.limit,
        })
      );
    });

    app.get("/api/final-wave/inventory/links", (req, res) => {
      const query = queryOf(req);
      send(
        res,
        inventory.listIdentityLinks({
          productId: query.productId,
          orderId: query.orderId,
          sku: query.sku,
          linkType: query.linkType,
        })
      );
    });

    app.post("/api/final-wave/inventory/stock-buy", (req, res) => {
      send(res, inventory.requestStockBuy(bodyOf(req)), 403);
    });

    app.get("/api/final-wave/inventory/stock-buy", (req, res) => {
      send(res, inventory.requestStockBuy(), 403);
    });
  },
  envelope,
  fail,
};
