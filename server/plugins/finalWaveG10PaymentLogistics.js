/**
 * Final-wave G10 HTTP plugin. Dry-run payment and logistics only.
 * live stays false. No real payment, refund, or shipping label.
 */

const facade = require("../lib/commerce/providers/paymentLogisticsFacade");

function send(res, result, status) {
  const body = {
    salesEnabled: false,
    stockBuy: "BLOCKED",
    live: false,
    dryRun: true,
    realMoneyMovement: false,
    labelPurchased: false,
    ...(result || {}),
    live: false,
    dryRun: true,
    realMoneyMovement: false,
  };
  if (body.labelPurchased !== false) body.labelPurchased = false;
  const code =
    status ||
    (body.ok === true
      ? 200
      : body.code === "EXTERNAL_ACCESS_REQUIRED"
        ? 503
        : body.code === "PAYMENT_NOT_FOUND" || body.code === "ORDER_TRACKING_NOT_FOUND" || body.code === "REFUND_NOT_FOUND"
          ? 404
          : 409);
  if (typeof res.status === "function") return res.status(code).json(body);
  res.statusCode = code;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(body));
  return body;
}

function payload(req) {
  return { ...(req.query || {}), ...(req.body || {}), ...(req.params || {}) };
}

module.exports = {
  register(app) {
    app.get("/api/final-wave/payment-logistics", (_req, res) => {
      send(res, facade.diagnostics());
    });

    app.get("/api/final-wave/payment-logistics/status", (_req, res) => {
      send(res, facade.diagnostics());
    });

    app.post("/api/final-wave/payment-logistics/paypal/create", async (req, res) => {
      send(res, await facade.paypalAdapter.createOrder(payload(req), {}));
    });

    app.post("/api/final-wave/payment-logistics/deutsche-bank/transfer", (req, res) => {
      send(res, facade.deutscheBankAdapter.initiateTransfer(payload(req)));
    });

    app.post("/api/final-wave/payment-logistics/sepa/prepare", (req, res) => {
      send(res, facade.sepaAdapter.prepareCreditTransfer(payload(req)));
    });

    app.get("/api/final-wave/payment-logistics/payments/:paymentId", (req, res) => {
      send(res, facade.paymentStatus.getPaymentStatus({ paymentId: req.params.paymentId }));
    });

    app.get("/api/final-wave/payment-logistics/payments", (req, res) => {
      send(res, facade.paymentStatus.getPaymentStatus(payload(req)));
    });

    app.post("/api/final-wave/payment-logistics/payments/verify", (req, res) => {
      const input = payload(req);
      if (input.provider) send(res, facade.paymentVerification.verifyProvider(input));
      else send(res, facade.paymentVerification.verifyLocal(input));
    });

    app.post("/api/final-wave/payment-logistics/refunds", (req, res) => {
      send(res, facade.refundIntegration.issueRefund(payload(req)));
    });

    app.get("/api/final-wave/payment-logistics/refunds/:refundId", (req, res) => {
      send(res, facade.refundIntegration.getRefund(req.params.refundId));
    });

    app.get("/api/final-wave/payment-logistics/audit", (req, res) => {
      send(res, facade.paymentAudit.list(payload(req)));
    });

    app.get("/api/final-wave/payment-logistics/carriers", (_req, res) => {
      send(res, facade.carrierOperations.listSupportedCarriers());
    });

    app.post("/api/final-wave/payment-logistics/quotes", (req, res) => {
      send(res, facade.carrierOperations.quote(payload(req)));
    });

    app.post("/api/final-wave/payment-logistics/shipments", (req, res) => {
      send(res, facade.carrierOperations.createShipmentDryRun(payload(req)));
    });

    app.get("/api/final-wave/payment-logistics/shipments/track", (req, res) => {
      send(res, facade.carrierOperations.track(payload(req)));
    });

    app.post("/api/final-wave/payment-logistics/labels", (req, res) => {
      send(res, facade.carrierOperations.generateLabel(payload(req)));
    });

    app.post("/api/final-wave/payment-logistics/returns", (req, res) => {
      send(res, facade.returnShipping.createReturnShipment(payload(req)));
    });

    app.post("/api/final-wave/payment-logistics/returns/labels", (req, res) => {
      send(res, facade.returnShipping.generateReturnLabel(payload(req)));
    });

    app.get("/api/final-wave/payment-logistics/returns/track", (req, res) => {
      send(res, facade.returnShipping.trackReturn(payload(req)));
    });

    app.get("/api/final-wave/payment-logistics/orders/:orderId/tracking", (req, res) => {
      send(res, facade.orderTracking.trackOrder({ orderId: req.params.orderId }));
    });
  },
};
