import { createRequire } from "module";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.BUZZARD_SUPPLIER_PERSISTENCE = "0";
  process.env.BUZZARD_SALES_ENABLED = "0";
  process.env.SUPPLIER_NETWORK_ENABLED = "0";
  process.env.SUPPLIER_ORDER_NETWORK_ENABLED = "0";
  process.env.STOCK_BUY = "BLOCKED";
});

import {
  closeG05IsolatedStore,
  listG05Offers,
  requestFinalWaveStockBuy,
  resetG05IsolatedStore,
  syncSupplierStockLocalDryRun,
  TEST_SUPPLIER_ID,
} from "./index";
import { makeTempG05StorePath } from "./isolatedPersistence";
import {
  clearAllReservations,
  clearStockRegistry,
  getStockRecord,
  listReservations,
  listStockRecords,
} from "@/lib/inventory-engine";

type FinalWaveRouteHandler = (req: unknown, res: unknown) => unknown;

const require = createRequire(import.meta.url);

describe("G05 stock integrity — orderless dry-run sync", () => {
  let storePath = "";

  beforeEach(() => {
    storePath = makeTempG05StorePath("g05-stock-integrity-");
    process.env.BUZZARD_G05_STORE_PATH = storePath;
    process.env.BUZZARD_G05_HTTP_STORE_PATH = storePath;
    resetG05IsolatedStore(storePath);
    clearStockRegistry();
    clearAllReservations();
  });

  afterEach(() => {
    clearStockRegistry();
    clearAllReservations();
    closeG05IsolatedStore();
  });

  it("does not create sellable Buzzard stock, reservation, purchase, or WMS inbound", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const result = await syncSupplierStockLocalDryRun({
      supplierId: TEST_SUPPLIER_ID,
      integrationType: "api",
    });

    expect(result.ok).toBe(true);
    expect(result.live).toBe(false);
    expect(result.dryRun).toBe(true);
    expect(result.data?.purchased).toBe(false);
    expect(result.data?.stockBuy).toBe("BLOCKED");
    expect(result.data?.sellable).toBe(false);
    expect(result.data?.snapshotKind).toBe("supplier");
    expect(result.data?.offers.length).toBeGreaterThan(0);
    expect(result.data?.offers.every((offer) => offer.applied === false && offer.sellable === false)).toBe(true);

    expect(getStockRecord("reifen-pilot-sport", TEST_SUPPLIER_ID, "TSA-TIRE-225-45-17")).toBeUndefined();
    expect(listStockRecords()).toEqual([]);
    expect(listReservations()).toEqual([]);

    const snapshots = listG05Offers(TEST_SUPPLIER_ID);
    expect(snapshots.length).toBeGreaterThan(0);
    const tire = snapshots.find((row) => row.sku === "TSA-TIRE-225-45-17");
    expect(tire).toBeTruthy();
    expect(Number(tire?.stock)).toBeGreaterThanOrEqual(0);
    expect(String(tire?.source || "")).toMatch(/dry-run/);
    expect(String(tire?.source || "")).toMatch(/supplier-snapshot/);

    const { openIsolatedStore } = require("../../server/lib/finalWave/isolatedStore.js") as {
      openIsolatedStore: (filePath: string) => {
        prepare: (sql: string) => { all: () => Array<{ name: string }>; get: (...args: unknown[]) => unknown };
        close: () => void;
      };
    };
    const isolated = openIsolatedStore(storePath);
    const tables = isolated.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all().map((row) => row.name);
    expect(tables).toContain("g05_offers");
    expect(tables).not.toContain("stock_records");
    expect(tables).not.toContain("reservations");
    expect(tables).not.toContain("wms_stock_movements");
    expect(tables).not.toContain("wms_reservations");
    isolated.close();

    const buy = requestFinalWaveStockBuy({
      supplierId: TEST_SUPPLIER_ID,
      sku: "TSA-TIRE-225-45-17",
      quantity: 1,
    });
    expect(buy.ok).toBe(false);
    expect(buy.code).toBe("STOCK_BUY_BLOCKED");
    expect(buy.data?.purchased).toBe(false);
    expect(process.env.STOCK_BUY).toBe("BLOCKED");
    expect(process.env.BUZZARD_SALES_ENABLED).toBe("0");
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("keeps HTTP dry-run stock-sync as a labeled supplier snapshot", async () => {
    const plugin = require("../../server/plugins/finalWaveG05SupplierPlugin.js") as {
      register: (app: { get: (routePath: string, handler: FinalWaveRouteHandler) => void; post: (routePath: string, handler: FinalWaveRouteHandler) => void }) => void;
      closeStore: () => void;
    };
    const routes: Record<string, FinalWaveRouteHandler> = {};
    plugin.register({
      get(routePath: string, handler: FinalWaveRouteHandler) {
        routes[`GET ${routePath}`] = handler;
      },
      post(routePath: string, handler: FinalWaveRouteHandler) {
        routes[`POST ${routePath}`] = handler;
      },
    });

    const response = await new Promise<{ status: number; body: Record<string, unknown> }>((resolve) => {
      const res = {
        statusCode: 200,
        status(code: number) {
          this.statusCode = code;
          return this;
        },
        json(body: Record<string, unknown>) {
          resolve({ status: this.statusCode, body });
        },
      };
      routes["POST /api/final-wave/suppliers/stock-sync"](
        { query: {}, params: {}, body: { supplierId: TEST_SUPPLIER_ID, integrationType: "api" } },
        res
      );
    });

    expect(response.body.ok).toBe(true);
    expect(response.body.live).toBe(false);
    expect(response.body.dryRun).toBe(true);
    expect(response.body.sellable).toBe(false);
    expect(response.body.snapshotKind).toBe("supplier");
    expect(response.body.stockBuy).toBe("BLOCKED");
    expect(response.body.purchased).toBe(false);
    expect(listStockRecords()).toEqual([]);
    expect(listReservations()).toEqual([]);

    const snapshots = listG05Offers(TEST_SUPPLIER_ID);
    expect(snapshots.some((row) => String(row.source || "").includes("supplier-snapshot"))).toBe(true);
    plugin.closeStore();
  });
});
