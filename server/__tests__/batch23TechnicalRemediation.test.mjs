import { describe, it, expect, afterEach } from "vitest";
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";

const require = createRequire(import.meta.url);
const Database = require("better-sqlite3");
const schema = require("../lib/pricing/isolatedOfferSchema.js");
const flow = require("../lib/supplier/sandboxPimOfferFlow.js");

const workerPath = path.resolve("server/__tests__/fixtures/batch21SandboxWorker.cjs");
const directories = [];

afterEach(() => {
  while (directories.length) rmSync(directories.pop(), { recursive: true, force: true });
});

function tempFile() {
  const directory = mkdtempSync(path.join(os.tmpdir(), "buzzard-batch23-"));
  directories.push(directory);
  const file = path.join(directory, "sandbox.db");
  const db = new Database(file);
  db.exec(`
    CREATE TABLE pim_core_products (
      id TEXT PRIMARY KEY, sku TEXT NOT NULL, ean TEXT, gtin TEXT, mpn TEXT,
      manufacturer TEXT, title TEXT, price REAL, currency TEXT, purchase_price REAL
    );
  `);
  flow.insertShelfProduct(db, {
    id: "prod-1", sku: "BUZ-1", ean: "4006381333931", title: "Shelf item", price: 49, currency: "EUR",
  });
  schema.applyIsolatedOfferSchema(db, { isolated: true });
  db.close();
  return file;
}

function runWorker(input) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [workerPath, JSON.stringify(input)], {
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    child.stdout.on("data", (chunk) => { stdout += chunk.toString(); });
    child.on("error", reject);
    child.on("exit", (code) => resolve({ code, stdout }));
  });
}

const record = {
  supplierSku: "A-1",
  ean: "4006381333931",
  purchaseAmount: 20,
  purchaseCurrency: "EUR",
};

describe("Batch 23 lock code, retry bound, and revision integrity", () => {
  it("returns SQLITE_BUSY from another process and does not retry SQLITE_LOCKED", async () => {
    expect(flow.isRetryableLock({ code: "SQLITE_BUSY" })).toBe(true);
    expect(flow.isRetryableLock({ code: "SQLITE_BUSY_SNAPSHOT" })).toBe(true);
    expect(flow.isRetryableLock({ code: "SQLITE_LOCKED" })).toBe(false);
    expect(flow.retryPauseMs(4)).toBe(160);

    const file = tempFile();
    const holder = new Database(file);
    holder.pragma("busy_timeout = 0");
    holder.exec("BEGIN IMMEDIATE");
    const child = await runWorker({
      file,
      supplierId: "mock",
      authorizedSupplierIds: ["mock"],
      idempotencyKey: "locked-process",
      busyTimeout: 0,
      busyAttempts: 1,
      record,
    });
    holder.exec("ROLLBACK");
    holder.close();
    const parsed = JSON.parse(child.stdout.trim());
    expect(parsed.ok).toBe(false);
    expect(parsed.error).toBe("SQLITE_BUSY");
    expect(parsed.error).not.toBe("SQLITE_LOCKED");
    expect(parsed.attempts).toBe(1);
    const db = new Database(file, { readonly: true });
    expect(db.prepare("SELECT COUNT(*) AS n FROM supplier_offers").get().n).toBe(0);
    expect(db.prepare("SELECT COUNT(*) AS n FROM sandbox_idempotency").get().n).toBe(0);
    expect(db.prepare("SELECT COUNT(*) AS n FROM sandbox_offer_revisions").get().n).toBe(0);
    db.close();
  });

  it("stops after five busy attempts and a later create keeps one revision", async () => {
    const file = tempFile();
    const holder = new Database(file);
    holder.pragma("busy_timeout = 0");
    holder.exec("BEGIN IMMEDIATE");
    const importer = new Database(file);
    importer.pragma("busy_timeout = 0");
    const exhausted = flow.runSandboxOfferImport(importer, {
      sandboxAuthorization: true,
      supplierId: "mock",
      authorizedSupplierIds: ["mock"],
      idempotencyKey: "five",
      record,
    });
    expect(exhausted.error).toBe("SQLITE_BUSY");
    expect(exhausted.attempts).toBe(5);
    expect(importer.prepare("SELECT COUNT(*) AS n FROM supplier_offers").get().n).toBe(0);
    expect(importer.prepare("SELECT COUNT(*) AS n FROM sandbox_offer_revisions").get().n).toBe(0);
    holder.exec("ROLLBACK");
    holder.close();

    const created = flow.runSandboxOfferImport(importer, {
      sandboxAuthorization: true,
      supplierId: "mock",
      authorizedSupplierIds: ["mock"],
      idempotencyKey: "five",
      record,
    });
    const conflict = flow.runSandboxOfferImport(importer, {
      sandboxAuthorization: true,
      supplierId: "mock",
      authorizedSupplierIds: ["mock"],
      idempotencyKey: "five-other",
      record: { ...record, purchaseAmount: 44 },
    });
    const replay = flow.runSandboxOfferImport(importer, {
      sandboxAuthorization: true,
      supplierId: "mock",
      authorizedSupplierIds: ["mock"],
      idempotencyKey: "five",
      record: { ...record, purchaseAmount: 99 },
    });
    expect(created.action).toBe("created");
    expect(conflict.error).toBe("conflicting_offer_update");
    expect(conflict.previous.purchaseAmount).toBe(20);
    expect(replay.idempotent).toBe(true);
    expect(importer.prepare("SELECT purchase_amount FROM supplier_offers").get().purchase_amount).toBe(20);
    expect(importer.prepare("SELECT COUNT(*) AS n FROM supplier_offers").get().n).toBe(1);
    expect(importer.prepare("SELECT purchase_amount FROM sandbox_offer_revisions").get().purchase_amount).toBe(20);
    expect(importer.prepare("SELECT price FROM pim_core_products").get().price).toBe(49);
    importer.close();
  });
});
