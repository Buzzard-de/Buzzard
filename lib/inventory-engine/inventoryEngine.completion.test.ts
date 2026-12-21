process.env.BUZZARD_SUPPLIER_PERSISTENCE = "0";
process.env.BUZZARD_SALES_ENABLED = "0";

import { describe, it, expect, beforeEach } from "vitest";
import {
  applyLocalSupplierStockUpdate,
  buildStockUpdateFixture,
  cancelReservation,
  checkStockConsistency,
  clearAllReservations,
  clearPricingRecalcQueue,
  clearStockAuditLog,
  clearStockEvents,
  clearStockRegistry,
  consumeReservation,
  createStockReservation,
  getInventoryMonitoringSnapshot,
  getInventorySafetyState,
  getReservation,
  getStockAvailability,
  getStockRecord,
  isStockAvailable,
  listInventoryRecords,
  pauseInventoryOffer,
  pauseOffer,
  processSupplierStockUpdate,
  processSupplierSyncFailure,
  reconcileConsumedReservations,
  releaseReservation,
  repairStockConsistency,
  requestStockBuy,
  reserveStockLocal,
  resumeOffer,
  runInventoryStockSync,
  STOCK_BUY_STATUS,
  syncSupplierStockLocal,
  TEST_SUPPLIER_ID,
  upsertStockRecord,
} from "./index";

const TIRE = {
  productId: "reifen-pilot-sport",
  supplierId: TEST_SUPPLIER_ID,
  supplierOfferId: "TSA-TIRE-225-45-17",
};

function resetInventoryRuntime(): void {
  clearStockRegistry();
  clearAllReservations();
  clearStockEvents();
  clearStockAuditLog();
  clearPricingRecalcQueue();
}

describe("Inventory Engine completion (local/dry-run)", () => {
  beforeEach(() => {
    resetInventoryRuntime();
  });

  describe("Safety locks", () => {
    it("keeps live false, dry-run true, and STOCK_BUY blocked", () => {
      const safety = getInventorySafetyState();
      expect(safety.ok).toBe(true);
      expect(safety.live).toBe(false);
      expect(safety.dryRun).toBe(true);
      expect(safety.stockBuy).toBe("BLOCKED");
      expect(safety.purchased).toBe(false);
      expect(safety.data?.salesEnabled).toBe(false);
      expect(safety.data?.supplierPurchase).toBe(false);
      expect(STOCK_BUY_STATUS).toBe("BLOCKED");

      const buy = requestStockBuy({
        sku: "TSA-TIRE-225-45-17",
        productId: TIRE.productId,
        supplierId: TIRE.supplierId,
        quantity: 4,
      });
      expect(buy.ok).toBe(false);
      expect(buy.code).toBe("STOCK_BUY_BLOCKED");
      expect(buy.live).toBe(false);
      expect(buy.dryRun).toBe(true);
      expect(buy.purchased).toBe(false);
      expect(buy.data?.purchased).toBe(false);
    });
  });

  describe("Supplier stock synchronization", () => {
    it("runs local dry-run full sync without purchasing stock", async () => {
      const result = await syncSupplierStockLocal({
        supplierId: TEST_SUPPLIER_ID,
        records: [
          { supplierSku: "TSA-TIRE-225-45-17", rawQuantity: 100 },
          { supplierSku: "TSA-OIL-5W30-5L", rawQuantity: 25 },
        ],
        syncType: "FULL_STOCK_SYNC",
      });
      expect(result.ok).toBe(true);
      expect(result.live).toBe(false);
      expect(result.dryRun).toBe(true);
      expect(result.purchased).toBe(false);
      expect(result.data?.productsUpdated).toBe(2);
      expect(result.data?.live).toBe(false);
      expect(getStockRecord(TIRE.productId, TIRE.supplierId, TIRE.supplierOfferId)?.quantity).toBe(100);
    });

    it("retains last known quantity after a local sync failure", () => {
      processSupplierStockUpdate(buildStockUpdateFixture("bremsscheibe-280", 24));
      const failure = processSupplierSyncFailure({
        productId: "bremsscheibe-280",
        supplierId: TEST_SUPPLIER_ID,
        supplierOfferId: "TSA-DISC-280",
        source: "local-dry-run",
        error: "SUPPLIER_UNAVAILABLE",
      });
      expect(failure.ok).toBe(true);
      expect(failure.record?.quantity).toBe(24);
      expect(failure.record?.lastSyncFailed).toBe(true);
    });
  });

  describe("Inventory management and availability", () => {
    it("lists local records and reports saleable availability after buffer", () => {
      const updated = applyLocalSupplierStockUpdate(buildStockUpdateFixture("reifen-pilot-sport", 100));
      expect(updated.ok).toBe(true);
      expect(updated.live).toBe(false);
      expect(updated.dryRun).toBe(true);

      const listed = listInventoryRecords({ productId: TIRE.productId });
      expect(listed.data).toHaveLength(1);

      const availability = getStockAvailability({
        productId: TIRE.productId,
        sku: "TSA-TIRE-225-45-17",
        quantity: 2,
        marketId: "DE",
        channel: "direct",
      });
      expect(availability.ok).toBe(true);
      expect(availability.live).toBe(false);
      expect(availability.data?.available).toBe(true);
      expect(availability.data?.saleableQuantity).toBe(95);
      expect(isStockAvailable({ productId: TIRE.productId, quantity: 95 })).toBe(true);
      expect(isStockAvailable({ productId: TIRE.productId, quantity: 96 })).toBe(false);
    });

    it("treats paused offers as unsaleable and blocks reservation", () => {
      processSupplierStockUpdate(buildStockUpdateFixture("reifen-pilot-sport", 50));
      const paused = pauseInventoryOffer(TIRE);
      expect(paused.ok).toBe(true);
      expect(paused.data?.saleableQuantity).toBe(0);
      expect(getStockAvailability({ productId: TIRE.productId }).data?.available).toBe(false);

      const reserved = createStockReservation({ ...TIRE, quantity: 1, orderId: "ORD-PAUSE" });
      expect(reserved.ok).toBe(false);
      expect(reserved.reason).toBe("OFFER_PAUSED");

      resumeOffer(TIRE.productId, TIRE.supplierId, TIRE.supplierOfferId);
      expect(getStockRecord(TIRE.productId, TIRE.supplierId, TIRE.supplierOfferId)?.saleableQuantity).toBeGreaterThan(0);
    });
  });

  describe("Stock reservation", () => {
    it("creates unique reservation ids and keeps supplier confirmation false", () => {
      processSupplierStockUpdate(buildStockUpdateFixture("reifen-pilot-sport", 20));
      const first = createStockReservation({ ...TIRE, quantity: 1, orderId: "ORD-1" });
      const second = createStockReservation({ ...TIRE, quantity: 1, orderId: "ORD-2" });
      expect(first.ok).toBe(true);
      expect(second.ok).toBe(true);
      expect(first.reservation?.reservationId).not.toBe(second.reservation?.reservationId);
      expect(first.reservation?.isSupplierConfirmed).toBe(false);
    });

    it("replays the same order reservation and rejects a conflicting quantity", () => {
      processSupplierStockUpdate(buildStockUpdateFixture("reifen-pilot-sport", 20));
      const first = reserveStockLocal({ ...TIRE, quantity: 2, orderId: "ORD-IDEMP" });
      const replay = reserveStockLocal({ ...TIRE, quantity: 2, orderId: "ORD-IDEMP" });
      const conflict = reserveStockLocal({ ...TIRE, quantity: 3, orderId: "ORD-IDEMP" });
      expect(first.ok).toBe(true);
      expect(replay.ok).toBe(true);
      expect(replay.data?.reservationId).toBe(first.data?.reservationId);
      expect(conflict.ok).toBe(false);
      expect(conflict.code).toBe("ORDER_RESERVATION_CONFLICT");
    });

    it("rejects orderless reservations and still reserves with an orderId", () => {
      processSupplierStockUpdate(buildStockUpdateFixture("reifen-pilot-sport", 20));
      const orderless = createStockReservation({ ...TIRE, quantity: 1 });
      expect(orderless.ok).toBe(false);
      expect(orderless.reason).toBe("ORDER_ID_REQUIRED");
      expect(orderless.reservation).toBeUndefined();

      const blank = reserveStockLocal({ ...TIRE, quantity: 1, orderId: "   " });
      expect(blank.ok).toBe(false);
      expect(blank.code).toBe("ORDER_ID_REQUIRED");

      const ordered = reserveStockLocal({ ...TIRE, quantity: 1, orderId: "ORD-REQUIRED-1" });
      expect(ordered.ok).toBe(true);
      expect(ordered.data?.orderId).toBe("ORD-REQUIRED-1");
      expect(ordered.data?.status).toBe("ACTIVE");
    });

    it("rejects non-integer quantities and oversells", () => {
      processSupplierStockUpdate(buildStockUpdateFixture("reifen-pilot-sport", 6));
      expect(createStockReservation({ ...TIRE, quantity: 1.5 }).reason).toBe("INVALID_QUANTITY");

      const first = createStockReservation({ ...TIRE, quantity: 1, orderId: "ORD-A" });
      expect(first.ok).toBe(true);
      const second = createStockReservation({ ...TIRE, quantity: 1, orderId: "ORD-B" });
      expect(second.ok).toBe(false);
      expect(second.reason).toBe("INSUFFICIENT_SALEABLE_STOCK");
    });

    it("holds consumed quantity until supplier sync reports the drop", () => {
      processSupplierStockUpdate(buildStockUpdateFixture("reifen-pilot-sport", 10));
      const created = createStockReservation({ ...TIRE, quantity: 2, orderId: "ORD-CONSUME" });
      expect(created.ok).toBe(true);
      expect(getStockRecord(TIRE.productId, TIRE.supplierId, TIRE.supplierOfferId)?.saleableQuantity).toBe(3);

      const consumed = consumeReservation(created.reservation!.reservationId);
      expect(consumed.reservation?.status).toBe("CONSUMED");
      expect(getStockRecord(TIRE.productId, TIRE.supplierId, TIRE.supplierOfferId)?.reservedQuantity).toBe(2);
      expect(getStockRecord(TIRE.productId, TIRE.supplierId, TIRE.supplierOfferId)?.saleableQuantity).toBe(3);

      processSupplierStockUpdate(buildStockUpdateFixture("reifen-pilot-sport", 8));
      const afterSync = getStockRecord(TIRE.productId, TIRE.supplierId, TIRE.supplierOfferId)!;
      expect(afterSync.quantity).toBe(8);
      expect(afterSync.reservedQuantity).toBe(0);
      expect(afterSync.saleableQuantity).toBe(3);
    });

    it("releases reserved quantity and expires lookups consistently", () => {
      processSupplierStockUpdate(buildStockUpdateFixture("reifen-pilot-sport", 20));
      const created = createStockReservation({ ...TIRE, quantity: 2, orderId: "ORD-REL" });
      const released = releaseReservation(created.reservation!.reservationId);
      expect(released.ok).toBe(true);
      expect(getReservation(created.reservation!.reservationId)?.status).toBe("RELEASED");
      expect(getStockRecord(TIRE.productId, TIRE.supplierId, TIRE.supplierOfferId)?.reservedQuantity).toBe(0);

      const cancelledSource = createStockReservation({ ...TIRE, quantity: 1, orderId: "ORD-CAN" });
      expect(cancelReservation(cancelledSource.reservation!.reservationId).reservation?.status).toBe("CANCELLED");
    });
  });

  describe("Stock consistency", () => {
    it("detects reserved/saleable drift and repairs it locally", () => {
      processSupplierStockUpdate(buildStockUpdateFixture("reifen-pilot-sport", 40));
      createStockReservation({ ...TIRE, quantity: 3, orderId: "ORD-CONS" });
      const healthy = checkStockConsistency({ productId: TIRE.productId });
      expect(healthy.data?.ok).toBe(true);
      expect(healthy.live).toBe(false);

      const current = getStockRecord(TIRE.productId, TIRE.supplierId, TIRE.supplierOfferId)!;
      upsertStockRecord({
        ...current,
        reservedQuantity: 0,
        saleableQuantity: 99,
      });

      const broken = checkStockConsistency({ productId: TIRE.productId });
      expect(broken.data?.ok).toBe(false);
      expect(broken.data?.issues.some((i) => i.code === "RESERVED_QUANTITY_MISMATCH")).toBe(true);
      expect(broken.data?.issues.some((i) => i.code === "SALEABLE_QUANTITY_MISMATCH")).toBe(true);

      const repaired = repairStockConsistency({ productId: TIRE.productId });
      expect(repaired.data?.ok).toBe(true);
      const restored = getStockRecord(TIRE.productId, TIRE.supplierId, TIRE.supplierOfferId)!;
      expect(restored.reservedQuantity).toBe(3);
      expect(restored.saleableQuantity).toBe(32);
    });

    it("flags over-reservation after a supplier quantity drop", () => {
      processSupplierStockUpdate(buildStockUpdateFixture("reifen-pilot-sport", 20));
      createStockReservation({ ...TIRE, quantity: 10, orderId: "ORD-OVER" });
      processSupplierStockUpdate(buildStockUpdateFixture("reifen-pilot-sport", 8));
      const report = checkStockConsistency({ productId: TIRE.productId });
      expect(report.data?.issues.some((i) => i.code === "OVER_RESERVED")).toBe(true);
      expect(getStockRecord(TIRE.productId, TIRE.supplierId, TIRE.supplierOfferId)?.saleableQuantity).toBe(0);
    });
  });

  describe("Inventory monitoring", () => {
    it("reports low stock, sync failure, pause, and consistency alerts", () => {
      processSupplierStockUpdate(buildStockUpdateFixture("motoroel-5w30", 5));
      processSupplierStockUpdate(buildStockUpdateFixture("reifen-pilot-sport", 40));
      processSupplierSyncFailure({
        productId: "reifen-pilot-sport",
        supplierId: TEST_SUPPLIER_ID,
        supplierOfferId: "TSA-TIRE-225-45-17",
        source: "local-dry-run",
        error: "TIMEOUT",
      });
      pauseOffer("bremsscheibe-280", TEST_SUPPLIER_ID, "TSA-DISC-280");
      processSupplierStockUpdate(buildStockUpdateFixture("bremsscheibe-280", 24));
      pauseOffer("bremsscheibe-280", TEST_SUPPLIER_ID, "TSA-DISC-280");

      const snapshot = getInventoryMonitoringSnapshot();
      expect(snapshot.ok).toBe(true);
      expect(snapshot.live).toBe(false);
      expect(snapshot.dryRun).toBe(true);
      expect(snapshot.data?.stockBuy).toBe("BLOCKED");
      expect(snapshot.data?.lowStockCount).toBeGreaterThan(0);
      expect(snapshot.data?.syncFailedCount).toBeGreaterThan(0);
      expect(snapshot.data?.pausedCount).toBeGreaterThan(0);
      expect(snapshot.data?.alerts.some((a) => a.code === "LOW_STOCK")).toBe(true);
      expect(snapshot.data?.alerts.some((a) => a.code === "SYNC_FAILED")).toBe(true);
      expect(snapshot.data?.alerts.some((a) => a.code === "OFFER_PAUSED")).toBe(true);
      expect(snapshot.data?.healthPercent).toBeGreaterThanOrEqual(0);
      expect(snapshot.data?.healthPercent).toBeLessThanOrEqual(100);
    });

    it("marks stale stock in monitoring after the stale window", () => {
      processSupplierStockUpdate(buildStockUpdateFixture("reifen-pilot-sport", 30));
      const current = getStockRecord(TIRE.productId, TIRE.supplierId, TIRE.supplierOfferId)!;
      upsertStockRecord({
        ...current,
        lastSuccessfulSyncAt: new Date(Date.now() - 86_400_000).toISOString(),
        isStale: true,
        saleableQuantity: 0,
        availableQuantity: 0,
        stockStatus: "STALE",
      });
      const snapshot = getInventoryMonitoringSnapshot({ productId: TIRE.productId });
      expect(snapshot.data?.staleCount).toBe(1);
      expect(snapshot.data?.alerts.some((a) => a.code === "STALE_STOCK")).toBe(true);
    });
  });

  describe("Existing foundation path", () => {
    it("keeps batch sync and reservation exports working", async () => {
      const sync = await runInventoryStockSync(TEST_SUPPLIER_ID, [
        { supplierSku: "TSA-PADS-FRONT", rawQuantity: 31 },
      ]);
      expect(sync.productsUpdated).toBe(1);
      const orderless = createStockReservation({
        productId: "bremsbelaege-vorder",
        supplierId: TEST_SUPPLIER_ID,
        supplierOfferId: "TSA-PADS-FRONT",
        quantity: 1,
      });
      expect(orderless.ok).toBe(false);
      expect(orderless.reason).toBe("ORDER_ID_REQUIRED");
      const reserved = createStockReservation({
        productId: "bremsbelaege-vorder",
        supplierId: TEST_SUPPLIER_ID,
        supplierOfferId: "TSA-PADS-FRONT",
        quantity: 1,
        orderId: "ORD-FOUNDATION-1",
      });
      expect(reserved.ok).toBe(true);
      expect(reconcileConsumedReservations("bremsbelaege-vorder", TEST_SUPPLIER_ID, "TSA-PADS-FRONT", 31, 31)).toBe(0);
    });
  });
});
