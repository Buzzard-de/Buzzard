import { describe, it, expect, beforeEach } from "vitest";
import { createRequire } from "node:module";
import crypto from "node:crypto";
import { quoteShippingCost } from "../../lib/checkout/shipping.ts";
import { calculateOrderQuote } from "../../lib/checkout/totals.ts";

const require = createRequire(import.meta.url);
const privacy = require("../lib/customer/customerPrivacyControl.js");
const compliance = require("../lib/compliance/complianceControl.js");
const support = require("../lib/customerSupport.js");
const gates = require("../lib/commerce/eu27ReadinessGates.js");
const { runEu27DryRunChain } = require("../lib/commerce/eu27DryRunChain.js");
const { db } = require("../lib/db.js");
const checkoutService = require("../lib/commerce/checkoutService.js");
const cartService = require("../lib/commerce/cartService.js");
const returns = require("../lib/customer/customerReturnReadiness.js");

function insertUser() {
  const email = `p0-local-${crypto.randomBytes(4).toString("hex")}@example.test`;
  const info = db
    .prepare("INSERT INTO users(email, password_hash, name, role) VALUES (?,?,?,?)")
    .run(email, "x", "P0 Local", "customer");
  return Number(info.lastInsertRowid);
}

describe("EU-27 P0 local software completion", () => {
  beforeEach(() => {
    process.env.BUZZARD_SALES_ENABLED = "0";
    process.env.BUZZARD_CUSTOMER_SUPPORT = "1";
    process.env.BUZZARD_DB_ENABLED = "1";
  });

  it("denies cross-customer export and keeps retention UNKNOWN", () => {
    expect(privacy.assertCustomerDataAccess({ requesterId: "a", ownerId: "b" })).toMatchObject({
      allowed: false,
      code: "customer_data_forbidden",
    });
    expect(privacy.exportForRequester({ requesterId: "a", ownerId: "b" })).toMatchObject({
      exported: false,
      status: 403,
    });
    expect(privacy.evaluateRetentionGate()).toMatchObject({
      retentionPolicy: "UNKNOWN",
      retentionDays: null,
      autoErasureAllowed: false,
    });
    expect(privacy.executeDeletion()).toMatchObject({
      deleted: false,
      autoExecuted: false,
      executeBlocked: true,
    });
    expect(privacy.listCountryPrivacyGates()).toHaveLength(27);
    expect(privacy.redactSecrets({ email: "a@b.de", password_hash: "secret", resetToken: "t" })).toEqual({
      email: "a@b.de",
    });
    expect(privacy.maskForLog({ id: "c1", email: "owner@example.test", phone: "0151123456" }).email).toBe(
      "o***@example.test"
    );
  });

  it("never marks a sanctions checkpoint CLEAR and records history", () => {
    const country = compliance.evaluateCountryCheckpoint("DE", {
      product: "filter",
      endUser: "ordinary workshop",
    });
    expect(country.clear).toBe(false);
    expect(country.hold).toBe(true);
    expect(country.liveLists).toBe(false);
    expect(country.checkSucceeded).toBe(false);
    expect(country.decision).not.toBe("CLEAR");

    const customer = compliance.evaluateCustomerCheckpoint({
      customerId: "cust_local",
      country: "FR",
      customer: "ordinary workshop",
    });
    expect(customer.checkpoint).toBe("customer");
    expect(customer.clear).toBe(false);

    const order = compliance.evaluateOrderCheckpoint({
      orderId: "ord_local",
      country: "IT",
      customerId: "cust_local",
      product: "filter",
      endUser: "ordinary workshop",
    });
    expect(order.hold).toBe(true);
    expect(compliance.assertCheckpointClear(order).blocked).toBe(true);
    expect(compliance.listHistory({ checkpoint: "order", orderId: "ord_local" }).length).toBeGreaterThan(0);

    const listed = compliance.evaluateOrderCheckpoint({
      country: "DE",
      product: "filter",
      endUser: "LISTED-PARTY-FIXTURE",
    });
    expect(listed.decision).toBe("BLOCKED");
    expect(listed.clear).toBe(false);
    expect(gates.evaluateCountryComplianceGate("DE")).toMatchObject({
      sanctionsChecked: false,
      clear: false,
      liveLists: false,
      saleAllowed: false,
    });
  });

  it("routes support tickets by country and language without claiming staff", () => {
    const userId = insertUser();
    const routed = support.routeSupportRequest({ country: "DE", language: "de" });
    expect(routed).toMatchObject({
      country: "DE",
      language: "de",
      routed: true,
      liveStaff: false,
      responseSla: "UNKNOWN",
    });
    expect(support.routeSupportRequest({ country: "IE" }).officialLocaleMissing).toBe(false);
    expect(gates.EU27).toHaveLength(27);
    for (const code of gates.EU27) {
      expect(support.routeSupportRequest({ country: code }).country).toBe(code);
    }

    const ticket = support.createTicket(userId, {
      subject: "Local completion",
      message: "Need a recorded ticket",
      country: "FR",
      language: "fr",
      category: "refund",
      orderNumber: "BZ-P0-TRACK-1",
    });
    expect(ticket.status).toBe("open");
    expect(ticket.country).toBe("FR");
    expect(ticket.language).toBe("fr");
    expect(ticket.requiresHuman).toBe(true);
    expect(ticket.autoReplyLimited).toBe(true);
    expect(ticket.liveStaff).toBe(false);
    expect(support.applyAutomaticSupportAction(ticket.id, "refund")).toMatchObject({
      code: "human_approval_required",
      applied: false,
    });

    const own = support.listOrderTracking(userId, "BZ-P0-TRACK-1");
    expect(own.error).toBeUndefined();
    expect(own.liveTracking).toBe(false);
    const other = support.listOrderTracking(userId + 99999, "BZ-P0-TRACK-1");
    expect(other.status).toBe(404);

    expect(support.createTrackingEvent({ orderNumber: "BZ-P0-TRACK-1", status: "shipped" })).toMatchObject({
      code: "tracking_not_live",
      created: false,
      trackingNumber: null,
    });
  });

  it("fails closed when support is disabled", () => {
    process.env.BUZZARD_CUSTOMER_SUPPORT = "0";
    expect(support.createTicket(1, { subject: "x", message: "y" })).toMatchObject({
      code: "support_unavailable",
      status: 503,
      liveStaff: false,
    });
    process.env.BUZZARD_CUSTOMER_SUPPORT = "1";
  });

  it("does not invent a missing-country shipping price or delivery date", () => {
    expect(quoteShippingCost(20, "standard", "IT", 2)).toMatchObject({
      amount: null,
      blocked: true,
      deliveryPromise: false,
    });
    expect(quoteShippingCost(20, "standard", "DE", 2).blocked).toBe(false);
    const quote = calculateOrderQuote(
      [{ productId: "missing-product", variantIds: [], qty: 1 }],
      "standard",
      undefined,
      "IT"
    );
    expect(quote).toBeNull();
  });

  it("records a blocked dry-run chain and keeps OSS and returns UNKNOWN", () => {
    const chain = runEu27DryRunChain({ country: "DE" });
    expect(chain.realOrderCreated).toBe(false);
    expect(chain.chainPassed).toBe(false);
    expect(chain.salesEnabled).toBe(false);
    expect(chain.steps.every((row) => row.passed === false)).toBe(true);
    expect(gates.getOssRegistrationStatus()).toMatchObject({
      registered: false,
      status: "UNKNOWN",
      legalApproval: false,
    });
    expect(returns.getReturnRefundReadiness()).toMatchObject({
      returnAddress: "UNKNOWN",
      returnWindow: "UNKNOWN",
      refundPath: "UNKNOWN",
    });
  });

  it("blocks checkout completion when sanctions cannot clear", () => {
    const cart = cartService.createCart({ sessionId: `p0-${crypto.randomBytes(3).toString("hex")}` });
    const checkoutId = `chk_p0_${crypto.randomBytes(4).toString("hex")}`;
    db.prepare(
      "INSERT INTO commerce_checkouts (id, cart_id, customer_id, state, order_type) VALUES (?, ?, NULL, 'READY', 'DRY_RUN')"
    ).run(checkoutId, cart.cart.id);
    const completed = checkoutService.completeCheckout(checkoutId, {}, {});
    expect(completed.blocked).toBe(true);
    expect(completed.sanctionsClear).toBe(false);
    expect(completed.realOrderCreation).toBe(false);
    db.prepare("DELETE FROM commerce_checkouts WHERE id = ?").run(checkoutId);
    db.prepare("DELETE FROM commerce_carts WHERE id = ?").run(cart.cart.id);
  });
});
