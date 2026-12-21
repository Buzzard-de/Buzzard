import { createRequire } from "module";
import fs from "fs";
import os from "os";
import path from "path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  attachOrderPersistence,
  bridgeCheckout,
  cancelOrder,
  clearOrderAuditLog,
  clearOrderEvents,
  clearOrderRegistry,
  clearRefundRegistry,
  clearReturnRegistry,
  confirmSupplierOrder,
  createCommercialOrder,
  createOrder,
  detachOrderPersistence,
  getOrder,
  inspectOrderEngineLinks,
  markOrderDelivered,
  markOrderShipped,
  refuseCommercialCheckout,
  resetOrderPersistenceTables,
  seedOrderEngineFixtures,
  bootstrapFinalWaveOrderRuntime,
  handleFinalWaveOrderRequest,
  buildSingleItemOrderInput,
  TEST_CUSTOMER_A,
} from "./index";
import {
  clearAllReservations,
  clearStockAuditLog,
  clearStockEvents,
  clearStockRegistry,
} from "@/lib/inventory-engine";
import { resetSupplierCreditLedger } from "@/lib/supplier-engine";

type FinalWaveRouteHandler = (req: unknown, res: unknown) => unknown;

const require = createRequire(import.meta.url);
const { assertIsolatedPath } = require("../../server/lib/finalWave/pathGuard.js");

const ORIGINAL_SALES = process.env.BUZZARD_SALES_ENABLED;
const ORIGINAL_STORE = process.env.BUZZARD_FINAL_WAVE_ORDER_STORE;
const ORIGINAL_G03 = process.env.BUZZARD_FINAL_WAVE_G03_DB;

function tempStorePath(): string {
  return path.join(fs.mkdtempSync(path.join(os.tmpdir(), "g02-order-store-")), "orders.sqlite");
}

function resetMemory(): void {
  clearOrderRegistry();
  clearOrderEvents();
  clearOrderAuditLog();
  clearReturnRegistry();
  clearRefundRegistry();
  clearStockRegistry();
  clearAllReservations();
  clearStockEvents();
  clearStockAuditLog();
  resetSupplierCreditLedger();
  seedOrderEngineFixtures();
}

describe("Order Engine final wave", () => {
  beforeEach(() => {
    process.env.BUZZARD_SALES_ENABLED = "0";
    detachOrderPersistence();
    resetMemory();
  });

  afterEach(() => {
    detachOrderPersistence();
    if (ORIGINAL_SALES === undefined) delete process.env.BUZZARD_SALES_ENABLED;
    else process.env.BUZZARD_SALES_ENABLED = ORIGINAL_SALES;
    if (ORIGINAL_STORE === undefined) delete process.env.BUZZARD_FINAL_WAVE_ORDER_STORE;
    else process.env.BUZZARD_FINAL_WAVE_ORDER_STORE = ORIGINAL_STORE;
    try {
      require("../inventory-engine/persistentInventory.js").closePersistentStore();
    } catch {
      /* G03 store was not opened */
    }
    if (ORIGINAL_G03 === undefined) delete process.env.BUZZARD_FINAL_WAVE_G03_DB;
    else process.env.BUZZARD_FINAL_WAVE_G03_DB = ORIGINAL_G03;
  });

  describe("isolated persistence", () => {
    it("refuses buzzard.db and other protected catalogs", () => {
      expect(() => assertIsolatedPath("/workspace/server/data/buzzard.db")).toThrow(/PROTECTED_PATH_REFUSED/);
      expect(() => attachOrderPersistence("/workspace/server/data/buzzard.db")).toThrow(/PROTECTED_PATH_REFUSED/);
      expect(() => attachOrderPersistence("/tmp/buzzard-final-c293/g02-order/buzzard.db")).toThrow(
        /PROTECTED_PATH_REFUSED/
      );
    });

    it("persists a dry-run order and reloads it after memory is cleared", async () => {
      const storePath = tempStorePath();
      attachOrderPersistence(storePath);
      const created = await createOrder(buildSingleItemOrderInput("reifen-pilot-sport"));
      expect(created.ok).toBe(true);
      const orderId = created.order!.orderId;

      detachOrderPersistence();
      clearOrderRegistry();
      expect(getOrder(orderId)).toBeUndefined();

      const attached = attachOrderPersistence(storePath);
      expect(attached.hydrated.orders).toBeGreaterThan(0);
      const restored = getOrder(orderId);
      expect(restored?.orderId).toBe(orderId);
      expect(restored?.live).toBe(false);
      expect(restored?.dryRun).toBe(true);
      expect(restored?.realMoneyMovement).toBe(false);
      expect(storePath.includes("buzzard.db")).toBe(false);
    });

    it("keeps cancellation durable across a persistence reload", async () => {
      const storePath = tempStorePath();
      attachOrderPersistence(storePath);
      const created = await createOrder(buildSingleItemOrderInput("motoroel-5w30"));
      expect(cancelOrder(created.order!.orderId, { customerId: TEST_CUSTOMER_A }).ok).toBe(true);

      detachOrderPersistence();
      clearOrderRegistry();
      attachOrderPersistence(storePath);
      expect(getOrder(created.order!.orderId)?.status).toBe("CANCELLED");
    });
  });

  describe("checkout bridge and sales lock", () => {
    it("refuses commercial checkout while sales are closed", async () => {
      const refused = refuseCommercialCheckout({ commercial: true, orderType: "COMMERCIAL" });
      expect(refused.ok).toBe(false);
      expect(refused.code).toBe("SALES_DISABLED");
      expect(refused.realMoneyMovement).toBe(false);

      const checkout = await bridgeCheckout({
        ...buildSingleItemOrderInput("reifen-pilot-sport"),
        commercial: true,
        orderType: "COMMERCIAL",
        mode: "commercial",
      });
      expect(checkout.ok).toBe(false);
      expect(checkout.errorCode).toBe("SALES_DISABLED");
      expect(checkout.order).toBeUndefined();
    });

    it("still blocks commercial create through the existing order API", async () => {
      const blocked = await createCommercialOrder(buildSingleItemOrderInput("reifen-pilot-sport"));
      expect(blocked.ok).toBe(false);
      expect(blocked.errorCode).toBe("SALES_DISABLED");
    });
  });

  describe("engine links", () => {
    it("links inventory reservation, payment dry-run status, and supplier credit", async () => {
      const created = await createOrder(buildSingleItemOrderInput("bremsscheibe-280"));
      expect(created.ok).toBe(true);
      const links = inspectOrderEngineLinks(created.order!.orderId);
      expect(links.ok).toBe(true);
      expect(links.live).toBe(false);
      expect(links.realMoneyMovement).toBe(false);
      expect(links.data?.inventory[0]?.found).toBe(true);
      expect(links.data?.inventory[0]?.source).toBe("inventory-engine");
      expect(links.data?.inventory[0]?.persistent).toBe(false);
      expect(links.data?.inventory[0]?.fallback).toBe(true);
      expect(links.data?.payment.dryRun).toBe(true);
      expect(links.data?.payment.realMoneyMovement).toBe(false);
      expect(links.data?.payment.captured).toBe(false);
      expect(links.data?.payment.localStatus).toBe("CAPTURED");
      expect(links.data?.suppliers[0]?.supplierId).toBeTruthy();
      expect(links.data?.suppliers[0]?.realMoneyMovement).toBe(false);
    });

    it("reserves dry-run orders against G03 persistent inventory when that store has the offer", async () => {
      const persistent = require("../inventory-engine/persistentInventory.js");
      const g03Path = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "g02-g03-link-")), "g03-inventory.sqlite");
      process.env.BUZZARD_FINAL_WAVE_G03_DB = g03Path;
      persistent.openInventoryStore(g03Path);
      persistent.syncSupplierStockLocal({
        supplierId: "TEST_SUPPLIER_A",
        records: [
          {
            productId: "bremsscheibe-280",
            supplierSku: "TSA-DISC-280",
            supplierOfferId: "TSA-DISC-280",
            rawQuantity: 6,
            bufferValue: 0,
          },
        ],
      });

      const created = await createOrder(buildSingleItemOrderInput("bremsscheibe-280"));
      expect(created.ok).toBe(true);
      const links = inspectOrderEngineLinks(created.order!.orderId);
      expect(links.data?.inventory[0]?.found).toBe(true);
      expect(links.data?.inventory[0]?.source).toBe("g03-persistent-inventory");
      expect(links.data?.inventory[0]?.persistent).toBe(true);
      expect(links.data?.inventory[0]?.fallback).toBe(false);
      const held = persistent.getPersistentReservation(created.order!.reservationIds[0]);
      expect(held.ok).toBe(true);
      expect(held.data.status).toBe("ACTIVE");

      expect(cancelOrder(created.order!.orderId, { customerId: TEST_CUSTOMER_A }).ok).toBe(true);
      const released = persistent.getPersistentReservation(created.order!.reservationIds[0]);
      expect(released.data.status).toBe("RELEASED");
    });

    it("refuses dry-run reservation when G03 is configured and the offer record is missing", async () => {
      const persistent = require("../inventory-engine/persistentInventory.js");
      const g03Path = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "g02-g03-missing-")), "g03-inventory.sqlite");
      process.env.BUZZARD_FINAL_WAVE_G03_DB = g03Path;
      persistent.openInventoryStore(g03Path);

      const created = await createOrder(buildSingleItemOrderInput("bremsscheibe-280"));
      expect(created.ok).toBe(false);
      expect(created.errorCode).toBe("RESERVATION_FAILED");
      expect(created.errorMessage).toBe("G03_RECORD_REQUIRED");
      expect(created.order).toBeUndefined();
    });

    it("refuses commercial reservation through the memory fallback", async () => {
      const blocked = await createCommercialOrder(buildSingleItemOrderInput("bremsscheibe-280"));
      expect(blocked.ok).toBe(false);
      expect(blocked.errorCode).toBe("SALES_DISABLED");
      expect(blocked.order).toBeUndefined();
    });
  });

  describe("HTTP runtime", () => {
    it("creates, reads, reports status, cancels, and keeps commercial create blocked", async () => {
      const storePath = tempStorePath();
      process.env.BUZZARD_FINAL_WAVE_ORDER_STORE = storePath;
      bootstrapFinalWaveOrderRuntime(storePath);
      resetOrderPersistenceTables();
      resetMemory();

      const commercial = await handleFinalWaveOrderRequest({
        method: "POST",
        pathname: "/api/final-wave/orders/commercial",
        body: { commercial: true, productId: "reifen-pilot-sport" },
      });
      expect(commercial.status).toBe(403);
      expect(commercial.body.code).toBe("SALES_DISABLED");
      expect(commercial.body.realMoneyMovement).toBe(false);
      expect(commercial.body.live).toBe(false);

      const checkout = await handleFinalWaveOrderRequest({
        method: "POST",
        pathname: "/api/final-wave/orders/checkout",
        body: { commercial: true, mode: "commercial" },
      });
      expect(checkout.status).toBe(403);
      expect(checkout.body.code).toBe("SALES_DISABLED");

      const created = await handleFinalWaveOrderRequest({
        method: "POST",
        pathname: "/api/final-wave/orders",
        body: {
          productId: "reifen-pilot-sport",
          customerId: TEST_CUSTOMER_A,
          customerEmail: "test@example.com",
          idempotencyKey: `http_create_${Date.now()}`,
        },
      });
      expect(created.status).toBe(201);
      expect(created.body.ok).toBe(true);
      expect(created.body.dryRun).toBe(true);
      expect(created.body.realMoneyMovement).toBe(false);
      const order = created.body.order as { orderId: string };
      expect(order.orderId).toBeTruthy();

      const fetched = await handleFinalWaveOrderRequest({
        method: "GET",
        pathname: `/api/final-wave/orders/${order.orderId}`,
        params: { orderId: order.orderId },
      });
      expect(fetched.status).toBe(200);
      expect((fetched.body.order as { orderId: string }).orderId).toBe(order.orderId);

      const status = await handleFinalWaveOrderRequest({
        method: "GET",
        pathname: `/api/final-wave/orders/${order.orderId}/status`,
        params: { orderId: order.orderId },
      });
      expect(status.status).toBe(200);
      expect(status.body.status).toBe("SUPPLIER_PENDING");

      const cancelled = await handleFinalWaveOrderRequest({
        method: "POST",
        pathname: `/api/final-wave/orders/${order.orderId}/cancel`,
        params: { orderId: order.orderId },
        body: { customerId: TEST_CUSTOMER_A },
      });
      expect(cancelled.status).toBe(200);
      expect((cancelled.body.order as { status: string }).status).toBe("CANCELLED");
      expect(cancelled.body.realMoneyMovement).toBe(false);
    });

    it("runs dry-run return and refund over HTTP without moving money", async () => {
      const storePath = tempStorePath();
      bootstrapFinalWaveOrderRuntime(storePath);
      resetMemory();

      const created = await createOrder(buildSingleItemOrderInput("motoroel-5w30"));
      const orderId = created.order!.orderId;
      expect(confirmSupplierOrder(orderId, "ops").ok).toBe(true);
      expect(markOrderShipped(orderId, "ops").ok).toBe(true);
      expect(markOrderDelivered(orderId, "ops").ok).toBe(true);

      const requested = await handleFinalWaveOrderRequest({
        method: "POST",
        pathname: `/api/final-wave/orders/${orderId}/return`,
        params: { orderId },
        body: { action: "request", customerId: TEST_CUSTOMER_A, reason: "Damaged" },
      });
      expect(requested.status).toBe(200);
      const returnId = (requested.body.returnCase as { returnId: string }).returnId;

      expect(
        (
          await handleFinalWaveOrderRequest({
            method: "POST",
            pathname: `/api/final-wave/orders/${orderId}/return`,
            params: { orderId },
            body: { action: "approve", returnId },
          })
        ).status
      ).toBe(200);
      expect(
        (
          await handleFinalWaveOrderRequest({
            method: "POST",
            pathname: `/api/final-wave/orders/${orderId}/return`,
            params: { orderId },
            body: { action: "receive", returnId },
          })
        ).status
      ).toBe(200);

      const refunded = await handleFinalWaveOrderRequest({
        method: "POST",
        pathname: `/api/final-wave/orders/${orderId}/refund`,
        params: { orderId },
        body: { reason: "RETURN_RECEIVED" },
      });
      expect(refunded.status).toBe(200);
      expect(refunded.body.realMoneyMovement).toBe(false);
      expect((refunded.body.refund as { realMoneyMovement: boolean }).realMoneyMovement).toBe(false);
      expect((refunded.body.order as { status: string }).status).toBe("REFUNDED");
    });

    it("returns structured errors for missing orders", async () => {
      bootstrapFinalWaveOrderRuntime(tempStorePath());
      const missing = await handleFinalWaveOrderRequest({
        method: "GET",
        pathname: "/api/final-wave/orders/missing-order",
        params: { orderId: "missing-order" },
      });
      expect(missing.status).toBe(404);
      expect(missing.body.code).toBe("ORDER_NOT_FOUND");
      expect(missing.body.live).toBe(false);
      expect(missing.body.dryRun).toBe(true);
    });
  });

  describe("plugin registration", () => {
    it("registers /api/final-wave/orders routes and serves dry-run HTTP", async () => {
      const storePath = tempStorePath();
      process.env.BUZZARD_FINAL_WAVE_ORDER_STORE = storePath;
      const plugin = require("../../server/plugins/finalWaveG02OrderPlugin.js");
      const routes: Array<{ method: string; path: string; handler: FinalWaveRouteHandler }> = [];
      const app = {
        get(routePath: string, handler: FinalWaveRouteHandler) {
          routes.push({ method: "GET", path: routePath, handler });
        },
        post(routePath: string, handler: FinalWaveRouteHandler) {
          routes.push({ method: "POST", path: routePath, handler });
        },
      };
      plugin.register(app);
      expect(routes.some((route) => route.path === "/api/final-wave/orders")).toBe(true);
      expect(routes.some((route) => route.path === "/api/final-wave/orders/:orderId/refund")).toBe(true);

      const createRoute = routes.find((route) => route.method === "POST" && route.path === "/api/final-wave/orders")!;
      const commercialRoute = routes.find(
        (route) => route.method === "POST" && route.path === "/api/final-wave/orders/commercial"
      )!;

      const invoke = (route: { handler: FinalWaveRouteHandler }, body: Record<string, unknown>, params = {}) =>
        new Promise<Record<string, unknown>>((resolve, reject) => {
          const res = {
            statusCode: 200,
            status(code: number) {
              this.statusCode = code;
              return this;
            },
            json(payload: Record<string, unknown>) {
              resolve({ statusCode: this.statusCode, ...payload });
            },
          };
          Promise.resolve(route.handler({ method: "POST", body, params, query: {} }, res)).catch(reject);
        });

      const blocked = await invoke(commercialRoute, { commercial: true });
      expect(blocked.statusCode).toBe(403);
      expect(blocked.code).toBe("SALES_DISABLED");
      expect(blocked.realMoneyMovement).toBe(false);

      const created = await invoke(createRoute, {
        productId: "reifen-pilot-sport",
        customerId: TEST_CUSTOMER_A,
        customerEmail: "test@example.com",
        idempotencyKey: `plugin_${Date.now()}`,
      });
      expect(created.statusCode).toBe(201);
      expect(created.ok).toBe(true);
      expect(created.live).toBe(false);
      expect(created.dryRun).toBe(true);
      expect(created.realMoneyMovement).toBe(false);
    });
  });
});
