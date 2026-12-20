/**
 * Dry-run payment and logistics audit log.
 * Isolated persistence only. No money movement.
 */

const { envelope, fail } = require("./contractEnvelope");
const store = require("./paylogIsolatedStore");

function record(kind, payload = {}) {
  const at = new Date().toISOString();
  const row = {
    at,
    kind: String(kind || "unknown"),
    paymentId: payload.paymentId || null,
    orderId: payload.orderId || null,
    shipmentId: payload.shipmentId || null,
    payload: {
      ...payload,
      live: false,
      dryRun: true,
      realMoneyMovement: false,
      labelPurchased: false,
    },
  };
  store.getDb()
    .prepare(
      `INSERT INTO audit_events (at, kind, payment_id, order_id, shipment_id, payload_json)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(row.at, row.kind, row.paymentId, row.orderId, row.shipmentId, JSON.stringify(row.payload));
  return envelope({
    ok: true,
    audit: row,
    persisted: true,
    storePath: store.currentPath(),
  });
}

function list(input = {}) {
  const paymentId = String(input.paymentId || "").trim();
  const orderId = String(input.orderId || "").trim();
  const limit = Math.min(Math.max(Number(input.limit) || 100, 1), 500);
  let rows;
  if (paymentId) {
    rows = store
      .getDb()
      .prepare(`SELECT * FROM audit_events WHERE payment_id = ? ORDER BY id DESC LIMIT ?`)
      .all(paymentId, limit);
  } else if (orderId) {
    rows = store
      .getDb()
      .prepare(`SELECT * FROM audit_events WHERE order_id = ? ORDER BY id DESC LIMIT ?`)
      .all(orderId, limit);
  } else {
    rows = store.getDb().prepare(`SELECT * FROM audit_events ORDER BY id DESC LIMIT ?`).all(limit);
  }
  return envelope({
    ok: true,
    count: rows.length,
    events: rows.map((row) => ({
      id: row.id,
      at: row.at,
      kind: row.kind,
      paymentId: row.payment_id,
      orderId: row.order_id,
      shipmentId: row.shipment_id,
      payload: JSON.parse(row.payload_json || "{}"),
    })),
    persisted: true,
    storePath: store.currentPath(),
  });
}

function reset() {
  store.getDb().prepare(`DELETE FROM audit_events`).run();
  return envelope({ ok: true, count: 0 });
}

function requireKind(kind) {
  if (!String(kind || "").trim()) return fail("AUDIT_KIND_REQUIRED");
  return null;
}

module.exports = {
  record,
  list,
  reset,
  requireKind,
};
