import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { createRequire } from "node:module";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadIsolatedBuzzardDatabase, releaseIsolatedDatabase } from "./helpers/isolatedDatabase.mjs";

const require = createRequire(import.meta.url);
const { db, dbPath } = loadIsolatedBuzzardDatabase(require, "m07");
const orderService = require("../lib/commerce/orderService.js");
const coreAudit = require("../lib/coreAudit.js");

const dataDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "data");
const auditLogPath = path.join(dataDir, "audit-log.json");
const securityLogPath = path.join(dataDir, "security-log.json");

const ids = [
  "ord_m07_success",
  "ord_m07_failed",
  "ord_m07_same",
  "ord_m07_audit_error",
];

function fileSha256(filePath) {
  if (!fs.existsSync(filePath)) return "absent";
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex");
}

const hashesAtStart = {
  audit: fileSha256(auditLogPath),
  security: fileSha256(securityLogPath),
};

function insertOrder(id, status) {
  db.prepare("DELETE FROM commerce_orders WHERE id = ?").run(id);
  db.prepare(`
    INSERT INTO commerce_orders(
      id, checkout_id, customer_id, order_type, status, payment_status, fulfillment_status,
      currency, subtotal, shipping, tax, discount, total, items_json, metadata_json
    ) VALUES (?, ?, NULL, 'DRY_RUN', ?, 'NONE', 'NONE', 'EUR', 10, 0, 0, 0, 10, ?, ?)
  `).run(
    id,
    `chk_${id}`,
    status,
    JSON.stringify([{ productId: "p1", title: "Item", quantity: 1, priceSnapshot: 10, lineTotal: 10 }]),
    JSON.stringify({
      paymentReference: "pay-secret-m07",
      supplierId: "sup-secret-m07",
      supplierCost: 4,
      customerEmail: "buyer@example.com",
    }),
  );
}

function withIsolatedAudit(fn) {
  const original = coreAudit.logAudit;
  const calls = [];
  coreAudit.logAudit = (entry) => {
    calls.push(entry);
  };
  const realWrite = fs.writeFileSync;
  fs.writeFileSync = function (file, data, ...rest) {
    const base = path.basename(String(file));
    if (base === "audit-log.json" || base === "security-log.json") return;
    return realWrite.call(fs, file, data, ...rest);
  };
  try {
    return fn(calls);
  } finally {
    coreAudit.logAudit = original;
    fs.writeFileSync = realWrite;
  }
}

beforeAll(() => {
  for (const id of ids) db.prepare("DELETE FROM commerce_orders WHERE id = ?").run(id);
});

afterAll(() => {
  for (const id of ids) db.prepare("DELETE FROM commerce_orders WHERE id = ?").run(id);
  releaseIsolatedDatabase(db, dbPath);
});

describe("M07 order status audit event", () => {
  it("writes one audit event after a successful transition", () => {
    insertOrder("ord_m07_success", "PENDING");
    const captured = withIsolatedAudit((calls) => {
      const result = orderService.transitionOrderStatus("ord_m07_success", "CONFIRMED");
      expect(result.status).toBe("CONFIRMED");
      return calls;
    });
    expect(captured).toHaveLength(1);
    expect(captured[0].action).toBe("commerce.order_status");
  });

  it("records only the order id and the old and new status", () => {
    insertOrder("ord_m07_success", "PENDING");
    const captured = withIsolatedAudit((calls) => {
      orderService.transitionOrderStatus("ord_m07_success", "CONFIRMED");
      return calls;
    });
    expect(captured).toEqual([
      {
        action: "commerce.order_status",
        entityType: "order",
        entityId: "ord_m07_success",
        field: "status",
        oldValue: "PENDING",
        newValue: "CONFIRMED",
      },
    ]);
    const text = JSON.stringify(captured[0]);
    expect(text).not.toContain("pay-secret-m07");
    expect(text).not.toContain("sup-secret-m07");
    expect(text).not.toContain("buyer@example.com");
    expect(text).not.toContain("supplierCost");
    expect(text).not.toContain("productId");
  });

  it("does not audit a failed transition", () => {
    insertOrder("ord_m07_failed", "PAYMENT_PENDING");
    const captured = withIsolatedAudit((calls) => {
      const result = orderService.transitionOrderStatus("ord_m07_failed", "PAID");
      expect(result.code).toBe("PAYMENT_NOT_LIVE");
      expect(result.status).toBe(403);
      return calls;
    });
    expect(captured).toEqual([]);
    const row = db.prepare("SELECT status FROM commerce_orders WHERE id = ?").get("ord_m07_failed");
    expect(row.status).toBe("PAYMENT_PENDING");
  });

  it("does not audit when the status is sent again", () => {
    insertOrder("ord_m07_same", "PENDING");
    const captured = withIsolatedAudit((calls) => {
      const first = orderService.transitionOrderStatus("ord_m07_same", "CONFIRMED");
      expect(first.status).toBe("CONFIRMED");
      const again = orderService.transitionOrderStatus("ord_m07_same", "CONFIRMED");
      expect(again.status).toBe(409);
      return calls;
    });
    expect(captured).toHaveLength(1);
    expect(captured[0].newValue).toBe("CONFIRMED");
    const row = db.prepare("SELECT status FROM commerce_orders WHERE id = ?").get("ord_m07_same");
    expect(row.status).toBe("CONFIRMED");
  });

  it("keeps the completed transition when the audit write throws", () => {
    insertOrder("ord_m07_audit_error", "PENDING");
    const original = coreAudit.logAudit;
    const realWrite = fs.writeFileSync;
    coreAudit.logAudit = () => {
      throw new Error("audit_failed");
    };
    fs.writeFileSync = function (file, data, ...rest) {
      const base = path.basename(String(file));
      if (base === "audit-log.json" || base === "security-log.json") return;
      return realWrite.call(fs, file, data, ...rest);
    };
    try {
      const result = orderService.transitionOrderStatus("ord_m07_audit_error", "CANCELLED");
      expect(result.status).toBe("CANCELLED");
      expect(result.error).toBeUndefined();
    } finally {
      coreAudit.logAudit = original;
      fs.writeFileSync = realWrite;
    }
    const row = db.prepare("SELECT status FROM commerce_orders WHERE id = ?").get("ord_m07_audit_error");
    expect(row.status).toBe("CANCELLED");
  });

  it("does not change the real audit or security log", () => {
    expect(fileSha256(auditLogPath)).toBe(hashesAtStart.audit);
    expect(fileSha256(securityLogPath)).toBe(hashesAtStart.security);
  });
});
