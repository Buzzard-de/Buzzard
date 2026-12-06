/**
 * Local payment record. No PSP account means no capture and no refunded money.
 */
const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { createRequire } = require("module");
const { assertNotGuardian } = require("../pusat/durableTaskQueue");

function loadSqlite() {
  const root = path.join(__dirname, "..", "..", "..");
  try {
    return createRequire(path.join(root, "server", "package.json"))("better-sqlite3");
  } catch {
    return require("better-sqlite3");
  }
}

function wholeCents(value) {
  if (!Number.isInteger(value) || value <= 0) return null;
  return value;
}

function balanced(entries) {
  const debit = entries.filter((entry) => entry.side === "DEBIT").reduce((sum, entry) => sum + entry.cents, 0);
  const credit = entries.filter((entry) => entry.side === "CREDIT").reduce((sum, entry) => sum + entry.cents, 0);
  return debit === credit && debit > 0;
}

function createPaymentStore({ dbPath } = {}) {
  const resolved = dbPath || path.join(os.tmpdir(), `buzzard-pay-${crypto.randomBytes(4).toString("hex")}.sqlite`);
  assertNotGuardian(resolved);
  fs.mkdirSync(path.dirname(resolved), { recursive: true });
  const Database = loadSqlite();
  const db = new Database(resolved);
  db.pragma("busy_timeout = 8000");
  db.exec(`
    CREATE TABLE IF NOT EXISTS local_payments (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL,
      idempotency_key TEXT UNIQUE,
      status TEXT NOT NULL,
      amount_cents INTEGER NOT NULL,
      payload_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS local_payment_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      payment_id TEXT NOT NULL,
      event TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  function read(id) {
    const row = db.prepare(`SELECT payload_json FROM local_payments WHERE id = ?`).get(id);
    return row ? JSON.parse(row.payload_json) : null;
  }

  function byKey(key) {
    const row = db.prepare(`SELECT payload_json FROM local_payments WHERE idempotency_key = ?`).get(key);
    return row ? JSON.parse(row.payload_json) : null;
  }

  function save(payment) {
    db.prepare(
      `INSERT INTO local_payments(id, order_id, idempotency_key, status, amount_cents, payload_json, created_at)
       VALUES (?,?,?,?,?,?,?)
       ON CONFLICT(id) DO UPDATE SET status = excluded.status, payload_json = excluded.payload_json`
    ).run(
      payment.paymentId,
      payment.orderId,
      payment.idempotencyKey,
      payment.status,
      payment.amountCents,
      JSON.stringify(payment),
      payment.createdAt
    );
    return payment;
  }

  function event(paymentId, name, payload) {
    db.prepare(`INSERT INTO local_payment_events(payment_id, event, payload_json, created_at) VALUES (?,?,?,?)`).run(
      paymentId,
      name,
      JSON.stringify(payload),
      new Date().toISOString()
    );
  }

  function events(paymentId) {
    return db.prepare(`SELECT event, payload_json, created_at FROM local_payment_events WHERE payment_id = ? ORDER BY id`).all(paymentId).map((row) => ({
      event: row.event,
      at: row.created_at,
      ...JSON.parse(row.payload_json),
    }));
  }

  return { db, dbPath: resolved, read, byKey, save, event, events };
}

function refused(code, extra = {}) {
  return {
    ok: false,
    code,
    moneyMoved: false,
    captured: false,
    refundIssued: false,
    live: false,
    posted: false,
    ...extra,
  };
}

function recordPayment(store, input = {}) {
  const orderId = String(input.orderId || "").trim();
  if (!orderId.startsWith("ord_")) return refused("INVALID_ORDER");
  if (input.currency && input.currency !== "EUR") return refused("INVALID_CURRENCY");
  const key = String(input.idempotencyKey || "").trim();
  if (key) {
    const existing = store.byKey(key);
    if (existing) return { ...existing, duplicate: true, moneyMoved: false, captured: false, refundIssued: false };
  }
  if (input.taxGoverned === true || input.priceSnapshot) {
    const snap = input.priceSnapshot || {};
    const verified = input.taxChargeable === true
      && input.vatRateVerified === true
      && input.rateStatus === "VERIFIED"
      && snap.chargeable !== false
      && snap.vatRateVerified !== false
      && snap.rateStatus !== "UNVERIFIED_SNAPSHOT"
      && snap.rateStatus !== "RATE_WAITING"
      && (snap.collectableCents != null || input.collectableCents != null);
    if (!verified) return refused("TAX_NOT_CHARGEABLE", { chargeable: false });
  }
  const amountCents = wholeCents(input.amountCents);
  const orderTotalCents = wholeCents(input.orderTotalCents);
  if (amountCents == null || orderTotalCents == null) return refused("INVALID_AMOUNT");
  const paymentId = `pay_${crypto.randomBytes(6).toString("hex")}`;
  const createdAt = new Date().toISOString();
  if (amountCents !== orderTotalCents) {
    const payment = {
      ok: false,
      code: "AMOUNT_MISMATCH",
      paymentId,
      orderId,
      idempotencyKey: key || paymentId,
      status: "MISMATCH",
      currency: "EUR",
      amountCents,
      orderTotalCents,
      accounting: [],
      moneyMoved: false,
      captured: false,
      refundIssued: false,
      live: false,
      posted: false,
      createdAt,
    };
    store.save(payment);
    store.event(paymentId, "AMOUNT_MISMATCH", { amountCents, orderTotalCents });
    return payment;
  }
  const accounting = [
    { account: "CUSTOMER_RECEIVABLE", side: "DEBIT", cents: amountCents, status: "UNPOSTED" },
    { account: "DEFERRED_REVENUE", side: "CREDIT", cents: amountCents, status: "UNPOSTED" },
  ];
  if (!balanced(accounting)) return refused("LEDGER_MISMATCH", { paymentId, orderId });
  const payment = {
    ok: true,
    code: "RECORDED",
    paymentId,
    orderId,
    idempotencyKey: key || paymentId,
    status: "RECORDED",
    currency: "EUR",
    rounding: "HALF_UP_CENT",
    amountCents,
    orderTotalCents,
    accounting,
    moneyMoved: false,
    captured: false,
    refundIssued: false,
    live: false,
    posted: false,
    createdAt,
  };
  store.save(payment);
  store.event(paymentId, "PAYMENT_RECORDED", { amountCents, posted: false });
  return payment;
}

function requestCapture(store, paymentId) {
  const payment = store.read(paymentId);
  if (!payment) return refused("PAYMENT_NOT_FOUND");
  if (payment.status === "MISMATCH") return refused("AMOUNT_MISMATCH", { paymentId, orderId: payment.orderId });
  payment.status = "CAPTURE_WAITING";
  payment.code = "PSP_ACCOUNT_REQUIRED";
  payment.ok = false;
  payment.captured = false;
  payment.moneyMoved = false;
  store.save(payment);
  store.event(paymentId, "CAPTURE_WAITING", { captured: false, moneyMoved: false });
  return { ...payment, live: false };
}

function requestRefund(store, paymentId, input = {}) {
  const payment = store.read(paymentId);
  if (!payment) return refused("PAYMENT_NOT_FOUND");
  const requested = input.full === true ? payment.amountCents : wholeCents(input.amountCents);
  if (requested == null) return refused("INVALID_AMOUNT", { paymentId, orderId: payment.orderId });
  if (requested > payment.amountCents) {
    store.event(paymentId, "REFUND_REFUSED", { code: "REFUND_EXCEEDS_ORDER", requested });
    return refused("REFUND_EXCEEDS_ORDER", { paymentId, orderId: payment.orderId, partial: false });
  }
  const partial = requested < payment.amountCents;
  store.event(paymentId, "REFUND_REFUSED", { code: "REFUND_WITHOUT_CAPTURE", requested, partial });
  return refused("REFUND_WITHOUT_CAPTURE", { paymentId, orderId: payment.orderId, partial, requestedCents: requested });
}

module.exports = { createPaymentStore, recordPayment, requestCapture, requestRefund };
