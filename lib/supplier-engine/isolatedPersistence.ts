/**
 * Isolated SQLite persistence for G05 local feeds, credit, sync, and errors.
 * Never opens buzzard.db or any protected catalog.
 */

import { createRequire } from "module";
import fs from "fs";
import os from "os";
import path from "path";

const require = createRequire(import.meta.url);

export const DEFAULT_G05_STORE_PATH = "/tmp/buzzard-final-c293/isolated-db/g05-supplier.sqlite";

type SqliteDb = {
  exec(sql: string): unknown;
  prepare(sql: string): {
    run: (...args: unknown[]) => unknown;
    get: (...args: unknown[]) => Record<string, unknown> | undefined;
    all: (...args: unknown[]) => Array<Record<string, unknown>>;
  };
  close(): void;
};

let db: SqliteDb | null = null;
let openedPath: string | null = null;

function loadHelpers(): {
  openIsolatedStore: (filePath: string) => SqliteDb;
  assertIsolatedPath: (filePath: string) => string;
} {
  const isolatedStore = require("../../server/lib/finalWave/isolatedStore.js") as {
    openIsolatedStore: (filePath: string) => SqliteDb;
  };
  const pathGuard = require("../../server/lib/finalWave/pathGuard.js") as {
    assertIsolatedPath: (filePath: string) => string;
  };
  return { openIsolatedStore: isolatedStore.openIsolatedStore, assertIsolatedPath: pathGuard.assertIsolatedPath };
}

export function resolveG05StorePath(explicit?: string): string {
  const candidate =
    explicit ||
    process.env.BUZZARD_G05_STORE_PATH ||
    process.env.BUZZARD_FINAL_WAVE_STORE_PATH ||
    DEFAULT_G05_STORE_PATH;
  return path.resolve(candidate);
}

function ensureSchema(store: SqliteDb): void {
  store.exec(`
    CREATE TABLE IF NOT EXISTS g05_feeds (
      feed_id TEXT PRIMARY KEY,
      supplier_id TEXT NOT NULL,
      format TEXT NOT NULL,
      source TEXT NOT NULL,
      record_count INTEGER NOT NULL,
      payload_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS g05_offers (
      supplier_id TEXT NOT NULL,
      sku TEXT NOT NULL,
      cost REAL NOT NULL,
      stock REAL NOT NULL,
      source TEXT NOT NULL,
      product_id TEXT,
      ean TEXT,
      currency TEXT,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (supplier_id, sku)
    );
    CREATE TABLE IF NOT EXISTS g05_credit_accounts (
      supplier_id TEXT PRIMARY KEY,
      currency TEXT NOT NULL,
      credit_limit REAL NOT NULL,
      balance REAL NOT NULL,
      available REAL NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS g05_credit_entries (
      entry_id TEXT PRIMARY KEY,
      supplier_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      amount REAL NOT NULL,
      currency TEXT NOT NULL,
      order_id TEXT,
      sku TEXT,
      reason TEXT,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS g05_errors (
      error_id TEXT PRIMARY KEY,
      supplier_id TEXT,
      code TEXT NOT NULL,
      message TEXT NOT NULL,
      retryable INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS g05_sync_jobs (
      job_id TEXT PRIMARY KEY,
      supplier_id TEXT NOT NULL,
      job_type TEXT NOT NULL,
      status TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);
}

export function openG05IsolatedStore(explicitPath?: string): {
  ok: boolean;
  path?: string;
  error?: string;
  code?: string;
} {
  try {
    const { openIsolatedStore, assertIsolatedPath } = loadHelpers();
    const resolved = assertIsolatedPath(resolveG05StorePath(explicitPath));
    if (db && openedPath === resolved) return { ok: true, path: resolved };
    closeG05IsolatedStore();
    fs.mkdirSync(path.dirname(resolved), { recursive: true });
    db = openIsolatedStore(resolved);
    ensureSchema(db);
    openedPath = resolved;
    return { ok: true, path: resolved };
  } catch (error) {
    const err = error as { code?: string; message?: string };
    return {
      ok: false,
      code: err.code || "ISOLATED_STORE_UNAVAILABLE",
      error: err.message || "ISOLATED_STORE_UNAVAILABLE",
    };
  }
}

export function getG05IsolatedStore(): SqliteDb | null {
  if (db) return db;
  const opened = openG05IsolatedStore();
  return opened.ok ? db : null;
}

export function closeG05IsolatedStore(): void {
  if (db) {
    try {
      db.close();
    } catch {
      /* ignore close errors */
    }
  }
  db = null;
  openedPath = null;
}

export function resetG05IsolatedStore(explicitPath?: string): { ok: boolean; path?: string; error?: string } {
  closeG05IsolatedStore();
  const target = resolveG05StorePath(explicitPath);
  try {
    const { assertIsolatedPath } = loadHelpers();
    const resolved = assertIsolatedPath(target);
    for (const suffix of ["", "-wal", "-shm"]) {
      const file = `${resolved}${suffix}`;
      if (fs.existsSync(file)) fs.unlinkSync(file);
    }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "RESET_FAILED" };
  }
  return openG05IsolatedStore(explicitPath);
}

export function persistG05Feed(input: {
  feedId: string;
  supplierId: string;
  format: string;
  source: string;
  records: unknown[];
}): boolean {
  const store = getG05IsolatedStore();
  if (!store) return false;
  store
    .prepare(
      `INSERT OR REPLACE INTO g05_feeds
        (feed_id, supplier_id, format, source, record_count, payload_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      input.feedId,
      input.supplierId,
      input.format,
      input.source,
      input.records.length,
      JSON.stringify(input.records),
      new Date().toISOString()
    );
  return true;
}

export function persistG05Offers(
  offers: Array<{
    supplierId: string;
    sku: string;
    cost: number;
    stock: number;
    source: string;
    productId?: string;
    ean?: string;
    currency?: string;
  }>
): boolean {
  const store = getG05IsolatedStore();
  if (!store) return false;
  const stmt = store.prepare(
    `INSERT OR REPLACE INTO g05_offers
      (supplier_id, sku, cost, stock, source, product_id, ean, currency, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const now = new Date().toISOString();
  for (const offer of offers) {
    stmt.run(
      offer.supplierId,
      offer.sku,
      offer.cost,
      offer.stock,
      offer.source,
      offer.productId || null,
      offer.ean || null,
      offer.currency || null,
      now
    );
  }
  return true;
}

export function listG05Offers(supplierId?: string): Array<Record<string, unknown>> {
  const store = getG05IsolatedStore();
  if (!store) return [];
  if (supplierId) {
    return store.prepare("SELECT * FROM g05_offers WHERE supplier_id = ? ORDER BY sku").all(supplierId);
  }
  return store.prepare("SELECT * FROM g05_offers ORDER BY supplier_id, sku").all();
}

export function persistG05CreditAccount(account: {
  supplierId: string;
  currency: string;
  limit: number;
  balance: number;
  available: number;
  updatedAt: string;
}): boolean {
  const store = getG05IsolatedStore();
  if (!store) return false;
  store
    .prepare(
      `INSERT OR REPLACE INTO g05_credit_accounts
        (supplier_id, currency, credit_limit, balance, available, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(account.supplierId, account.currency, account.limit, account.balance, account.available, account.updatedAt);
  return true;
}

export function persistG05CreditEntry(entry: {
  entryId: string;
  supplierId: string;
  kind: string;
  amount: number;
  currency: string;
  orderId?: string;
  sku?: string;
  reason?: string;
  createdAt: string;
}): boolean {
  const store = getG05IsolatedStore();
  if (!store) return false;
  store
    .prepare(
      `INSERT OR REPLACE INTO g05_credit_entries
        (entry_id, supplier_id, kind, amount, currency, order_id, sku, reason, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      entry.entryId,
      entry.supplierId,
      entry.kind,
      entry.amount,
      entry.currency,
      entry.orderId || null,
      entry.sku || null,
      entry.reason || null,
      entry.createdAt
    );
  return true;
}

export function readG05CreditAccount(supplierId: string): Record<string, unknown> | undefined {
  const store = getG05IsolatedStore();
  if (!store) return undefined;
  return store.prepare("SELECT * FROM g05_credit_accounts WHERE supplier_id = ?").get(supplierId);
}

export function persistG05Error(entry: {
  errorId: string;
  supplierId?: string;
  code: string;
  message: string;
  retryable: boolean;
}): boolean {
  const store = getG05IsolatedStore();
  if (!store) return false;
  store
    .prepare(
      `INSERT OR REPLACE INTO g05_errors
        (error_id, supplier_id, code, message, retryable, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(
      entry.errorId,
      entry.supplierId || null,
      entry.code,
      entry.message,
      entry.retryable ? 1 : 0,
      new Date().toISOString()
    );
  return true;
}

export function listG05Errors(limit = 50): Array<Record<string, unknown>> {
  const store = getG05IsolatedStore();
  if (!store) return [];
  return store.prepare("SELECT * FROM g05_errors ORDER BY created_at DESC LIMIT ?").all(limit);
}

export function persistG05SyncJob(input: {
  jobId: string;
  supplierId: string;
  jobType: string;
  status: string;
  payload: unknown;
}): boolean {
  const store = getG05IsolatedStore();
  if (!store) return false;
  store
    .prepare(
      `INSERT OR REPLACE INTO g05_sync_jobs
        (job_id, supplier_id, job_type, status, payload_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(
      input.jobId,
      input.supplierId,
      input.jobType,
      input.status,
      JSON.stringify(input.payload),
      new Date().toISOString()
    );
  return true;
}

export function makeTempG05StorePath(prefix = "g05-supplier-"): string {
  return path.join(fs.mkdtempSync(path.join(os.tmpdir(), prefix)), "g05-supplier.sqlite");
}
