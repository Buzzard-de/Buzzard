/**
 * Dry-run return shipping. Return labels are never purchased.
 */

const { envelope, fail } = require("../commerce/providers/contractEnvelope");
const carrierOperations = require("./carrierOperations");

const returns = new Map();

function resetStore() {
  returns.clear();
}

function createReturnShipment(input = {}) {
  const orderId = String(input.orderId || "").trim();
  if (!orderId) return fail("ORDER_REQUIRED");
  const created = carrierOperations.createShipmentDryRun({
    ...input,
    orderId,
    returnShipment: true,
    carrierId: input.carrierId || input.carrier || "dhl",
  });
  if (!created.ok) return created;
  const returnId = `ret_${created.shipment.shipmentId}`;
  const row = {
    returnId,
    orderId,
    carrierId: created.shipment.carrierId,
    trackingNumber: created.trackingNumber,
    status: "RETURN_CREATED",
    returnShipment: true,
    labelPurchased: false,
    live: false,
    dryRun: true,
  };
  returns.set(returnId, row);
  return envelope({
    ok: true,
    returnShipment: row,
    trackingNumber: created.trackingNumber,
    labelPurchased: false,
    shipmentCreated: false,
    code: created.code,
    externalAccessRequired: created.externalAccessRequired === true,
  });
}

function generateReturnLabel(input = {}) {
  const refused = carrierOperations.generateLabel(input);
  return {
    ...refused,
    returnLabel: true,
    labelPurchased: false,
    note: "Return labels are refused. No carrier purchase.",
  };
}

function trackReturn(input = {}) {
  const returnId = String(input.returnId || "").trim();
  const row = returnId ? returns.get(returnId) : null;
  const trackingNumber = input.trackingNumber || row?.trackingNumber;
  const carrierId = input.carrierId || row?.carrierId || "dhl";
  if (!trackingNumber) return fail("TRACKING_NUMBER_REQUIRED", { events: [] });
  const tracked = carrierOperations.track({ carrierId, trackingNumber });
  return {
    ...tracked,
    returnId: row ? row.returnId : returnId || null,
    returnShipment: true,
    labelPurchased: false,
  };
}

function getReturn(returnId) {
  const row = returns.get(String(returnId || ""));
  if (!row) return fail("RETURN_NOT_FOUND");
  return envelope({ ok: true, returnShipment: { ...row, labelPurchased: false } });
}

module.exports = {
  resetStore,
  createReturnShipment,
  generateReturnLabel,
  trackReturn,
  getReturn,
};
