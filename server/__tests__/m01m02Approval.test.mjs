import { describe, it, expect, afterAll } from "vitest";
import { createRequire } from "node:module";
import fs from "node:fs";
import os from "node:os";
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
  const { maskAuditFields, logAudit, MAX_MASK_DEPTH } = require("../lib/coreAudit.js");
  const { openTempShipmentFindings } = require("../lib/operations/shipmentFindings.js");
  const auditJs = require("../lib/audit.js");
  const MARK = "fake-marker-value";
  const tempDb = path.join(os.tmpdir(), `buzzard-m01-mask-${process.pid}.db`);

  function nest(levels, leaf) {
    let node = leaf;
    for (let i = 0; i < levels; i += 1) node = { level: node };
    return node;
  }

  function heldWrite(fn) {
    const realWrite = fs.writeFileSync;
    const captured = [];
    fs.writeFileSync = function (file, data, ...rest) {
      if (path.basename(String(file)) === "audit-log.json") {
        captured.push(String(data));
        return;
      }
      return realWrite.call(fs, file, data, ...rest);
    };
    try {
      fn(captured);
      return captured;
    } finally {
      fs.writeFileSync = realWrite;
    }
  }

  afterAll(() => {
    for (const suffix of ["", "-wal", "-shm"]) {
      const file = `${tempDb}${suffix}`;
      if (fs.existsSync(file)) fs.unlinkSync(file);
    }
  });

  it("masks top-level password and apiKey and keeps ordinary text", () => {
    const masked = maskAuditFields({
      field: "note",
      oldValue: "keep-old",
      newValue: "keep-new",
      metadata: {
        apiKey: MARK,
        password: MARK,
        secretsRedacted: true,
        note: "apiKey stays in this text",
        secretNote: "ordinary",
        session: "ordinary",
      },
    });
    expect(masked.metadata.apiKey).toBe("[REDACTED]");
    expect(masked.metadata.password).toBe("[REDACTED]");
    expect(masked.metadata.secretsRedacted).toBe(true);
    expect(masked.metadata.note).toBe("apiKey stays in this text");
    expect(masked.metadata.secretNote).toBe("ordinary");
    expect(masked.metadata.session).toBe("ordinary");
    expect(masked.oldValue).toBe("keep-old");
    expect(masked.newValue).toBe("keep-new");
    expect(JSON.stringify(masked)).not.toContain(MARK);
    expect(auditLogStamp()).toBe(before);
  });

  it("masks secret field values and leaves ordinary status values", () => {
    const byField = maskAuditFields({
      field: "password",
      oldValue: MARK,
      newValue: MARK,
      metadata: { note: "kept" },
    });
    expect(byField.field).toBe("password");
    expect(byField.oldValue).toBe("[REDACTED]");
    expect(byField.newValue).toBe("[REDACTED]");
    expect(byField.metadata.note).toBe("kept");

    const status = maskAuditFields({
      field: "status",
      oldValue: "DRAFT",
      newValue: "PAID",
      metadata: { note: "kept" },
    });
    expect(status.oldValue).toBe("DRAFT");
    expect(status.newValue).toBe("PAID");
  });

  it("masks nested objects, arrays, deep keys, case differences, and token names", () => {
    const metadata = {
      nested: { apiKey: MARK, password: MARK },
      list: [{ accessToken: MARK }, { values: [{ refresh_token: MARK }] }],
      deep: nest(5, { client_secret: MARK }),
      Password: MARK,
      APIKEY: MARK,
      api_key: MARK,
      access_token: MARK,
      refreshToken: MARK,
      Authorization: MARK,
      secret: MARK,
      privateKey: MARK,
      private_key: MARK,
      credentials: MARK,
      cookie: MARK,
      sessionToken: MARK,
      session_token: MARK,
      clientSecret: MARK,
    };
    const masked = maskAuditFields({ metadata }).metadata;
    expect(masked.nested).toEqual({ apiKey: "[REDACTED]", password: "[REDACTED]" });
    expect(masked.list[0].accessToken).toBe("[REDACTED]");
    expect(masked.list[1].values[0].refresh_token).toBe("[REDACTED]");
    let node = masked.deep;
    for (let i = 0; i < 5; i += 1) node = node.level;
    expect(node.client_secret).toBe("[REDACTED]");
    for (const key of [
      "Password",
      "APIKEY",
      "api_key",
      "access_token",
      "refreshToken",
      "Authorization",
      "secret",
      "privateKey",
      "private_key",
      "credentials",
      "cookie",
      "sessionToken",
      "session_token",
      "clientSecret",
    ]) {
      expect(masked[key]).toBe("[REDACTED]");
    }
    expect(JSON.stringify(masked)).not.toContain(MARK);
  });

  it("stops at the depth limit without copying the unexamined object", () => {
    const masked = maskAuditFields({
      metadata: nest(MAX_MASK_DEPTH, { password: MARK, note: "hidden" }),
    }).metadata;
    let node = masked;
    for (let i = 0; i < MAX_MASK_DEPTH - 1; i += 1) node = node.level;
    expect(node.level).toBe("[DEPTH_LIMIT]");
    expect(JSON.stringify(masked)).not.toContain(MARK);
    expect(JSON.stringify(masked)).not.toContain("hidden");
  });

  it("keeps primitives, replaces unsupported values, and does not mutate the input", () => {
    expect(maskAuditFields({ metadata: null }).metadata).toBeNull();
    expect(maskAuditFields({ metadata: "text" }).metadata).toBe("text");
    expect(maskAuditFields({ metadata: 5 }).metadata).toBe(5);
    expect(maskAuditFields({ metadata: false }).metadata).toBe(false);
    expect(maskAuditFields({ oldValue: 0 }).oldValue).toBe(0);

    const original = {
      password: MARK,
      nested: { apiKey: MARK },
      count: 1n,
      fn() {},
      label: Symbol("s"),
    };
    original.self = original;
    const snapshot = {
      password: original.password,
      nested: original.nested,
      self: original.self,
    };
    const masked = maskAuditFields({ metadata: original }).metadata;
    expect(masked.password).toBe("[REDACTED]");
    expect(masked.nested.apiKey).toBe("[REDACTED]");
    expect(masked.self).toBe("[CIRCULAR]");
    expect(masked.count).toBe("[UNSUPPORTED]");
    expect(masked.fn).toBe("[UNSUPPORTED]");
    expect(masked.label).toBe("[UNSUPPORTED]");
    expect(original.password).toBe(snapshot.password);
    expect(original.nested).toBe(snapshot.nested);
    expect(original.nested.apiKey).toBe(MARK);
    expect(original.self).toBe(snapshot.self);
    expect(JSON.stringify(masked)).not.toContain(MARK);
  });

  it("does not put sensitive values into errors or the audit log", () => {
    const explosive = {
      get note() {
        throw new Error(MARK);
      },
    };
    const masked = maskAuditFields({ metadata: explosive }).metadata;
    expect(masked.note).toBe("[UNSUPPORTED]");
    expect(JSON.stringify(masked)).not.toContain(MARK);

    const captured = heldWrite(() => {
      logAudit({
        action: "mask.check",
        entityType: "finding",
        entityId: "sf-1",
        field: "note",
        metadata: { password: MARK, nested: { accessToken: MARK } },
      });
      auditJs.logAudit({
        userId: "user-1",
        userEmail: "user@test",
        action: "field_update",
        entityType: "account",
        entityId: "acc-1",
        field: "status",
        oldValue: "DRAFT",
        newValue: "PAID",
      });
    });
    expect(captured.join("\n")).not.toContain(MARK);
    const coreEntry = JSON.parse(captured[0]).at(-1);
    expect(coreEntry.metadata.password).toBe("[REDACTED]");
    expect(coreEntry.metadata.nested.accessToken).toBe("[REDACTED]");
    const legacyEntry = JSON.parse(captured[1]).at(-1);
    expect(legacyEntry.oldValue).toBe("DRAFT");
    expect(legacyEntry.newValue).toBe("PAID");
    expect(legacyEntry.field).toBe("status");
    expect(auditLogStamp()).toBe(before);
  });

  it("masks M11 event metadata through the central helper", () => {
    const store = openTempShipmentFindings(tempDb);
    const original = {
      note: "visible",
      nested: { apiKey: MARK, items: [{ refreshToken: MARK }] },
    };
    const created = store.createFinding(
      { id: "actor-order", role: "order_manager" },
      {
        fulfillmentId: "ful-mask",
        category: "carrier",
        code: "note",
        metadata: original,
      },
    );
    expect(created.ok).toBe(true);
    expect(created.finding.events[0].metadata.note).toBe("visible");
    expect(created.finding.events[0].metadata.nested.apiKey).toBe("[REDACTED]");
    expect(created.finding.events[0].metadata.nested.items[0].refreshToken).toBe("[REDACTED]");
    expect(original.nested.apiKey).toBe(MARK);
    expect(JSON.stringify(created.finding)).not.toContain(MARK);
    store.close();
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
