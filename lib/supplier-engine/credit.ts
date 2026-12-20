/**
 * In-memory supplier credit ledger. No real money movement. live is always false.
 */

import { getSupplier } from "./registry";
import { supplierFail, supplierOk, type SupplierEngineResult } from "./result";

export type SupplierCreditEntryKind = "OPEN" | "CREDIT_NOTE" | "APPLY" | "ADJUST";

export interface SupplierCreditAccount {
  supplierId: string;
  currency: string;
  limit: number;
  balance: number;
  available: number;
  live: false;
  dryRun: true;
  updatedAt: string;
}

export interface SupplierCreditEntry {
  entryId: string;
  supplierId: string;
  kind: SupplierCreditEntryKind;
  amount: number;
  currency: string;
  orderId?: string;
  sku?: string;
  reason?: string;
  live: false;
  dryRun: true;
  createdAt: string;
}

const accounts = new Map<string, SupplierCreditAccount>();
const entries: SupplierCreditEntry[] = [];
let seq = 0;

function now(): string {
  return new Date().toISOString();
}

function nextId(prefix: string): string {
  seq += 1;
  return `${prefix}-${seq}`;
}

function snapshot(account: SupplierCreditAccount): SupplierCreditAccount {
  return {
    ...account,
    available: Math.max(0, account.limit - account.balance),
    live: false,
    dryRun: true,
  };
}

export function resetSupplierCreditLedger(): void {
  accounts.clear();
  entries.length = 0;
  seq = 0;
}

export function openSupplierCreditAccount(
  supplierId: string,
  options?: { limit?: number; currency?: string }
): SupplierEngineResult<SupplierCreditAccount> {
  const supplier = getSupplier(supplierId);
  if (!supplier) return supplierFail("UNKNOWN_SUPPLIER");
  const existing = accounts.get(supplierId);
  if (existing) return supplierOk(snapshot(existing), "CREDIT_ACCOUNT_EXISTS");

  const account: SupplierCreditAccount = {
    supplierId,
    currency: options?.currency || supplier.currency || "EUR",
    limit: options?.limit ?? 0,
    balance: 0,
    available: options?.limit ?? 0,
    live: false,
    dryRun: true,
    updatedAt: now(),
  };
  accounts.set(supplierId, account);
  entries.push({
    entryId: nextId("CR"),
    supplierId,
    kind: "OPEN",
    amount: 0,
    currency: account.currency,
    reason: "local credit account opened",
    live: false,
    dryRun: true,
    createdAt: account.updatedAt,
  });
  return supplierOk(snapshot(account), "CREDIT_ACCOUNT_OPENED");
}

export function getSupplierCreditAccount(supplierId: string): SupplierEngineResult<SupplierCreditAccount> {
  const account = accounts.get(supplierId);
  if (!account) return supplierFail("CREDIT_ACCOUNT_MISSING");
  return supplierOk(snapshot(account));
}

export function recordSupplierCreditNote(input: {
  supplierId: string;
  amount: number;
  orderId?: string;
  sku?: string;
  reason?: string;
  currency?: string;
}): SupplierEngineResult<{ account: SupplierCreditAccount; entry: SupplierCreditEntry }> {
  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    return supplierFail("INVALID_CREDIT_AMOUNT");
  }
  const opened = accounts.has(input.supplierId)
    ? getSupplierCreditAccount(input.supplierId)
    : openSupplierCreditAccount(input.supplierId, { currency: input.currency });
  if (!opened.ok || !opened.data) return supplierFail(opened.code || "CREDIT_ACCOUNT_MISSING", opened.error);

  const account = accounts.get(input.supplierId)!;
  account.balance = Math.max(0, account.balance - input.amount);
  account.updatedAt = now();
  const entry: SupplierCreditEntry = {
    entryId: nextId("CR"),
    supplierId: input.supplierId,
    kind: "CREDIT_NOTE",
    amount: input.amount,
    currency: input.currency || account.currency,
    orderId: input.orderId,
    sku: input.sku,
    reason: input.reason || "supplier credit note (dry-run)",
    live: false,
    dryRun: true,
    createdAt: account.updatedAt,
  };
  entries.push(entry);
  return supplierOk({ account: snapshot(account), entry }, "CREDIT_NOTE_RECORDED");
}

export function applySupplierCredit(input: {
  supplierId: string;
  amount: number;
  orderId?: string;
  sku?: string;
  reason?: string;
}): SupplierEngineResult<{ account: SupplierCreditAccount; entry: SupplierCreditEntry }> {
  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    return supplierFail("INVALID_CREDIT_AMOUNT");
  }
  const account = accounts.get(input.supplierId);
  if (!account) return supplierFail("CREDIT_ACCOUNT_MISSING");
  const available = Math.max(0, account.limit - account.balance);
  if (account.limit > 0 && input.amount > available) {
    return supplierFail("CREDIT_LIMIT_EXCEEDED", "CREDIT_LIMIT_EXCEEDED");
  }

  account.balance += input.amount;
  account.updatedAt = now();
  const entry: SupplierCreditEntry = {
    entryId: nextId("CR"),
    supplierId: input.supplierId,
    kind: "APPLY",
    amount: input.amount,
    currency: account.currency,
    orderId: input.orderId,
    sku: input.sku,
    reason: input.reason || "credit applied locally — no purchase",
    live: false,
    dryRun: true,
    createdAt: account.updatedAt,
  };
  entries.push(entry);
  return supplierOk({ account: snapshot(account), entry }, "CREDIT_APPLIED_DRY_RUN");
}

export function listSupplierCreditEntries(supplierId?: string): SupplierEngineResult<SupplierCreditEntry[]> {
  const rows = supplierId ? entries.filter((e) => e.supplierId === supplierId) : [...entries];
  return supplierOk(rows);
}

export function getSupplierCreditBalance(supplierId: string): SupplierEngineResult<{
  supplierId: string;
  balance: number;
  available: number;
  currency: string;
  realMoneyMovement: false;
}> {
  const account = accounts.get(supplierId);
  if (!account) return supplierFail("CREDIT_ACCOUNT_MISSING");
  const snap = snapshot(account);
  return supplierOk({
    supplierId,
    balance: snap.balance,
    available: snap.available,
    currency: snap.currency,
    realMoneyMovement: false,
  });
}
