/**
 * Dry-run order tracking. Combines local payment, shipment, and return records.
 * Live carrier or payment HTTP is never called.
 */

const { envelope, fail } = require("../commerce/providers/contractEnvelope");
const paymentStatus = require("../commerce/providers/paymentStatus");
const carrierOperations = require("./carrierOperations");
const returnShipping = require("./returnShipping");

function trackOrder(input = {}) {
  const orderId = String(input.orderId || "").trim();
  if (!orderId) return fail("ORDER_REQUIRED");

  const payment = paymentStatus.getPaymentStatus({ orderId });
  const shipments = carrierOperations.listByOrder(orderId);
  const returns = returnShipping.listByOrder(orderId);

  if (!payment.ok && shipments.length === 0 && returns.length === 0) {
    return fail("ORDER_TRACKING_NOT_FOUND", {
      orderId,
      payment: null,
      shipments: [],
      returns: [],
      delivered: false,
      paid: false,
    });
  }

  const latestShipment = shipments[shipments.length - 1] || null;
  return envelope({
    ok: true,
    orderId,
    payment: payment.ok ? payment.payment : null,
    paymentState: payment.ok ? payment.state : null,
    paid: false,
    captured: false,
    shipments,
    returns,
    status: latestShipment ? latestShipment.status : payment.ok ? payment.state : "UNKNOWN",
    delivered: latestShipment ? latestShipment.status === "DELIVERED" : false,
    liveTracking: false,
    source: "LOCAL_DRY_RUN",
    labelPurchased: false,
    note: "Order tracking uses isolated local dry-run records only.",
  });
}

module.exports = {
  trackOrder,
};
