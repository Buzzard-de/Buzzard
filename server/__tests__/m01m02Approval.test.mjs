import { describe, it, expect } from "vitest";
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const auditLogPath = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "data", "audit-log.json");

function auditLogStamp() {
  if (!fs.existsSync(auditLogPath)) return "absent";
  const stat = fs.statSync(auditLogPath);
  return `${stat.mtimeMs}:${stat.size}`;
}

describe("M01 maskAuditFields", () => {
  const before = auditLogStamp();
  const { maskAuditFields } = require("../lib/coreAudit.js");

  it("masks exact apiKey and password keys without writing the audit log", () => {
    const masked = maskAuditFields({
      field: "note",
      oldValue: "keep-old",
      newValue: "keep-new",
      metadata: {
        apiKey: "secret-value",
        password: "pw-value",
        secretsRedacted: true,
        note: "apiKey stays in this text",
        nested: { apiKey: "still-visible", password: "still-visible" },
      },
    });

    expect(masked.metadata.apiKey).toBe("[REDACTED]");
    expect(masked.metadata.password).toBe("[REDACTED]");
    expect(masked.metadata.secretsRedacted).toBe(true);
    expect(masked.metadata.note).toBe("apiKey stays in this text");
    expect(masked.metadata.nested).toEqual({ apiKey: "still-visible", password: "still-visible" });
    expect(masked.oldValue).toBe("keep-old");
    expect(masked.newValue).toBe("keep-new");
    expect(auditLogStamp()).toBe(before);
  });

  it("masks old and new values when the field name is exactly apiKey or password", () => {
    const byField = maskAuditFields({
      field: "password",
      oldValue: "old-secret",
      newValue: "new-secret",
      metadata: { note: "kept" },
    });
    expect(byField.field).toBe("password");
    expect(byField.oldValue).toBe("[REDACTED]");
    expect(byField.newValue).toBe("[REDACTED]");
    expect(byField.metadata.note).toBe("kept");

    const other = maskAuditFields({
      field: "status",
      oldValue: "DRAFT",
      newValue: "PAID",
      metadata: { Password: "not-exact", api_key: "not-exact" },
    });
    expect(other.oldValue).toBe("DRAFT");
    expect(other.newValue).toBe("PAID");
    expect(other.metadata.Password).toBe("not-exact");
    expect(other.metadata.api_key).toBe("not-exact");
    expect(auditLogStamp()).toBe(before);
  });
});

describe("M02 rejectClientTotals", () => {
  const v = require("../lib/commerce/commerceValidation.js");

  it("rejects the added client fields and the existing total fields", () => {
    for (const key of ["paymentStatus", "supplierCost", "supplierId", "margin", "items", "subtotal", "total", "tax", "shipping", "discount"]) {
      expect(v.rejectClientTotals({ [key]: key === "items" ? [{ id: "1" }] : "client" }).ok).toBe(false);
      expect(v.rejectClientTotals({ [key]: key === "items" ? [{ id: "1" }] : "client" }).code).toBe("client_totals_rejected");
    }
  });

  it("accepts shippingAddress, shippingMethod, and an empty body", () => {
    expect(v.rejectClientTotals({}).ok).toBe(true);
    expect(v.rejectClientTotals({
      shippingAddress: { country: "DE" },
      shippingMethod: "standard",
      billingAddress: { country: "DE" },
      customerId: "cust_1",
    }).ok).toBe(true);
  });
});
