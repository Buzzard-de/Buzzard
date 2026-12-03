import { describe, it, expect, afterEach } from "vitest";
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, symlinkSync } from "node:fs";
import os from "node:os";
import path from "node:path";

const require = createRequire(import.meta.url);
const Database = require("better-sqlite3");
const schema = require("../lib/pricing/isolatedOfferSchema.js");
const harness = require("../lib/supplier/sandboxIntegrationHarness.js");
const flow = require("../lib/supplier/sandboxPimOfferFlow.js");

const workerPath = path.resolve("server/__tests__/fixtures/batch21SandboxWorker.cjs");
const directories = [];

afterEach(() => {
  while (directories.length) rmSync(directories.pop(), { recursive: true, force: true });
});

function tempDir() {
  const directory = mkdtempSync(path.join(os.tmpdir(), "buzzard-batch21-"));
  directories.push(directory);
  return directory;
}

function prepareFile() {
  const file = path.join(tempDir(), "sandbox.db");
  const db = new Database(file);
  db.exec(`
    CREATE TABLE pim_core_products (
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
  flow.insertShelfProduct(db, {
    id: "prod-1",
    sku: "BUZ-1",
    ean: "4006381333931",
    title: "Shelf item",
    price: 49,
    currency: "EUR",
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
    let stderr = "";
    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString();
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });
    child.on("error", reject);
    child.on("exit", (code, signal) => {
      resolve({ code, signal, stdout, stderr });
    });
  });
}

describe("Batch 21 sandbox concurrency and path isolation", () => {
  it("refuses live aliases without opening the catalog", () => {
    const live = schema.liveCatalogPath();
    const cases = [
      live,
      "server/data/buzzard.db",
      "./server/data/buzzard.db",
      "server/data/../data/buzzard.db",
      `file:${live}?mode=ro`,
    ];
    for (const name of cases) {
      let caught = null;
      try {
        schema.applyIsolatedOfferSchema({ name }, { isolated: true });
      } catch (error) {
        caught = error;
      }
      expect(caught?.code).toBe("live_database_refused");
    }
    expect(schema.classifyDatabaseLocation(path.resolve("server/data/other.db")).code).toBe("catalog_directory_refused");
    const link = path.join(tempDir(), "catalog-alias.db");
    symlinkSync(live, link);
    expect(schema.classifyDatabaseLocation(link).code).toBe("live_database_refused");
    const previous = process.env.BUZZARD_DB_PATH;
    process.env.BUZZARD_DB_PATH = "/var/data/buzzard.db";
    try {
      expect(schema.classifyDatabaseLocation("/var/data/buzzard.db").code).toBe("configured_database_refused");
      expect(schema.classifyDatabaseLocation(":memory:").ok).toBe(true);
    } finally {
      if (previous === undefined) delete process.env.BUZZARD_DB_PATH;
      else process.env.BUZZARD_DB_PATH = previous;
    }
    expect(() => harness.assertDisposable({ name: path.resolve("server/data/other.db") })).toThrow(/disposable_path_required/);
  });

  it("keeps one offer when two processes use the same idempotency key", async () => {
    const file = prepareFile();
    const record = {
      supplierSku: "A-1",
      ean: "4006381333931",
      purchaseAmount: 20,
      purchaseCurrency: "EUR",
    };
    const other = { ...record, purchaseAmount: 99 };
    const [first, second] = await Promise.all([
      runWorker({
        file,
        supplierId: "mock",
        authorizedSupplierIds: ["mock"],
        idempotencyKey: "same-key",
        record,
      }),
      runWorker({
        file,
        supplierId: "mock",
        authorizedSupplierIds: ["mock"],
        idempotencyKey: "same-key",
        record: other,
      }),
    ]);
    expect(first.code).toBe(0);
    expect(second.code).toBe(0);
    const left = JSON.parse(first.stdout.trim());
    const right = JSON.parse(second.stdout.trim());
    expect(left.ok).toBe(true);
    expect(right.ok).toBe(true);
    expect(left.correlationId).toBe(right.correlationId);
    expect(left.offerId).toBe(right.offerId);
    const db = new Database(file, { readonly: true });
    const offers = db.prepare("SELECT purchase_amount, purchase_currency FROM supplier_offers").all();
    const shelf = db.prepare("SELECT price, purchase_price FROM pim_core_products").get();
    const keys = db.prepare("SELECT COUNT(*) AS n FROM sandbox_idempotency").get().n;
    db.close();
    expect([20, 99]).toContain(offers[0].purchase_amount);
    expect(offers[0].purchase_currency).toBe("EUR");
    expect(keys).toBe(1);
    expect(shelf).toEqual({ price: 49, purchase_price: null });
    expect([left, right].some((result) => result.idempotent === true)).toBe(true);
  });

  it("serializes two keys and two suppliers onto one shelf price", async () => {
    const file = prepareFile();
    const base = {
      file,
      authorizedSupplierIds: ["mock", "sandbox-b"],
      record: {
        ean: "4006381333931",
        purchaseCurrency: "EUR",
      },
    };
    const [sameSku, otherSupplier] = await Promise.all([
      runWorker({
        ...base,
        supplierId: "mock",
        idempotencyKey: "sku-a",
        record: { ...base.record, supplierSku: "A-1", purchaseAmount: 20 },
      }),
      runWorker({
        ...base,
        supplierId: "mock",
        idempotencyKey: "sku-b",
        record: { ...base.record, supplierSku: "A-1", purchaseAmount: 21 },
      }),
    ]);
    expect(sameSku.code).toBe(0);
    expect(otherSupplier.code).toBe(0);
    const pair = [JSON.parse(sameSku.stdout.trim()), JSON.parse(otherSupplier.stdout.trim())];
    const created = pair.find((item) => item.action === "created");
    const rejected = pair.find((item) => item.error === "conflicting_offer_update");
    expect(created?.ok).toBe(true);
    expect(rejected?.previous?.purchaseAmount).toBe(created.purchaseAmount);
    const usd = await runWorker({
      file,
      supplierId: "sandbox-b",
      authorizedSupplierIds: ["mock", "sandbox-b"],
      idempotencyKey: "sku-usd",
      record: {
        supplierSku: "B-9",
        ean: "4006381333931",
        purchaseAmount: 18,
        purchaseCurrency: "USD",
      },
    });
    expect(usd.code).toBe(0);
    const db = new Database(file, { readonly: true });
    expect(db.prepare("SELECT purchase_amount FROM supplier_offers WHERE supplier_id = 'mock'").get().purchase_amount).toBe(created.purchaseAmount);
    expect(db.prepare("SELECT COUNT(*) AS n FROM supplier_offers WHERE supplier_id = 'mock'").get().n).toBe(1);
    expect(db.prepare("SELECT COUNT(*) AS n FROM supplier_offers").get().n).toBe(2);
    expect(db.prepare("SELECT COUNT(*) AS n FROM sandbox_idempotency").get().n).toBe(3);
    expect(db.prepare("SELECT price FROM pim_core_products").get().price).toBe(49);
    db.close();
  });

  it("retries a busy lock and rolls back a killed write", async () => {
    const file = prepareFile();
    const holder = new Database(file);
    holder.pragma("busy_timeout = 0");
    holder.exec("BEGIN IMMEDIATE");
    const child = runWorker({
      file,
      supplierId: "mock",
      authorizedSupplierIds: ["mock"],
      idempotencyKey: "after-lock",
      busyTimeout: 30,
      busyAttempts: 8,
      record: {
        supplierSku: "A-1",
        ean: "4006381333931",
        purchaseAmount: 20,
        purchaseCurrency: "EUR",
      },
    });
    await new Promise((resolve) => setTimeout(resolve, 120));
    holder.exec("ROLLBACK");
    holder.close();
    const recovered = await child;
    expect(recovered.code).toBe(0);
    const parsed = JSON.parse(recovered.stdout.trim());
    expect(parsed.ok).toBe(true);

    const interrupt = spawn(process.execPath, [workerPath, JSON.stringify({ mode: "interrupt", file })], {
      stdio: ["ignore", "pipe", "pipe"],
    });
    await new Promise((resolve, reject) => {
      let text = "";
      const onExit = () => reject(new Error("worker exited before insert"));
      interrupt.on("exit", onExit);
      interrupt.on("error", reject);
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
    const db = new Database(file);
    expect(db.prepare("SELECT COUNT(*) AS n FROM supplier_offers WHERE supplier_sku = 'INT-1'").get().n).toBe(0);
    const again = flow.runSandboxOfferImport(db, {
      sandboxAuthorization: true,
      supplierId: "mock",
      authorizedSupplierIds: ["mock"],
      idempotencyKey: "after-kill",
      record: {
        supplierSku: "A-2",
        ean: "4006381333931",
        purchaseAmount: 22,
        purchaseCurrency: "EUR",
      },
    });
    expect(again.ok).toBe(true);
    expect(db.prepare("SELECT price FROM pim_core_products").get().price).toBe(49);
    expect(db.prepare("SELECT COUNT(*) AS n FROM supplier_offers WHERE supplier_sku = 'INT-1'").get().n).toBe(0);
    db.close();
  });

  it("does not attach an offer when two processes see an ambiguous EAN", async () => {
    const file = prepareFile();
    const db = new Database(file);
    flow.insertShelfProduct(db, {
      id: "prod-2",
      sku: "BUZ-2",
      ean: "4006381333931",
      title: "Other shelf",
      price: 40,
      currency: "EUR",
    });
    db.close();
    const [left, right] = await Promise.all([
      runWorker({
        file,
        supplierId: "mock",
        authorizedSupplierIds: ["mock", "sandbox-b"],
        idempotencyKey: "amb-a",
        record: { supplierSku: "A-1", ean: "4006381333931", purchaseAmount: 20, purchaseCurrency: "EUR" },
      }),
      runWorker({
        file,
        supplierId: "sandbox-b",
        authorizedSupplierIds: ["mock", "sandbox-b"],
        idempotencyKey: "amb-b",
        record: { supplierSku: "B-9", ean: "4006381333931", purchaseAmount: 18, purchaseCurrency: "USD" },
      }),
    ]);
    expect(JSON.parse(left.stdout.trim()).error).toBe("ambiguous_ean");
    expect(JSON.parse(right.stdout.trim()).error).toBe("ambiguous_ean");
    const check = new Database(file, { readonly: true });
    expect(check.prepare("SELECT COUNT(*) AS n FROM supplier_offers").get().n).toBe(0);
    expect(check.prepare("SELECT price FROM pim_core_products WHERE id = 'prod-1'").get().price).toBe(49);
    check.close();
  });

  it("leaves no offer or schema when a write or create fails, and a second init is safe", () => {
    const file = prepareFile();
    const db = new Database(file);
    db.exec(`
      CREATE TRIGGER fail_offer BEFORE INSERT ON supplier_offers
      BEGIN
        SELECT RAISE(ABORT, 'offer_abort');
      END;
    `);
    const failed = flow.runSandboxOfferImport(db, {
      sandboxAuthorization: true,
      supplierId: "mock",
      authorizedSupplierIds: ["mock"],
      idempotencyKey: "abort-offer",
      record: {
        supplierSku: "A-1",
        ean: "4006381333931",
        purchaseAmount: 20,
        purchaseCurrency: "EUR",
      },
    });
    expect(failed.ok).toBe(false);
    expect(db.prepare("SELECT COUNT(*) AS n FROM supplier_offers").get().n).toBe(0);
    expect(db.prepare("SELECT COUNT(*) AS n FROM sandbox_idempotency").get().n).toBe(0);
    expect(db.prepare("SELECT price FROM pim_core_products").get().price).toBe(49);
    db.close();

    const broken = new Database(":memory:");
    broken.exec("CREATE VIEW sandbox_idempotency AS SELECT 1 AS idempotency_key");
    expect(() => schema.applyIsolatedOfferSchema(broken, { isolated: true })).toThrow();
    for (const name of ["supplier_offers", "market_prices", "vat_overrides", "sandbox_offer_stage", "sandbox_import_audit", "sandbox_offer_revisions"]) {
      expect(broken.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?").get(name)).toBeUndefined();
    }
    const repeat = new Database(":memory:");
    repeat.exec("CREATE TABLE pim_core_products (id TEXT PRIMARY KEY, sku TEXT, ean TEXT, price REAL, currency TEXT, purchase_price REAL)");
    repeat.prepare("INSERT INTO pim_core_products(id, sku, ean, price, currency, purchase_price) VALUES ('p', 'S', '1', 49, 'EUR', NULL)").run();
    const before = schema.snapshotProductPrices(repeat);
    schema.applyIsolatedOfferSchema(repeat, { isolated: true });
    schema.applyIsolatedOfferSchema(repeat, { isolated: true });
    expect(schema.snapshotProductPrices(repeat)).toEqual(before);
  });
});
