import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { createRequire } from "node:module";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadIsolatedBuzzardDatabase, releaseIsolatedDatabase } from "./helpers/isolatedDatabase.mjs";

const require = createRequire(import.meta.url);
const { db, dbPath } = loadIsolatedBuzzardDatabase(require, "m05");
const orderService = require("../lib/commerce/orderService.js");
const { ORDER_TRANSITIONS } = require("../core/commerceConstants.js");

const here = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(here, "..", "data");
const auditLogPath = path.join(dataDir, "audit-log.json");
const securityLogPath = path.join(dataDir, "security-log.json");

const ids = ["ord_m05_409", "ord_m05_403", "ord_m05_ok", "ord_m05_meta"];

function fileSha256(filePath) {
  if (!fs.existsSync(filePath)) return "absent";
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex");
}

const hashesAtStart = {
  audit: fileSha256(auditLogPath),
  security: fileSha256(securityLogPath),
};

function insertOrder(id, status, metadata = {}, customerId = "cust_m05") {
  db.prepare("DELETE FROM commerce_orders WHERE id = ?").run(id);
  db.prepare(`
    INSERT INTO commerce_orders(
      id, checkout_id, customer_id, order_type, status, payment_status, fulfillment_status,
      currency, subtotal, shipping, tax, discount, total, items_json, metadata_json
    ) VALUES (?, 'chk_m05', ?, 'DRY_RUN', ?, 'NONE', 'NONE', 'EUR', 10, 0, 0, 0, 10, '[]', ?)
  `).run(id, customerId, status, JSON.stringify(metadata));
}

function unknownShape(status) {
  return {
    status,
    known: false,
    allowedNext: [],
    contradictions: [{ code: "unknown_status", field: "status" }],
  };
}

let realWrite;

beforeAll(() => {
  realWrite = fs.writeFileSync;
  fs.writeFileSync = function (file, data, ...rest) {
    const base = path.basename(String(file));
    if (base === "audit-log.json" || base === "security-log.json") return;
    return realWrite.call(fs, file, data, ...rest);
  };
  for (const id of ids) db.prepare("DELETE FROM commerce_orders WHERE id = ?").run(id);
});

afterAll(() => {
  fs.writeFileSync = realWrite;
  for (const id of ids) db.prepare("DELETE FROM commerce_orders WHERE id = ?").run(id);
  releaseIsolatedDatabase(db, dbPath);
});

describe("M05 read-only order consistency", () => {
  it("recognizes CONFIRMED and its allowed transitions", () => {
    const result = orderService.readOrderTransitionConsistency("CONFIRMED");
    expect(result.known).toBe(true);
    expect(result.status).toBe("CONFIRMED");
    expect(result.contradictions).toEqual([]);
    expect(result.allowedNext).toEqual(["PROCESSING", "CANCELLED"]);
  });

  it("treats CANCELLED as a known terminal status", () => {
    const result = orderService.readOrderTransitionConsistency("CANCELLED");
    expect(result).toEqual({
      status: "CANCELLED",
      known: true,
      allowedNext: [],
      contradictions: [],
    });
  });

  it("reports unknown_status for an unknown name and for empty or invalid values", () => {
    expect(orderService.readOrderTransitionConsistency("NOT_A_STATUS")).toEqual(unknownShape("NOT_A_STATUS"));
    expect(orderService.readOrderTransitionConsistency(null)).toEqual(unknownShape(null));
    expect(orderService.readOrderTransitionConsistency(undefined)).toEqual(unknownShape(undefined));
    expect(orderService.readOrderTransitionConsistency("")).toEqual(unknownShape(""));
    expect(orderService.readOrderTransitionConsistency(12)).toEqual(unknownShape(12));
    expect(orderService.readOrderTransitionConsistency({ status: "CONFIRMED" })).toEqual(
      unknownShape({ status: "CONFIRMED" })
    );
  });

  it("returns an independent copy of allowedNext", () => {
    const before = Array.from(ORDER_TRANSITIONS.CONFIRMED);
    const first = orderService.readOrderTransitionConsistency("CONFIRMED");
    const second = orderService.readOrderTransitionConsistency("CONFIRMED");
    expect(first.allowedNext).not.toBe(second.allowedNext);
    expect(first.allowedNext).not.toBe(ORDER_TRANSITIONS.CONFIRMED);
    first.allowedNext.push("HACKED");
    first.allowedNext[0] = "CHANGED";
    expect(Array.from(ORDER_TRANSITIONS.CONFIRMED)).toEqual(before);
    expect(orderService.readOrderTransitionConsistency("CONFIRMED").allowedNext).toEqual(before);
  });

  it("does not touch the database", () => {
    const original = db.prepare;
    let calls = 0;
    db.prepare = () => {
      calls += 1;
      throw new Error("db_access");
    };
    try {
      expect(orderService.readOrderTransitionConsistency("CONFIRMED").known).toBe(true);
      expect(orderService.readOrderTransitionConsistency(null).contradictions[0].code).toBe("unknown_status");
      expect(calls).toBe(0);
    } finally {
      db.prepare = original;
    }
  });

  it("keeps transitionOrderStatus responses", () => {
    expect(orderService.transitionOrderStatus("ord_m05_missing", "CONFIRMED")).toMatchObject({
      error: "order_not_found",
      status: 404,
    });

    insertOrder("ord_m05_409", "CONFIRMED");
    const illegal = orderService.transitionOrderStatus("ord_m05_409", "CONFIRMED");
    expect(illegal).toMatchObject({ error: "illegal_order_transition", status: 409 });
    expect(db.prepare("SELECT status FROM commerce_orders WHERE id = ?").get("ord_m05_409").status).toBe("CONFIRMED");

    insertOrder("ord_m05_403", "PAYMENT_PENDING");
    const blocked = orderService.transitionOrderStatus("ord_m05_403", "PAID");
    expect(blocked).toMatchObject({ error: "PAYMENT_NOT_LIVE", code: "PAYMENT_NOT_LIVE", status: 403 });
    expect(db.prepare("SELECT status FROM commerce_orders WHERE id = ?").get("ord_m05_403").status).toBe("PAYMENT_PENDING");

    insertOrder("ord_m05_ok", "PENDING", {}, null);
    const moved = orderService.transitionOrderStatus("ord_m05_ok", "CONFIRMED");
    expect(moved.status).toBe("CONFIRMED");
    expect(moved.error).toBeUndefined();
    expect(db.prepare("SELECT status FROM commerce_orders WHERE id = ?").get("ord_m05_ok").status).toBe("CONFIRMED");
  });

  it("keeps metadata out of the customer order response", () => {
    insertOrder("ord_m05_meta", "CONFIRMED", { paymentReference: "pay-m05", supplierOrderSubmitted: false });
    const customer = orderService.getOrder("ord_m05_meta", { customerId: "cust_m05" });
    expect(customer).not.toHaveProperty("metadata");
    expect(customer.status).toBe("CONFIRMED");
    const stored = db.prepare("SELECT metadata_json FROM commerce_orders WHERE id = ?").get("ord_m05_meta");
    expect(stored.metadata_json).toContain("pay-m05");
  });

  it("does not change the real audit or security log", () => {
    expect(fileSha256(auditLogPath)).toBe(hashesAtStart.audit);
    expect(fileSha256(securityLogPath)).toBe(hashesAtStart.security);
  });
});
