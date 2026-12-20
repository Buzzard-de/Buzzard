import { createRequire } from "module";
import fs from "fs";
import os from "os";
import path from "path";
import { createPriceSnapshot } from "./snapshot";
import type { PriceSnapshot, PricingResult } from "./types";

type IsolatedDb = {
  exec: (sql: string) => void;
  prepare: (sql: string) => {
    run: (...args: unknown[]) => unknown;
    get: (...args: unknown[]) => Record<string, unknown> | undefined;
    all: (...args: unknown[]) => Record<string, unknown>[];
  };
  close: () => void;
};

function resolveIsolatedStoreModule(): string {
  const candidates = [
    path.join(process.cwd(), "server/lib/finalWave/isolatedStore.js"),
    path.join(process.cwd(), "../server/lib/finalWave/isolatedStore.js"),
    path.join(process.cwd(), "lib/pricing-engine/../../server/lib/finalWave/isolatedStore.js"),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  throw new Error("ISOLATED_STORE_UNAVAILABLE");
}

function openIsolatedStore(filePath: string): IsolatedDb {
  const modulePath = resolveIsolatedStoreModule();
  const require = createRequire(modulePath);
  const loaded = require(modulePath) as { openIsolatedStore: (filePath: string) => IsolatedDb };
  return loaded.openIsolatedStore(filePath);
}

export const DEFAULT_PRICING_SNAPSHOT_STORE = path.join(
  os.tmpdir(),
  "buzzard-final-c293-g04-pricing-quotes.sqlite"
);

function resolveStorePath(storePath?: string): string {
  return (
    storePath ||
    process.env.BUZZARD_FINAL_WAVE_PRICING_STORE ||
    DEFAULT_PRICING_SNAPSHOT_STORE
  );
}

function withStore<T>(storePath: string | undefined, fn: (db: ReturnType<typeof openIsolatedStore>) => T): T {
  const db = openIsolatedStore(resolveStorePath(storePath));
  try {
    db.exec(`
      CREATE TABLE IF NOT EXISTS quote_snapshots (
        snapshot_id TEXT PRIMARY KEY,
        product_id TEXT NOT NULL,
        market_id TEXT NOT NULL,
        channel TEXT NOT NULL,
        currency TEXT NOT NULL,
        payload TEXT NOT NULL,
        captured_at TEXT NOT NULL
      )
    `);
    return fn(db);
  } finally {
    db.close();
  }
}

export function persistQuoteSnapshot(
  result: PricingResult,
  storePath?: string
): { ok: true; live: false; dryRun: true; snapshot: PriceSnapshot } {
  const snapshot = createPriceSnapshot(result);
  withStore(storePath, (db) => {
    db.prepare(
      `INSERT OR REPLACE INTO quote_snapshots
        (snapshot_id, product_id, market_id, channel, currency, payload, captured_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(
      snapshot.snapshotId,
      snapshot.productId,
      snapshot.marketId,
      snapshot.channel,
      snapshot.currency,
      JSON.stringify({
        ...snapshot,
        live: false,
        dryRun: true,
        chargeable: false,
        vatVerified: false,
        published: false,
      }),
      snapshot.capturedAt
    );
  });
  return { ok: true, live: false, dryRun: true, snapshot };
}

export function readQuoteSnapshot(
  snapshotId: string,
  storePath?: string
): { ok: boolean; live: false; dryRun: true; snapshot?: PriceSnapshot & { published: false } } {
  return withStore(storePath, (db) => {
    const row = db.prepare(`SELECT payload FROM quote_snapshots WHERE snapshot_id = ?`).get(snapshotId);
    if (!row?.payload) {
      return { ok: false, live: false, dryRun: true };
    }
    const snapshot = JSON.parse(String(row.payload)) as PriceSnapshot & { published: false };
    return {
      ok: true,
      live: false,
      dryRun: true,
      snapshot: { ...snapshot, chargeable: false, published: false },
    };
  });
}
