import { describe, it, expect, beforeEach, afterEach } from "vitest";
import {
  createOrder,
  createCommercialOrder,
  cancelOrder,
  validateCreateOrderInput,
  canTransitionOrderStatus,
  isCancellableStatus,
  getAllowedOrderTransitions,
  getManagedOrder,
  listManagedOrders,
  updateOrderNotes,
  transitionManagedOrder,
  confirmSupplierOrder,
  markOrderShipped,
  markOrderDelivered,
  requestReturn,
  approveReturn,
  rejectReturn,
  receiveReturn,
  closeReturn,
  requestRefund,
  processRefund,
  refundOrderDryRun,
  listRefundsForOrder,
  getOrder,
  getCustomerOrder,
  clearOrderRegistry,
  clearOrderEvents,
  clearOrderAuditLog,
  clearReturnRegistry,
  clearRefundRegistry,
  seedOrderEngineFixtures,
  buildSingleItemOrderInput,
  TEST_CUSTOMER_A,
  TEST_CUSTOMER_B,
  isOrderEngineSalesEnabled,
} from "./index";
import {
  clearStockRegistry,
  clearAllReservations,
  clearStockEvents,
  clearStockAuditLog,
} from "@/lib/inventory-engine";

const ORIGINAL_SALES = process.env.BUZZARD_SALES_ENABLED;
const ORIGINAL_STOP = process.env.BUZZARD_EMERGENCY_STOP;

async function createReadyOrder(productId = "reifen-pilot-sport") {
  const created = await createOrder(buildSingleItemOrderInput(productId));
  expect(created.ok).toBe(true);
  expect(created.order).toBeTruthy();
  return created.order!;
}

async function advanceToDelivered(orderId: string) {
  expect(confirmSupplierOrder(orderId, "ops").ok).toBe(true);
  expect(markOrderShipped(orderId, "ops").ok).toBe(true);
  expect(markOrderDelivered(orderId, "ops").ok).toBe(true);
  return getOrder(orderId)!;
}

describe("Order Engine completion", () => {
  beforeEach(() => {
    process.env.BUZZARD_SALES_ENABLED = "0";
    delete process.env.BUZZARD_EMERGENCY_STOP;
    clearOrderRegistry();
    clearOrderEvents();
    clearOrderAuditLog();
    clearReturnRegistry();
    clearRefundRegistry();
    clearStockRegistry();
    clearAllReservations();
    clearStockEvents();
    clearStockAuditLog();
    seedOrderEngineFixtures();
  });

  afterEach(() => {
    if (ORIGINAL_SALES === undefined) delete process.env.BUZZARD_SALES_ENABLED;
    else process.env.BUZZARD_SALES_ENABLED = ORIGINAL_SALES;
    if (ORIGINAL_STOP === undefined) delete process.env.BUZZARD_EMERGENCY_STOP;
    else process.env.BUZZARD_EMERGENCY_STOP = ORIGINAL_STOP;
  });

  describe("safety locks", () => {
    it("keeps sales disabled and live false on dry-run create", async () => {
      expect(isOrderEngineSalesEnabled()).toBe(false);
      const result = await createOrder(buildSingleItemOrderInput("motoroel-5w30"));
      expect(result.ok).toBe(true);
      expect(result.live).toBe(false);
      expect(result.dryRun).toBe(true);
      expect(result.commercialCreated).toBe(false);
      expect(result.realMoneyMovement).toBe(false);
      expect(result.order?.live).toBe(false);
      expect(result.order?.dryRun).toBe(true);
      expect(result.order?.commercial).toBe(false);
      expect(result.order?.orderType).toBe("DRY_RUN");
      expect(result.order?.payment?.dryRun).toBe(true);
    });

    it("blocks commercial orders while sales are disabled", async () => {
      const blocked = await createCommercialOrder(buildSingleItemOrderInput("reifen-pilot-sport"));
      expect(blocked.ok).toBe(false);
      expect(blocked.errorCode).toBe("SALES_DISABLED");
      expect(blocked.live).toBe(false);
      expect(blocked.commercialCreated).toBe(false);
      expect(blocked.order).toBeUndefined();
    });

    it("still blocks commercial placement if the sales flag is observed", async () => {
      process.env.BUZZARD_SALES_ENABLED = "1";
      const blocked = await createOrder(
        buildSingleItemOrderInput("reifen-pilot-sport", { commercial: true, orderType: "COMMERCIAL" })
      );
      expect(blocked.ok).toBe(false);
      expect(blocked.errorCode).toBe("COMMERCIAL_BLOCKED");
      expect(blocked.realMoneyMovement).toBe(false);
    });
  });

  describe("validation", () => {
    it("rejects missing street, city, and postal code", () => {
      const input = buildSingleItemOrderInput("reifen-pilot-sport");
      const result = validateCreateOrderInput({
        ...input,
        shippingAddress: { ...input.shippingAddress, street: "", city: "", postalCode: "" },
      });
      expect(result.valid).toBe(false);
      expect(result.errors.map((e) => e.message)).toEqual(
        expect.arrayContaining(["SHIPPING_STREET_MISSING", "SHIPPING_CITY_MISSING", "SHIPPING_POSTAL_CODE_MISSING"])
      );
    });

    it("rejects non-integer, oversized, and duplicate quantities", async () => {
      const fractional = await createOrder(
        buildSingleItemOrderInput("reifen-pilot-sport", { items: [{ productId: "reifen-pilot-sport", quantity: 1.5 }] })
      );
      expect(fractional.ok).toBe(false);
      expect(fractional.errorCode).toBe("VALIDATION_FAILED");

      const oversized = await createOrder(
        buildSingleItemOrderInput("reifen-pilot-sport", { items: [{ productId: "reifen-pilot-sport", quantity: 100 }] })
      );
      expect(oversized.ok).toBe(false);

      const duplicate = await createOrder(
        buildSingleItemOrderInput("reifen-pilot-sport", {
          items: [
            { productId: "reifen-pilot-sport", quantity: 1 },
            { productId: "reifen-pilot-sport", quantity: 1 },
          ],
        })
      );
      expect(duplicate.ok).toBe(false);
      expect(duplicate.errorMessage).toContain("DUPLICATE_PRODUCT");
    });

    it("rejects invalid email, unknown channel, and currency mismatch", async () => {
      const email = await createOrder(buildSingleItemOrderInput("reifen-pilot-sport", { customerEmail: "not-an-email" }));
      expect(email.errorCode).toBe("VALIDATION_FAILED");

      const channel = await createOrder(
        buildSingleItemOrderInput("reifen-pilot-sport", { channel: "unknown" as "direct" })
      );
      expect(channel.errorMessage).toContain("CHANNEL_UNKNOWN");

      const currency = await createOrder(buildSingleItemOrderInput("reifen-pilot-sport", { currency: "USD" }));
      expect(currency.errorMessage).toContain("CURRENCY_MARKET_MISMATCH");
    });

    it("rejects invalid shipping country codes", async () => {
      const result = await createOrder(
        buildSingleItemOrderInput("reifen-pilot-sport", {
          shippingAddress: {
            ...buildSingleItemOrderInput("reifen-pilot-sport").shippingAddress,
            country: "Germany",
          },
        })
      );
      expect(result.ok).toBe(false);
      expect(result.errorCode).toBe("INVALID_COUNTRY");
    });

    it("conflicts when the same idempotency key is reused with a different payload", async () => {
      const first = await createOrder(
        buildSingleItemOrderInput("reifen-pilot-sport", { idempotencyKey: "idem_conflict" })
      );
      expect(first.ok).toBe(true);
      const conflict = await createOrder(
        buildSingleItemOrderInput("motoroel-5w30", { idempotencyKey: "idem_conflict" })
      );
      expect(conflict.ok).toBe(false);
      expect(conflict.errorCode).toBe("IDEMPOTENCY_CONFLICT");
    });
  });

  describe("management and status", () => {
    it("exposes allowed transitions and blocks illegal jumps", async () => {
      const order = await createReadyOrder();
      const managed = getManagedOrder(order.orderId);
      expect(managed.ok).toBe(true);
      expect(managed.live).toBe(false);
      expect(managed.data?.allowedTransitions).toContain("SUPPLIER_CONFIRMED");
      expect(canTransitionOrderStatus("SUPPLIER_PENDING", "DELIVERED")).toBe(false);
      expect(getAllowedOrderTransitions("DELIVERED")).toEqual(
        expect.arrayContaining(["RETURN_REQUESTED", "REFUNDED", "PARTIALLY_REFUNDED"])
      );

      const illegal = transitionManagedOrder({ orderId: order.orderId, toStatus: "DELIVERED", actor: "ops" });
      expect(illegal.ok).toBe(false);
      expect(illegal.code).toBe("INVALID_TRANSITION");
    });

    it("advances supplier confirmation, dry-run ship, and delivery", async () => {
      const order = await createReadyOrder("motoroel-5w30");
      const confirmed = confirmSupplierOrder(order.orderId, "ops");
      expect(confirmed.ok).toBe(true);
      expect(confirmed.data?.status).toBe("SUPPLIER_CONFIRMED");
      expect(confirmed.data?.supplierOrders[0].status).toBe("CONFIRMED");
      expect(confirmed.data?.supplierOrders[0].dryRun).toBe(true);

      const shipped = markOrderShipped(order.orderId, "ops");
      expect(shipped.ok).toBe(true);
      expect(shipped.data?.status).toBe("SHIPPED");
      expect(shipped.data?.fulfillmentStatus).toBe("SHIPPED");
      expect(shipped.data?.tracking?.trackingStatus).toBe("DRY_RUN_NO_LABEL");

      const delivered = markOrderDelivered(order.orderId, "ops");
      expect(delivered.ok).toBe(true);
      expect(delivered.data?.status).toBe("DELIVERED");
      expect(delivered.realMoneyMovement).toBe(false);
    });

    it("blocks customer status mutation and isolates customer reads", async () => {
      const order = await createReadyOrder();
      const customerJump = transitionManagedOrder({
        orderId: order.orderId,
        toStatus: "SUPPLIER_CONFIRMED",
        customerId: TEST_CUSTOMER_A,
      });
      expect(customerJump.ok).toBe(false);
      expect(customerJump.code).toBe("UNAUTHORIZED");

      const other = getManagedOrder(order.orderId, { customerId: TEST_CUSTOMER_B });
      expect(other.ok).toBe(false);
      expect(getCustomerOrder(order.orderId, TEST_CUSTOMER_B)).toBeNull();
    });

    it("updates notes and lists managed orders", async () => {
      const order = await createReadyOrder();
      const noted = updateOrderNotes({ orderId: order.orderId, notes: "Hold for address check", actor: "ops" });
      expect(noted.ok).toBe(true);
      expect(noted.data?.notes).toBe("Hold for address check");

      const listed = listManagedOrders({ customerId: TEST_CUSTOMER_A, status: "SUPPLIER_PENDING" });
      expect(listed.ok).toBe(true);
      expect(listed.data?.some((row) => row.orderId === order.orderId)).toBe(true);
    });
  });

  describe("cancellation", () => {
    it("cancels a captured dry-run order, releases stock, and refunds without moving money", async () => {
      const order = await createReadyOrder("bremsscheibe-280");
      expect(order.paymentStatus).toBe("CAPTURED");
      const cancelled = cancelOrder(order.orderId, { customerId: TEST_CUSTOMER_A });
      expect(cancelled.ok).toBe(true);
      expect(cancelled.order?.status).toBe("CANCELLED");
      expect(cancelled.order?.reservationIds).toEqual([]);
      expect(cancelled.order?.paymentStatus).toBe("REFUNDED");
      expect(cancelled.order?.returnRefund.refundStatus).toBe("COMPLETED");
      expect(cancelled.live).toBe(false);
      expect(cancelled.realMoneyMovement).toBe(false);
      expect(listRefundsForOrder(order.orderId)[0]?.realMoneyMovement).toBe(false);
    });

    it("is idempotent and rejects unauthorized or delivered cancellation", async () => {
      const order = await createReadyOrder();
      expect(cancelOrder(order.orderId, { customerId: TEST_CUSTOMER_A }).ok).toBe(true);
      const replay = cancelOrder(order.orderId, { customerId: TEST_CUSTOMER_A });
      expect(replay.ok).toBe(true);
      expect(replay.idempotentReplay).toBe(true);

      const other = await createReadyOrder("motoroel-5w30");
      const unauthorized = cancelOrder(other.orderId, { customerId: TEST_CUSTOMER_B });
      expect(unauthorized.ok).toBe(false);
      expect(unauthorized.errorCode).toBe("UNAUTHORIZED");

      const delivered = await advanceToDelivered((await createReadyOrder("bremsbelaege-vorder")).orderId);
      expect(isCancellableStatus(delivered.status)).toBe(false);
      const blocked = cancelOrder(delivered.orderId, { customerId: TEST_CUSTOMER_A });
      expect(blocked.ok).toBe(false);
      expect(blocked.errorMessage).toContain("CANNOT_CANCEL_STATUS:DELIVERED");
    });

    it("allows cancellation after supplier confirmation and before shipment", async () => {
      const order = await createReadyOrder();
      expect(confirmSupplierOrder(order.orderId, "ops").ok).toBe(true);
      expect(isCancellableStatus("SUPPLIER_CONFIRMED")).toBe(true);
      const cancelled = cancelOrder(order.orderId, { actor: "ops" });
      expect(cancelled.ok).toBe(true);
      expect(cancelled.order?.status).toBe("CANCELLED");
    });
  });

  describe("returns", () => {
    it("rejects returns before shipment", async () => {
      const order = await createReadyOrder();
      const requested = requestReturn({
        orderId: order.orderId,
        customerId: TEST_CUSTOMER_A,
        reason: "Too early",
      });
      expect(requested.ok).toBe(false);
      expect(requested.code).toBe("RETURN_NOT_ALLOWED");
    });

    it("runs request, approve, receive, and close on a delivered order", async () => {
      const delivered = await advanceToDelivered((await createReadyOrder()).orderId);
      const requested = requestReturn({
        orderId: delivered.orderId,
        customerId: TEST_CUSTOMER_A,
        reason: "Damaged packaging",
      });
      expect(requested.ok).toBe(true);
      expect(requested.data?.order.status).toBe("RETURN_REQUESTED");
      expect(requested.data?.returnCase.status).toBe("REQUESTED");
      expect(requested.live).toBe(false);

      const approved = approveReturn({ returnId: requested.data!.returnCase.returnId, actor: "ops" });
      expect(approved.data?.returnCase.status).toBe("APPROVED");

      const received = receiveReturn({ returnId: requested.data!.returnCase.returnId, actor: "ops" });
      expect(received.data?.order.status).toBe("RETURNED");
      expect(received.data?.returnCase.status).toBe("RECEIVED");

      const closed = closeReturn({ returnId: requested.data!.returnCase.returnId, actor: "ops" });
      expect(closed.data?.returnCase.status).toBe("CLOSED");
    });

    it("restores delivered status when a return is rejected", async () => {
      const delivered = await advanceToDelivered((await createReadyOrder("motoroel-5w30")).orderId);
      const requested = requestReturn({
        orderId: delivered.orderId,
        customerId: TEST_CUSTOMER_A,
        reason: "Changed mind",
      });
      const rejected = rejectReturn({
        returnId: requested.data!.returnCase.returnId,
        actor: "ops",
        reason: "OUTSIDE_POLICY",
      });
      expect(rejected.ok).toBe(true);
      expect(rejected.data?.returnCase.status).toBe("REJECTED");
      expect(rejected.data?.order.status).toBe("DELIVERED");
    });

    it("blocks another customer from opening a return", async () => {
      const delivered = await advanceToDelivered((await createReadyOrder()).orderId);
      const denied = requestReturn({
        orderId: delivered.orderId,
        customerId: TEST_CUSTOMER_B,
        reason: "Not mine",
      });
      expect(denied.ok).toBe(false);
      expect(denied.code).toBe("UNAUTHORIZED");
    });
  });

  describe("refund workflow", () => {
    it("completes a dry-run refund after return receipt without moving money", async () => {
      const delivered = await advanceToDelivered((await createReadyOrder()).orderId);
      const requestedReturn = requestReturn({
        orderId: delivered.orderId,
        customerId: TEST_CUSTOMER_A,
        reason: "Defective",
      });
      approveReturn({ returnId: requestedReturn.data!.returnCase.returnId, actor: "ops" });
      receiveReturn({ returnId: requestedReturn.data!.returnCase.returnId, actor: "ops" });

      const refunded = refundOrderDryRun({
        orderId: delivered.orderId,
        reason: "RETURN_RECEIVED",
        actor: "ops",
      });
      expect(refunded.ok).toBe(true);
      expect(refunded.live).toBe(false);
      expect(refunded.dryRun).toBe(true);
      expect(refunded.realMoneyMovement).toBe(false);
      expect(refunded.data?.refund.realMoneyMovement).toBe(false);
      expect(refunded.data?.order.status).toBe("REFUNDED");
      expect(refunded.data?.order.paymentStatus).toBe("REFUNDED");
      expect(refunded.data?.order.returnRefund.refundAmount).toBe(delivered.totalGross);
    });

    it("supports partial refunds and rejects amounts above the remaining total", async () => {
      const delivered = await advanceToDelivered((await createReadyOrder("motoroel-5w30")).orderId);
      const partialAmount = Math.round((delivered.totalGross / 2) * 100) / 100;
      const partial = refundOrderDryRun({
        orderId: delivered.orderId,
        amount: partialAmount,
        reason: "PARTIAL_GOODWILL",
        actor: "ops",
      });
      expect(partial.ok).toBe(true);
      expect(partial.data?.order.status).toBe("PARTIALLY_REFUNDED");
      expect(partial.data?.refund.status).toBe("PARTIAL");

      const overflow = requestRefund({
        orderId: delivered.orderId,
        amount: delivered.totalGross,
        reason: "TOO_MUCH",
      });
      expect(overflow.ok).toBe(false);
      expect(overflow.code).toBe("REFUND_AMOUNT_INVALID");

      const remainder = refundOrderDryRun({
        orderId: delivered.orderId,
        reason: "REMAINDER",
        actor: "ops",
      });
      expect(remainder.ok).toBe(true);
      expect(getOrder(delivered.orderId)?.status).toBe("REFUNDED");
    });

    it("does not process a refund twice as a new money movement", async () => {
      const order = await createReadyOrder();
      const requested = requestRefund({ orderId: order.orderId, reason: "MANUAL" });
      expect(requested.ok).toBe(true);
      const first = processRefund({ refundId: requested.data!.refundId, actor: "ops" });
      const second = processRefund({ refundId: requested.data!.refundId, actor: "ops" });
      expect(first.ok).toBe(true);
      expect(second.ok).toBe(true);
      expect(second.code).toBe("IDEMPOTENT_REPLAY");
      expect(second.data?.realMoneyMovement).toBe(false);
      expect(listRefundsForOrder(order.orderId)).toHaveLength(1);
    });
  });
});
