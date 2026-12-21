process.env.BUZZARD_SALES_ENABLED = "0";
process.env.STOCK_BUY = "BLOCKED";

import { spawn } from "child_process";
import { createRequire } from "module";
import fs from "fs";
import os from "os";
import path from "path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

type FinalWaveRouteHandler = (req: unknown, res: unknown) => unknown;

const require = createRequire(import.meta.url);
const inventory = require("./persistentInventory.js");
const plugin = require("../../server/plugins/finalWaveG03InventoryPlugin.js");
const { assertIsolatedPath } = require("../../server/lib/finalWave/pathGuard.js");

const TIRE = {
  productId: "reifen-pilot-sport",
  supplierId: "TEST_SUPPLIER_A",
  supplierOfferId: "TSA-TIRE-225-45-17",
  supplierSku: "TSA-TIRE-225-45-17",
};

let dbPath = "";

function tempDbPath(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "buzzard-g03-inventory-"));
  return path.join(dir, "g03-inventory.sqlite");
}

function seedStock(quantity: number, extra: Record<string, unknown> = {}) {
  return inventory.syncSupplierStockLocal({
    supplierId: TIRE.supplierId,
    records: [
      {
        productId: TIRE.productId,
        supplierSku: TIRE.supplierSku,
        supplierOfferId: TIRE.supplierOfferId,
        rawQuantity: quantity,
        bufferValue: 0,
        ean: "4012345678901",
        ...extra,
      },
    ],
  });
}

function invokePlugin(method: string, routePath: string, payload: { query?: Record<string, string>; body?: unknown } = {}) {
  const routes: Record<string, FinalWaveRouteHandler> = {};
  plugin.register({
    get(p: string, handler: FinalWaveRouteHandler) {
      routes[`GET ${p}`] = handler;
    },
    post(p: string, handler: FinalWaveRouteHandler) {
      routes[`POST ${p}`] = handler;
    },
  });
  const handler = routes[`${method} ${routePath}`];
  if (!handler) throw new Error(`missing route ${method} ${routePath}`);
  let statusCode = 200;
  let body: unknown;
  const res = {
    status(code: number) {
      statusCode = code;
      return this;
    },
    json(value: unknown) {
      body = value;
    },
  };
  handler({ query: payload.query || {}, body: payload.body || {} }, res);
  return { statusCode, body: body as Record<string, unknown> };
}

function runWorker(input: Record<string, unknown>): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [path.join(__dirname, "concurrentReserveWorker.js"), JSON.stringify(input)], {
      cwd: path.resolve(__dirname, "../.."),
      env: { ...process.env, BUZZARD_SALES_ENABLED: "0", STOCK_BUY: "BLOCKED" },
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => {
      stdout += String(chunk);
    });
    child.stderr.on("data", (chunk) => {
      stderr += String(chunk);
    });
    child.on("error", reject);
    child.on("close", () => {
      try {
        resolve(JSON.parse(stdout || "{}"));
      } catch (error) {
        reject(new Error(`worker parse failed: ${stdout} ${stderr} ${String(error)}`));
      }
    });
  });
}

describe("Inventory Engine final wave (isolated persistent, not LIVE)", () => {
  beforeEach(() => {
    dbPath = tempDbPath();
    process.env.BUZZARD_FINAL_WAVE_G03_DB = dbPath;
    inventory.closePersistentStore();
    inventory.openInventoryStore(dbPath);
    inventory.resetPersistentRuntime();
  });

  afterEach(() => {
    inventory.closePersistentStore();
  });

  it("opens only an isolated sqlite path and refuses protected catalogs", () => {
    expect(inventory.getPersistentStorePath()).toBe(path.resolve(dbPath));
    expect(fs.existsSync(dbPath)).toBe(true);
    expect(() => assertIsolatedPath("/workspace/server/data/buzzard.db")).toThrow(/PROTECTED_PATH_REFUSED/);
    expect(() => inventory.openInventoryStore("/workspace/server/data/buzzard.db")).toThrow(/PROTECTED_PATH_REFUSED/);
  });

  it("keeps STOCK_BUY blocked and requestStockBuy purchased false", () => {
    const safety = inventory.getInventorySafetyState();
    expect(safety.ok).toBe(true);
    expect(safety.live).toBe(false);
    expect(safety.dryRun).toBe(true);
    expect(safety.stockBuy).toBe("BLOCKED");
    expect(safety.purchased).toBe(false);

    const buy = inventory.requestStockBuy({ sku: TIRE.supplierSku, quantity: 4 });
    expect(buy.ok).toBe(false);
    expect(buy.code).toBe("STOCK_BUY_BLOCKED");
    expect(buy.live).toBe(false);
    expect(buy.purchased).toBe(false);
    expect(buy.data.purchased).toBe(false);
  });

  it("persists local supplier stock across store reopen", () => {
    const synced = seedStock(12);
    expect(synced.ok).toBe(true);
    expect(synced.live).toBe(false);
    expect(synced.data.purchased).toBe(false);
    expect(synced.data.productsUpdated).toBe(1);

    inventory.closePersistentStore();
    inventory.openInventoryStore(dbPath);

    const availability = inventory.getStockAvailability({ productId: TIRE.productId, quantity: 12 });
    expect(availability.ok).toBe(true);
    expect(availability.live).toBe(false);
    expect(availability.data.available).toBe(true);
    expect(availability.data.saleableQuantity).toBe(12);
  });

  it("rejects reservation without an orderId and still reserves with an order", () => {
    seedStock(8);
    const orderless = inventory.reserveStock({ ...TIRE, quantity: 1 });
    expect(orderless.ok).toBe(false);
    expect(orderless.code).toBe("ORDER_ID_REQUIRED");
    expect(orderless.data).toBeUndefined();

    const blank = inventory.reserveStock({ ...TIRE, quantity: 1, orderId: "  " });
    expect(blank.ok).toBe(false);
    expect(blank.code).toBe("ORDER_ID_REQUIRED");

    const store = require("./persistentStore.js").openPersistentStore(dbPath);
    const rows = store.prepare(`SELECT reservation_id FROM reservations`).all();
    expect(rows).toEqual([]);

    const ordered = inventory.reserveStock({ ...TIRE, quantity: 1, orderId: "ORD-COORD-1" });
    expect(ordered.ok).toBe(true);
    expect(ordered.code).toBe("RESERVED");
    expect(ordered.data.orderId).toBe("ORD-COORD-1");
    expect(ordered.data.status).toBe("ACTIVE");
  });

  it("writes a stock change ledger and product/order identity links", () => {
    seedStock(8);
    const reserved = inventory.reserveStock({ ...TIRE, quantity: 2, orderId: "ORD-LINK-1" });
    expect(reserved.ok).toBe(true);
    expect(reserved.data.isSupplierConfirmed).toBe(false);

    const ledger = inventory.listStockLedger({ productId: TIRE.productId });
    expect(ledger.data.some((row: { changeType: string }) => row.changeType === "STOCK_CREATE" || row.changeType === "STOCK_SYNC")).toBe(true);
    expect(ledger.data.some((row: { changeType: string; orderId?: string }) => row.changeType === "RESERVE" && row.orderId === "ORD-LINK-1")).toBe(true);

    const links = inventory.listIdentityLinks({ productId: TIRE.productId });
    expect(links.data.some((row: { linkType: string; sku?: string }) => row.linkType === "PRODUCT_SKU" && row.sku === TIRE.supplierSku)).toBe(true);
    expect(links.data.some((row: { linkType: string; orderId?: string }) => row.linkType === "PRODUCT_ORDER" && row.orderId === "ORD-LINK-1")).toBe(true);

    const released = inventory.releaseStock(reserved.data.reservationId);
    expect(released.ok).toBe(true);
    expect(inventory.getStockAvailability({ productId: TIRE.productId, quantity: 8 }).data.available).toBe(true);
  });

  it("retains last known quantity after a local sync failure", () => {
    seedStock(9);
    const failed = inventory.syncSupplierStockLocal({
      supplierId: TIRE.supplierId,
      records: [
        {
          productId: TIRE.productId,
          supplierSku: TIRE.supplierSku,
          supplierOfferId: TIRE.supplierOfferId,
          syncFailed: true,
          error: "SUPPLIER_UNAVAILABLE",
        },
      ],
    });
    expect(failed.ok).toBe(true);
    const availability = inventory.getStockAvailability({ productId: TIRE.productId });
    expect(availability.data.offers[0].quantity).toBe(9);
    const monitoring = inventory.getInventoryMonitoringSnapshot({ productId: TIRE.productId });
    expect(monitoring.data.syncFailedCount).toBe(1);
    expect(monitoring.live).toBe(false);
  });

  it("detects consistency drift and anomalies without going live", () => {
    seedStock(10);
    inventory.reserveStock({ ...TIRE, quantity: 3, orderId: "ORD-CONS" });
    const healthy = inventory.checkStockConsistency({ productId: TIRE.productId });
    expect(healthy.data.ok).toBe(true);
    expect(healthy.live).toBe(false);

    const store = require("./persistentStore.js").openPersistentStore(dbPath);
    store
      .prepare(
        `UPDATE stock_records SET reserved_quantity = 0, saleable_quantity = 99
         WHERE product_id = ? AND supplier_id = ? AND supplier_offer_id = ?`
      )
      .run(TIRE.productId, TIRE.supplierId, TIRE.supplierOfferId);

    const broken = inventory.checkStockConsistency({ productId: TIRE.productId });
    expect(broken.data.ok).toBe(false);
    const anomalies = inventory.detectInventoryAnomalies({ productId: TIRE.productId });
    expect(anomalies.live).toBe(false);
    expect(anomalies.data.anomalies.some((item: { code: string }) => item.code === "RESERVED_QUANTITY_MISMATCH")).toBe(true);

    const repaired = inventory.repairStockConsistency({ productId: TIRE.productId });
    expect(repaired.data.ok).toBe(true);
  });

  it("does not oversell under concurrent reservations", async () => {
    seedStock(10);
    inventory.closePersistentStore();

    const attempts = 24;
    const results = await Promise.all(
      Array.from({ length: attempts }, (_, index) =>
        runWorker({
          dbPath,
          ...TIRE,
          quantity: 1,
          orderId: `ORD-CONC-${index}`,
        })
      )
    );

    const successes = results.filter((result) => result.ok === true);
    const failures = results.filter((result) => result.ok !== true);
    expect(successes).toHaveLength(10);
    expect(failures.length).toBe(14);
    expect(successes.every((result) => result.live === false && result.purchased === false)).toBe(true);

    inventory.openInventoryStore(dbPath);
    const availability = inventory.getStockAvailability({ productId: TIRE.productId, quantity: 1 });
    expect(availability.data.saleableQuantity).toBe(0);
    expect(availability.data.available).toBe(false);
    const records = inventory.listPersistentRecords({ productId: TIRE.productId });
    expect(records.data[0].reservedQuantity).toBe(10);
    expect(records.data[0].reservedQuantity).toBeLessThanOrEqual(records.data[0].quantity);
    const consistency = inventory.checkStockConsistency({ productId: TIRE.productId });
    expect(consistency.data.ok).toBe(true);
  });

  it("serves HTTP plugin routes with live false", () => {
    seedStock(6);
    const health = invokePlugin("GET", "/api/final-wave/inventory");
    expect(health.body.live).toBe(false);
    expect(health.body.dryRun).toBe(true);
    expect(health.body.stockBuy).toBe("BLOCKED");

    const availability = invokePlugin("GET", "/api/final-wave/inventory/availability", {
      query: { productId: TIRE.productId, quantity: "2" },
    });
    expect(availability.body.live).toBe(false);
    expect((availability.body.data as { available: boolean }).available).toBe(true);

    const reserved = invokePlugin("POST", "/api/final-wave/inventory/reserve", {
      body: { ...TIRE, quantity: 2, orderId: "ORD-HTTP-1" },
    });
    expect(reserved.body.ok).toBe(true);
    expect(reserved.body.live).toBe(false);
    const reservationId = (reserved.body.data as { reservationId: string }).reservationId;

    const monitoring = invokePlugin("GET", "/api/final-wave/inventory/monitoring", {
      query: { productId: TIRE.productId },
    });
    expect(monitoring.body.live).toBe(false);
    expect((monitoring.body.data as { reservedUnits: number }).reservedUnits).toBe(2);

    const consistency = invokePlugin("GET", "/api/final-wave/inventory/consistency", {
      query: { productId: TIRE.productId },
    });
    expect(consistency.body.live).toBe(false);
    expect((consistency.body.data as { ok: boolean }).ok).toBe(true);

    const anomaly = invokePlugin("GET", "/api/final-wave/inventory/anomaly", {
      query: { productId: TIRE.productId },
    });
    expect(anomaly.body.live).toBe(false);

    const released = invokePlugin("POST", "/api/final-wave/inventory/release", {
      body: { reservationId },
    });
    expect(released.body.ok).toBe(true);
    expect(released.body.live).toBe(false);

    const buy = invokePlugin("POST", "/api/final-wave/inventory/stock-buy", {
      body: { sku: TIRE.supplierSku, quantity: 1 },
    });
    expect(buy.statusCode).toBe(403);
    expect(buy.body.ok).toBe(false);
    expect(buy.body.purchased).toBe(false);
    expect(buy.body.live).toBe(false);
  });
});
