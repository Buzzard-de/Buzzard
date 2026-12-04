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
  const directory = mkdtempSync(path.join(os.tmpdir(), "buzzard-batch22-"));
  directories.push(directory);
  const file = path.join(directory, "sandbox.db");
  const db = new Database(file);
  seed(db);
  schema.applyIsolatedOfferSchema(db, { isolated: true });
  db.close();
  return file;
}

function seed(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS pim_core_products (
      id TEXT PRIMARY KEY,
      sku TEXT NOT NULL,
      ean TEXT,
      gtin TEXT,
      mpn TEXT,
      manufacturer TEXT,
      title TEXT,
      price REAL,
      currency TEXT,
      purchase_price REAL
    );
  `);
  const existing = db.prepare("SELECT id FROM pim_core_products WHERE id = 'prod-1'").get();
  if (!existing) {
    flow.insertShelfProduct(db, {
      id: "prod-1",
      sku: "BUZ-1",
      ean: "4006381333931",
      title: "Shelf item",
      price: 49,
      currency: "EUR",
    });
  }
}

function importOffer(db, record, extra = {}) {
  return flow.runSandboxOfferImport(db, {
    sandboxAuthorization: true,
    supplierId: extra.supplierId || "mock",
    authorizedSupplierIds: extra.authorizedSupplierIds || ["mock", "sandbox-b"],
    idempotencyKey: extra.idempotencyKey,
    updateOffer: extra.updateOffer === true,
    expectedPurchaseAmount: extra.expectedPurchaseAmount,
    expectedPurchaseCurrency: extra.expectedPurchaseCurrency,
    failBeforeCommit: extra.failBeforeCommit === true,
    record,
  });
}

function runWorker(input) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [workerPath, JSON.stringify(input)], {
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString();
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });
    child.on("error", reject);
    child.on("exit", (code, signal) => resolve({ code, signal, stdout, stderr, pid: child.pid }));
  });
}

function offerAmount(db, supplierId) {
  return db.prepare(
    "SELECT purchase_amount, purchase_currency FROM supplier_offers WHERE supplier_id = ? AND supplier_sku = 'A-1'"
  ).get(supplierId);
}

describe("Batch 22 offer identity, commit boundary, and retry", () => {
  it("rejects a changed amount, keeps the revision, and updates only with the expected amount", () => {
    const db = new Database(":memory:");
    seed(db);
    schema.applyIsolatedOfferSchema(db, { isolated: true });
    const created = importOffer(db, {
      supplierSku: "A-1", ean: "4006381333931", purchaseAmount: 20, purchaseCurrency: "EUR",
    }, { idempotencyKey: "create" });
    const sameKey = importOffer(db, {
      supplierSku: "A-1", ean: "4006381333931", purchaseAmount: 99, purchaseCurrency: "EUR",
    }, { idempotencyKey: "create" });
    const sameTerms = importOffer(db, {
      supplierSku: "A-1", ean: "4006381333931", purchaseAmount: 20, purchaseCurrency: "EUR",
    }, { idempotencyKey: "same-terms" });
    const changed = importOffer(db, {
      supplierSku: "A-1", ean: "4006381333931", purchaseAmount: 30, purchaseCurrency: "EUR",
    }, { idempotencyKey: "changed" });
    const stale = importOffer(db, {
      supplierSku: "A-1", ean: "4006381333931", purchaseAmount: 30, purchaseCurrency: "EUR",
    }, {
      idempotencyKey: "stale",
      updateOffer: true,
      expectedPurchaseAmount: 19,
      expectedPurchaseCurrency: "EUR",
    });
    const missingExpected = importOffer(db, {
      supplierSku: "A-1", ean: "4006381333931", purchaseAmount: 30, purchaseCurrency: "EUR",
    }, { idempotencyKey: "missing-expected", updateOffer: true });
    expect(created.action).toBe("created");
    expect(sameKey.idempotent).toBe(true);
    expect(sameKey.purchaseAmount).toBe(20);
    expect(sameTerms.action).toBe("duplicate");
    expect(changed.error).toBe("conflicting_offer_update");
    expect(changed.previous.purchaseAmount).toBe(20);
    expect(stale.error).toBe("stale_offer");
    expect(missingExpected.error).toBe("expected_offer_required");
    expect(offerAmount(db, "mock")).toEqual({ purchase_amount: 20, purchase_currency: "EUR" });
    expect(db.prepare("SELECT purchase_amount FROM sandbox_offer_revisions WHERE version = 1").get().purchase_amount).toBe(20);

    const updated = importOffer(db, {
      supplierSku: "A-1", ean: "4006381333931", purchaseAmount: 30, purchaseCurrency: "EUR",
    }, {
      idempotencyKey: "intentional",
      updateOffer: true,
      expectedPurchaseAmount: 20,
      expectedPurchaseCurrency: "EUR",
    });
    expect(updated.action).toBe("updated");
    expect(offerAmount(db, "mock").purchase_amount).toBe(30);
    expect(db.prepare("SELECT purchase_amount FROM sandbox_offer_revisions ORDER BY version").all())
      .toEqual([{ purchase_amount: 20 }, { purchase_amount: 30 }]);
    const audit = db.prepare("SELECT result, detail_json FROM sandbox_import_audit WHERE result = 'rejected'").all();
    expect(audit.length).toBeGreaterThan(0);
    expect(JSON.parse(audit[0].detail_json).reason).toBe("different_terms_without_update");

    const other = importOffer(db, {
      supplierSku: "A-1", ean: "4006381333931", purchaseAmount: 18, purchaseCurrency: "USD",
    }, { supplierId: "sandbox-b", idempotencyKey: "other-supplier" });
    expect(other.action).toBe("created");
    expect(offerAmount(db, "mock").purchase_amount).toBe(30);
    expect(offerAmount(db, "sandbox-b")).toEqual({ purchase_amount: 18, purchase_currency: "USD" });
    expect(db.prepare("SELECT price FROM pim_core_products").get().price).toBe(49);
  });

  it("keeps one amount when two processes submit different keys", async () => {
    const file = tempFile();
    const [left, right] = await Promise.all([
      runWorker({
        file,
        supplierId: "mock",
        authorizedSupplierIds: ["mock"],
        idempotencyKey: "left",
        record: { supplierSku: "A-1", ean: "4006381333931", purchaseAmount: 20, purchaseCurrency: "EUR" },
      }),
      runWorker({
        file,
        supplierId: "mock",
        authorizedSupplierIds: ["mock"],
        idempotencyKey: "right",
        record: { supplierSku: "A-1", ean: "4006381333931", purchaseAmount: 44, purchaseCurrency: "EUR" },
      }),
    ]);
    const pair = [JSON.parse(left.stdout.trim()), JSON.parse(right.stdout.trim())];
    const created = pair.find((item) => item.action === "created");
    const rejected = pair.find((item) => item.error === "conflicting_offer_update");
    expect(created.ok).toBe(true);
    expect(rejected.previous.purchaseAmount).toBe(created.purchaseAmount);
    const db = new Database(file, { readonly: true });
    expect(db.prepare("SELECT purchase_amount FROM supplier_offers").get().purchase_amount).toBe(created.purchaseAmount);
    expect(db.prepare("SELECT COUNT(*) AS n FROM supplier_offers").get().n).toBe(1);
    expect(db.prepare("SELECT COUNT(*) AS n FROM sandbox_offer_revisions").get().n).toBe(1);
    db.close();
  });

  it("rolls back a forced pre-commit failure and a killed transaction, then retries once", async () => {
    const file = tempFile();
    const db = new Database(file);
    const aborted = importOffer(db, {
      supplierSku: "A-1", ean: "4006381333931", purchaseAmount: 20, purchaseCurrency: "EUR",
    }, { idempotencyKey: "pre-commit", failBeforeCommit: true });
    expect(aborted.error).toBe("commit_boundary_abort");
    expect(aborted.attempts).toBe(1);
    expect(db.prepare("SELECT COUNT(*) AS n FROM supplier_offers").get().n).toBe(0);
    expect(db.prepare("SELECT COUNT(*) AS n FROM sandbox_idempotency").get().n).toBe(0);
    expect(db.prepare("SELECT COUNT(*) AS n FROM sandbox_offer_revisions").get().n).toBe(0);
    db.close();

    const interrupt = spawn(process.execPath, [workerPath, JSON.stringify({ mode: "interrupt-both", file })], {
      stdio: ["ignore", "pipe", "pipe"],
    });
    await new Promise((resolve, reject) => {
      let text = "";
      const onExit = () => reject(new Error("worker exited before insert"));
      interrupt.on("exit", onExit);
      interrupt.stdout.on("data", (chunk) => {
        text += chunk.toString();
        if (text.includes("INSERTED")) {
          interrupt.removeListener("exit", onExit);
          resolve();
        }
      });
    });
    interrupt.kill("SIGKILL");
    await new Promise((resolve) => interrupt.on("exit", resolve));
    const afterKill = new Database(file, { readonly: true });
    expect(afterKill.prepare("SELECT COUNT(*) AS n FROM supplier_offers").get().n).toBe(0);
    expect(afterKill.prepare("SELECT COUNT(*) AS n FROM sandbox_idempotency WHERE idempotency_key = 'interrupt-key'").get().n).toBe(0);
    afterKill.close();

    const committed = await runWorker({
      file,
      supplierId: "mock",
      authorizedSupplierIds: ["mock"],
      idempotencyKey: "after-commit",
      record: { supplierSku: "A-1", ean: "4006381333931", purchaseAmount: 20, purchaseCurrency: "EUR" },
    });
    expect(committed.code).toBe(0);
    const first = JSON.parse(committed.stdout.trim());
    expect(first.action).toBe("created");
    const replay = await runWorker({
      file,
      supplierId: "mock",
      authorizedSupplierIds: ["mock"],
      idempotencyKey: "after-commit",
      record: { supplierSku: "A-1", ean: "4006381333931", purchaseAmount: 77, purchaseCurrency: "EUR" },
    });
    const second = JSON.parse(replay.stdout.trim());
    expect(second.idempotent).toBe(true);
    expect(second.correlationId).toBe(first.correlationId);
    const check = new Database(file, { readonly: true });
    expect(check.prepare("SELECT purchase_amount FROM supplier_offers").get().purchase_amount).toBe(20);
    expect(check.prepare("SELECT COUNT(*) AS n FROM sandbox_idempotency WHERE idempotency_key = 'after-commit'").get().n).toBe(1);
    check.close();
  });

  it("exhausts five busy attempts without a duplicate, then one retry commits", async () => {
    expect(flow.isRetryableLock({ code: "SQLITE_BUSY" })).toBe(true);
    expect(flow.isRetryableLock({ code: "SQLITE_LOCKED" })).toBe(false);
    expect(flow.isRetryableLock({ code: "SQLITE_CONSTRAINT" })).toBe(false);
    expect(flow.retryPauseMs(1)).toBe(40);
    expect(flow.retryPauseMs(4)).toBe(160);

    const file = tempFile();
    const holder = new Database(file);
    holder.pragma("busy_timeout = 0");
    holder.exec("BEGIN IMMEDIATE");
    const exhausted = await runWorker({
      file,
      supplierId: "mock",
      authorizedSupplierIds: ["mock"],
      idempotencyKey: "busy-key",
      busyTimeout: 0,
      busyAttempts: 5,
      record: { supplierSku: "A-1", ean: "4006381333931", purchaseAmount: 20, purchaseCurrency: "EUR" },
    });
    const failed = JSON.parse(exhausted.stdout.trim());
    expect(failed.ok).toBe(false);
    expect(failed.error).toBe("SQLITE_BUSY");
    expect(failed.attempts).toBe(5);
    holder.exec("ROLLBACK");
    holder.close();
    const empty = new Database(file, { readonly: true });
    expect(empty.prepare("SELECT COUNT(*) AS n FROM supplier_offers").get().n).toBe(0);
    expect(empty.prepare("SELECT COUNT(*) AS n FROM sandbox_idempotency").get().n).toBe(0);
    empty.close();

    const recovered = await runWorker({
      file,
      supplierId: "mock",
      authorizedSupplierIds: ["mock"],
      idempotencyKey: "busy-key",
      record: { supplierSku: "A-1", ean: "4006381333931", purchaseAmount: 20, purchaseCurrency: "EUR" },
    });
    expect(JSON.parse(recovered.stdout.trim()).action).toBe("created");
    const duplicate = await runWorker({
      file,
      supplierId: "mock",
      authorizedSupplierIds: ["mock"],
      idempotencyKey: "busy-key",
      record: { supplierSku: "A-1", ean: "4006381333931", purchaseAmount: 88, purchaseCurrency: "EUR" },
    });
    expect(JSON.parse(duplicate.stdout.trim()).idempotent).toBe(true);
    const db = new Database(file, { readonly: true });
    expect(db.prepare("SELECT COUNT(*) AS n FROM supplier_offers").get().n).toBe(1);
    expect(db.prepare("SELECT purchase_amount FROM supplier_offers").get().purchase_amount).toBe(20);
    db.close();
  });

  it("adds the revision table to an older sandbox file without changing offer columns or the shelf price", () => {
    const db = new Database(":memory:");
    seed(db);
    db.exec(`
      CREATE TABLE supplier_offers (
        id TEXT PRIMARY KEY,
        product_id TEXT,
        supplier_id TEXT NOT NULL,
        supplier_sku TEXT NOT NULL,
        purchase_amount REAL,
        purchase_currency TEXT,
        price_basis TEXT NOT NULL DEFAULT 'UNKNOWN' CHECK (price_basis IN ('NET','GROSS','UNKNOWN')),
        recommended_amount REAL,
        recommended_currency TEXT,
        source TEXT,
        recorded_at TEXT,
        offer_status TEXT NOT NULL DEFAULT 'STAGED' CHECK (offer_status IN ('STAGED','ACTIVE','REJECTED','REVIEW')),
        UNIQUE (supplier_id, supplier_sku)
      );
    `);
    const before = schema.snapshotProductPrices(db);
    schema.applyIsolatedOfferSchema(db, { isolated: true });
    schema.applyIsolatedOfferSchema(db, { isolated: true });
    expect(schema.snapshotProductPrices(db)).toEqual(before);
    expect(db.prepare("PRAGMA table_info(supplier_offers)").all().map((column) => column.name))
      .toEqual(schema.EXPECTED_COLUMNS.supplier_offers);
    expect(db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'sandbox_offer_revisions'").get().name)
      .toBe("sandbox_offer_revisions");

    const broken = new Database(":memory:");
    broken.exec("CREATE VIEW sandbox_offer_revisions AS SELECT 1 AS id");
    expect(() => schema.applyIsolatedOfferSchema(broken, { isolated: true })).toThrow();
    expect(broken.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'supplier_offers'").get()).toBeUndefined();
  });
});
