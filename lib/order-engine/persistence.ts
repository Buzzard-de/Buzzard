/**
 * Isolated SQLite persistence for dry-run orders.
 * Opens stores only through server/lib/finalWave/isolatedStore.js.
 * Never opens buzzard.db or any protected catalog.
 */
import fs from "fs";
import path from "path";
import { requireFromRoot } from "./finalWaveRequire";
import {
  listAllOrders,
  listIdempotencyRecords,
  listPriceSnapshots,
  restoreIdempotencyRecord,
  restoreOrder,
  restorePriceSnapshot,
  setFingerprintPersistHook,
  setOrderPersistHook,
  setSnapshotPersistHook,
} from "./registry";
import {
  listAllRefunds,
  restoreRefundRecord,
  setRefundPersistHook,
} from "./refunds";
import {
  listAllReturnCases,
  restoreReturnCase,
  setReturnPersistHook,
} from "./returns";
import type { BuzzardOrder, OrderItemPriceSnapshot, OrderRefundRecord, OrderReturnCase } from "./types";

const { openIsolatedStore } = requireFromRoot<{
  openIsolatedStore: (filePath: string) => IsolatedDatabase;
}>("server/lib/finalWave/isolatedStore.js");
const { assertIsolatedPath } = requireFromRoot<{
  assertIsolatedPath: (filePath: string) => string;
}>("server/lib/finalWave/pathGuard.js");

interface IsolatedStatement {
  run: (...params: unknown[]) => unknown;
  get: (...params: unknown[]) => Record<string, unknown> | undefined;
  all: (...params: unknown[]) => Array<Record<string, unknown>>;
}

interface IsolatedDatabase {
  exec: (sql: string) => unknown;
  prepare: (sql: string) => IsolatedStatement;
  close: () => void;
}

export const DEFAULT_ORDER_STORE_PATH =
  "/tmp/buzzard-final-c293/g02-order/.isolated-order-store/orders.sqlite";

let db: IsolatedDatabase | null = null;
let attachedPath: string | null = null;

function resolveStorePath(filePath?: string): string {
  const requested =
    filePath ||
    process.env.BUZZARD_FINAL_WAVE_ORDER_STORE ||
    DEFAULT_ORDER_STORE_PATH;
  return assertIsolatedPath(requested);
}

function ensureSchema(database: IsolatedDatabase): void {
  database.exec(`
    CREATE TABLE IF NOT EXISTS orders (
      order_id TEXT PRIMARY KEY,
      order_number TEXT NOT NULL,
      customer_id TEXT NOT NULL,
      status TEXT NOT NULL,
      payload TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS refunds (
      refund_id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL,
      payload TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS returns (
      return_id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL,
      payload TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS idempotency (
      idempotency_key TEXT PRIMARY KEY,
      order_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      fingerprint TEXT
    );
    CREATE TABLE IF NOT EXISTS price_snapshots (
      snapshot_id TEXT PRIMARY KEY,
      payload TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS reservation_snapshots (
      reservation_id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL,
      payload TEXT NOT NULL
    );
  `);
}

function persistOrderRow(order: BuzzardOrder): void {
  if (!db) return;
  db.prepare(
    `INSERT INTO orders (order_id, order_number, customer_id, status, payload, updated_at)
     VALUES (@order_id, @order_number, @customer_id, @status, @payload, @updated_at)
     ON CONFLICT(order_id) DO UPDATE SET
       order_number = excluded.order_number,
       customer_id = excluded.customer_id,
       status = excluded.status,
       payload = excluded.payload,
       updated_at = excluded.updated_at`
  ).run({
    order_id: order.orderId,
    order_number: order.orderNumber,
    customer_id: order.customerId,
    status: order.status,
    payload: JSON.stringify(order),
    updated_at: order.updatedAt,
  });
  if (order.idempotencyKey) {
    const existing = db
      .prepare("SELECT fingerprint FROM idempotency WHERE idempotency_key = ?")
      .get(order.idempotencyKey);
    db.prepare(
      `INSERT INTO idempotency (idempotency_key, order_id, created_at, fingerprint)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(idempotency_key) DO UPDATE SET
         order_id = excluded.order_id,
         created_at = excluded.created_at,
         fingerprint = COALESCE(excluded.fingerprint, idempotency.fingerprint)`
    ).run(
      order.idempotencyKey,
      order.orderId,
      order.createdAt,
      (existing?.fingerprint as string | undefined) ?? null
    );
  }
}

function persistFingerprint(idempotencyKey: string, fingerprint: string): void {
  if (!db) return;
  db.prepare(
    `UPDATE idempotency SET fingerprint = ? WHERE idempotency_key = ?`
  ).run(fingerprint, idempotencyKey);
}

function persistSnapshot(snapshot: OrderItemPriceSnapshot): void {
  if (!db) return;
  db.prepare(
    `INSERT INTO price_snapshots (snapshot_id, payload) VALUES (?, ?)
     ON CONFLICT(snapshot_id) DO UPDATE SET payload = excluded.payload`
  ).run(snapshot.snapshotId, JSON.stringify(snapshot));
}

function persistRefund(refund: OrderRefundRecord): void {
  if (!db) return;
  db.prepare(
    `INSERT INTO refunds (refund_id, order_id, payload, updated_at) VALUES (?, ?, ?, ?)
     ON CONFLICT(refund_id) DO UPDATE SET
       order_id = excluded.order_id,
       payload = excluded.payload,
       updated_at = excluded.updated_at`
  ).run(refund.refundId, refund.orderId, JSON.stringify(refund), refund.updatedAt);
}

function persistReturn(returnCase: OrderReturnCase): void {
  if (!db) return;
  db.prepare(
    `INSERT INTO returns (return_id, order_id, payload, updated_at) VALUES (?, ?, ?, ?)
     ON CONFLICT(return_id) DO UPDATE SET
       order_id = excluded.order_id,
       payload = excluded.payload,
       updated_at = excluded.updated_at`
  ).run(returnCase.returnId, returnCase.orderId, JSON.stringify(returnCase), returnCase.updatedAt);
}

function parsePayload<T>(raw: unknown): T | null {
  if (typeof raw !== "string" || !raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function persistReservationSnapshot(input: {
  reservationId: string;
  orderId: string;
  payload: Record<string, unknown>;
}): void {
  if (!db) return;
  db.prepare(
    `INSERT INTO reservation_snapshots (reservation_id, order_id, payload) VALUES (?, ?, ?)
     ON CONFLICT(reservation_id) DO UPDATE SET
       order_id = excluded.order_id,
       payload = excluded.payload`
  ).run(input.reservationId, input.orderId, JSON.stringify(input.payload));
}

export function getPersistedReservationSnapshot(
  reservationId: string
): Record<string, unknown> | null {
  if (!db) return null;
  const row = db
    .prepare("SELECT payload FROM reservation_snapshots WHERE reservation_id = ?")
    .get(reservationId);
  return parsePayload<Record<string, unknown>>(row?.payload);
}

export function hydrateOrderPersistence(): {
  orders: number;
  refunds: number;
  returns: number;
} {
  if (!db) return { orders: 0, refunds: 0, returns: 0 };

  const orderRows = db.prepare("SELECT payload FROM orders").all();
  for (const row of orderRows) {
    const order = parsePayload<BuzzardOrder>(row.payload);
    if (order?.orderId) restoreOrder(order);
  }

  const idempotencyRows = db
    .prepare("SELECT idempotency_key, order_id, created_at, fingerprint FROM idempotency")
    .all();
  for (const row of idempotencyRows) {
    restoreIdempotencyRecord(String(row.idempotency_key), {
      orderId: String(row.order_id),
      createdAt: String(row.created_at),
      fingerprint: row.fingerprint ? String(row.fingerprint) : undefined,
    });
  }

  const snapshotRows = db.prepare("SELECT payload FROM price_snapshots").all();
  for (const row of snapshotRows) {
    const snapshot = parsePayload<OrderItemPriceSnapshot>(row.payload);
    if (snapshot?.snapshotId) restorePriceSnapshot(snapshot);
  }

  const refundRows = db.prepare("SELECT payload FROM refunds").all();
  for (const row of refundRows) {
    const refund = parsePayload<OrderRefundRecord>(row.payload);
    if (refund?.refundId) restoreRefundRecord(refund);
  }

  const returnRows = db.prepare("SELECT payload FROM returns").all();
  for (const row of returnRows) {
    const returnCase = parsePayload<OrderReturnCase>(row.payload);
    if (returnCase?.returnId) restoreReturnCase(returnCase);
  }

  return {
    orders: orderRows.length,
    refunds: refundRows.length,
    returns: returnRows.length,
  };
}

export function attachOrderPersistence(filePath?: string): {
  ok: true;
  path: string;
  live: false;
  dryRun: true;
  hydrated: { orders: number; refunds: number; returns: number };
} {
  const resolved = resolveStorePath(filePath);
  if (db && attachedPath === resolved) {
    return {
      ok: true,
      path: resolved,
      live: false,
      dryRun: true,
      hydrated: { orders: listAllOrders().length, refunds: listAllRefunds().length, returns: listAllReturnCases().length },
    };
  }
  if (db) detachOrderPersistence();

  fs.mkdirSync(path.dirname(resolved), { recursive: true });
  db = openIsolatedStore(resolved);
  attachedPath = resolved;
  ensureSchema(db);

  setOrderPersistHook(persistOrderRow);
  setFingerprintPersistHook(persistFingerprint);
  setSnapshotPersistHook(persistSnapshot);
  setRefundPersistHook(persistRefund);
  setReturnPersistHook(persistReturn);

  const hydrated = hydrateOrderPersistence();
  return { ok: true, path: resolved, live: false, dryRun: true, hydrated };
}

export function detachOrderPersistence(): void {
  setOrderPersistHook(null);
  setFingerprintPersistHook(null);
  setSnapshotPersistHook(null);
  setRefundPersistHook(null);
  setReturnPersistHook(null);
  if (db) {
    db.close();
  }
  db = null;
  attachedPath = null;
}

export function isOrderPersistenceAttached(): boolean {
  return Boolean(db && attachedPath);
}

export function getOrderPersistencePath(): string | null {
  return attachedPath;
}

export function flushOrderPersistence(): void {
  if (!db) return;
  for (const order of listAllOrders()) persistOrderRow(order);
  for (const record of listIdempotencyRecords()) {
    if (record.fingerprint) persistFingerprint(record.idempotencyKey, record.fingerprint);
  }
  for (const snapshot of listPriceSnapshots()) persistSnapshot(snapshot);
  for (const refund of listAllRefunds()) persistRefund(refund);
  for (const returnCase of listAllReturnCases()) persistReturn(returnCase);
}

export function resetOrderPersistenceTables(): void {
  if (!db) return;
  db.exec(`
    DELETE FROM orders;
    DELETE FROM refunds;
    DELETE FROM returns;
    DELETE FROM idempotency;
    DELETE FROM price_snapshots;
    DELETE FROM reservation_snapshots;
  `);
}

export function getOrderPersistenceStatus(): {
  attached: boolean;
  path: string | null;
  live: false;
  dryRun: true;
  isolated: true;
  protectedCatalogOpened: false;
} {
  return {
    attached: isOrderPersistenceAttached(),
    path: attachedPath,
    live: false,
    dryRun: true,
    isolated: true,
    protectedCatalogOpened: false,
  };
}
