/**
 * Dry-run return shipping. Return labels are never purchased.
 * Return records persist in the isolated G10 store.
 */

const { envelope, fail } = require("../commerce/providers/contractEnvelope");
const isolated = require("../commerce/providers/paylogIsolatedStore");
const paymentAudit = require("../commerce/providers/paymentAudit");
const carrierOperations = require("./carrierOperations");

const returns = new Map();

function persistReturn(row) {
  isolated
    .getDb()
    .prepare(
      `INSERT INTO returns (return_id, order_id, carrier_id, tracking_number, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(return_id) DO UPDATE SET status = excluded.status`
    )
    .run(row.returnId, row.orderId, row.carrierId, row.trackingNumber, row.status, row.createdAt);
}

function hydrate() {
  returns.clear();
  const rows = isolated.getDb().prepare(`SELECT * FROM returns`).all();
  for (const sqlRow of rows) {
    returns.set(sqlRow.return_id, {
      returnId: sqlRow.return_id,
      orderId: sqlRow.order_id,
      carrierId: sqlRow.carrier_id,
      trackingNumber: sqlRow.tracking_number,
      status: sqlRow.status,
      returnShipment: true,
      labelPurchased: false,
      live: false,
      dryRun: true,
      createdAt: sqlRow.created_at,
    });
  }
}

function resetStore() {
  returns.clear();
  isolated.getDb().prepare(`DELETE FROM returns`).run();
}

function createReturnShipment(input = {}) {
  hydrate();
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
    createdAt: new Date().toISOString(),
  };
  returns.set(returnId, row);
  persistReturn(row);
  paymentAudit.record("return.dry_run", {
    orderId,
    shipmentId: created.shipment.shipmentId,
    returnId,
    labelPurchased: false,
  });
  return envelope({
    ok: true,
    returnShipment: row,
    trackingNumber: created.trackingNumber,
    labelPurchased: false,
    shipmentCreated: false,
    persisted: true,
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
  hydrate();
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
  hydrate();
  const row = returns.get(String(returnId || ""));
  if (!row) return fail("RETURN_NOT_FOUND");
  return envelope({ ok: true, returnShipment: { ...row, labelPurchased: false }, persisted: true });
}

function listByOrder(orderId) {
  hydrate();
  const wanted = String(orderId || "").trim();
  return [...returns.values()].filter((row) => row.orderId === wanted);
}

module.exports = {
  resetStore,
  createReturnShipment,
  generateReturnLabel,
  trackReturn,
  getReturn,
  listByOrder,
};
