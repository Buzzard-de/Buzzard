/**
 * Isolated SQLite persistence for G05 local feeds, credit, sync, and errors.
 * Delegates to the unified G05 store shared with the HTTP plugin.
 * Never opens buzzard.db or any protected catalog.
 */

import { createRequire } from "module";
import fs from "fs";
import os from "os";
import path from "path";

const require = createRequire(import.meta.url);

export const DEFAULT_G05_STORE_PATH = "/tmp/buzzard-final-c293/isolated-db/g05-supplier.sqlite";

type UnifiedStore = {
  resolveUnifiedStorePath: (explicit?: string) => string;
  openUnifiedStore: (explicit?: string) => unknown;
  closeUnifiedStore: () => void;
  resetUnifiedStore: (explicit?: string) => unknown;
  persistFeed: (input: Record<string, unknown>) => boolean;
  persistOffers: (offers: unknown[]) => boolean;
  listOffers: (supplierId?: string) => Array<Record<string, unknown>>;
  persistCreditAccount: (account: Record<string, unknown>) => boolean;
  persistCreditEntry: (entry: Record<string, unknown>) => boolean;
  readCreditAccount: (supplierId: string) => Record<string, unknown> | undefined;
  persistError: (entry: Record<string, unknown>) => boolean;
  listErrors: (limit?: number) => Array<Record<string, unknown>>;
  persistSyncJob: (input: Record<string, unknown>) => boolean;
  getUnifiedStore: () => unknown;
};

function storeApi(): UnifiedStore {
  return require("./unifiedStore.js") as UnifiedStore;
}

export function resolveG05StorePath(explicit?: string): string {
  return storeApi().resolveUnifiedStorePath(explicit);
}

export function openG05IsolatedStore(explicitPath?: string): {
  ok: boolean;
  path?: string;
  error?: string;
  code?: string;
} {
  try {
    const resolved = resolveG05StorePath(explicitPath);
    storeApi().openUnifiedStore(resolved);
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

export function getG05IsolatedStore(): unknown {
  const opened = openG05IsolatedStore();
  return opened.ok ? storeApi().getUnifiedStore() : null;
}

export function closeG05IsolatedStore(): void {
  storeApi().closeUnifiedStore();
}

export function resetG05IsolatedStore(explicitPath?: string): { ok: boolean; path?: string; error?: string } {
  try {
    storeApi().resetUnifiedStore(explicitPath);
    return { ok: true, path: resolveG05StorePath(explicitPath) };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "RESET_FAILED" };
  }
}

export function persistG05Feed(input: {
  feedId: string;
  supplierId: string;
  format: string;
  source: string;
  records: unknown[];
}): boolean {
  try {
    return storeApi().persistFeed(input);
  } catch {
    return false;
  }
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
  try {
    return storeApi().persistOffers(offers);
  } catch {
    return false;
  }
}

export function listG05Offers(supplierId?: string): Array<Record<string, unknown>> {
  try {
    return storeApi().listOffers(supplierId);
  } catch {
    return [];
  }
}

export function persistG05CreditAccount(account: {
  supplierId: string;
  currency: string;
  limit: number;
  balance: number;
  available: number;
  updatedAt: string;
}): boolean {
  try {
    return storeApi().persistCreditAccount(account);
  } catch {
    return false;
  }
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
  try {
    return storeApi().persistCreditEntry(entry);
  } catch {
    return false;
  }
}

export function readG05CreditAccount(supplierId: string): Record<string, unknown> | undefined {
  try {
    return storeApi().readCreditAccount(supplierId);
  } catch {
    return undefined;
  }
}

export function persistG05Error(entry: {
  errorId: string;
  supplierId?: string;
  code: string;
  message: string;
  retryable: boolean;
}): boolean {
  try {
    return storeApi().persistError(entry);
  } catch {
    return false;
  }
}

export function listG05Errors(limit = 50): Array<Record<string, unknown>> {
  try {
    return storeApi().listErrors(limit);
  } catch {
    return [];
  }
}

export function persistG05SyncJob(input: {
  jobId: string;
  supplierId: string;
  jobType: string;
  status: string;
  payload: unknown;
}): boolean {
  try {
    return storeApi().persistSyncJob(input);
  } catch {
    return false;
  }
}

export function makeTempG05StorePath(prefix = "g05-supplier-"): string {
  return path.join(fs.mkdtempSync(path.join(os.tmpdir(), prefix)), "g05-supplier.sqlite");
}
