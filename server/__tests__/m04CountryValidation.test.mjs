import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { createRequire } from "node:module";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadIsolatedBuzzardDatabase, releaseIsolatedDatabase } from "./helpers/isolatedDatabase.mjs";

const require = createRequire(import.meta.url);
const { db, dbPath } = loadIsolatedBuzzardDatabase(require, "m04");
const cartService = require("../lib/commerce/cartService.js");
const checkoutService = require("../lib/commerce/checkoutService.js");
const taxProvider = require("../lib/commerce/taxProvider.js");

const here = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(here, "..", "data");
const auditLogPath = path.join(dataDir, "audit-log.json");
const securityLogPath = path.join(dataDir, "security-log.json");
const checkoutSourcePath = path.join(here, "..", "lib", "commerce", "checkoutService.js");
const renderPath = path.join(here, "..", "..", "render.yaml");

const created = [];

function fileSha256(filePath) {
  if (!fs.existsSync(filePath)) return "absent";
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex");
}

const hashesAtStart = {
  audit: fileSha256(auditLogPath),
  security: fileSha256(securityLogPath),
};

function address(country) {
  const row = {
    line1: "Teststrasse 1",
    city: "Berlin",
    postalCode: "10115",
  };
  if (country !== undefined) row.country = country;
  return row;
}

function openCheckout() {
  const cart = cartService.createCart({ sessionId: `m04-${crypto.randomBytes(4).toString("hex")}` });
  const id = `chk_m04_${crypto.randomBytes(4).toString("hex")}`;
  db.prepare(
    "INSERT INTO commerce_checkouts (id, cart_id, customer_id, state, order_type) VALUES (?, ?, NULL, 'DRAFT', 'DRY_RUN')"
  ).run(id, cart.cart.id);
  created.push({ checkoutId: id, cartId: cart.cart.id });
  return id;
}

function validate(country) {
  const checkoutId = openCheckout();
  const result = checkoutService.validateCheckout(
    checkoutId,
    { shippingAddress: address(country), billingAddress: address(country) },
    { customerId: "cust_m04" }
  );
  return { checkoutId, result };
}

let realWrite;

beforeAll(() => {
  realWrite = fs.writeFileSync;
  fs.writeFileSync = function (file, data, ...rest) {
    const base = path.basename(String(file));
    if (base === "audit-log.json" || base === "security-log.json") return;
    return realWrite.call(fs, file, data, ...rest);
  };
});

afterAll(() => {
  fs.writeFileSync = realWrite;
  for (const row of created) {
    db.prepare("DELETE FROM commerce_checkouts WHERE id = ?").run(row.checkoutId);
    db.prepare("DELETE FROM commerce_cart_items WHERE cart_id = ?").run(row.cartId);
    db.prepare("DELETE FROM commerce_carts WHERE id = ?").run(row.cartId);
  }
  releaseIsolatedDatabase(db, dbPath);
});

describe("M04 known country validation", () => {
  it("accepts DE", () => {
    const { result } = validate("DE");
    expect(result.error).toBeUndefined();
    expect(result.state).toBe("READY");
    expect(result.salesEnabled).toBe(false);
  });

  it("accepts AT", () => {
    const { result } = validate("AT");
    expect(result.error).toBeUndefined();
    expect(result.state).toBe("READY");
  });

  it("accepts GR and keeps the address country as GR", () => {
    const { checkoutId, result } = validate("GR");
    expect(result.error).toBeUndefined();
    expect(result.state).toBe("READY");
    const stored = checkoutService.getCheckout(checkoutId, { customerId: "cust_m04" });
    expect(stored.shipping.address.country).toBe("GR");
  });

  it("rejects AR", () => {
    const { result } = validate("AR");
    expect(result.status).toBe(400);
    expect(result.error).toBe("address_invalid");
    expect(result.code).toBe("address_invalid");
    expect(result.details).toEqual([{ field: "country", code: "address_country_unknown" }]);
  });

  it("rejects an unknown country", () => {
    const { result } = validate("ZZ");
    expect(result.status).toBe(400);
    expect(result.error).toBe("address_invalid");
    expect(result.details).toEqual([{ field: "country", code: "address_country_unknown" }]);
  });

  it("rejects DEU with the existing length rule", () => {
    const { result } = validate("DEU");
    expect(result.status).toBe(400);
    expect(result.error).toBe("address_invalid");
    expect(result.details).toEqual(
      expect.arrayContaining([{ field: "country", code: "address_country_invalid" }])
    );
  });

  it("keeps the existing GR to EL tax conversion", () => {
    const tax = taxProvider.calculateTax({ country: "GR", subtotal: 100 });
    expect(tax.country).toBe("EL");
    expect(tax.requestedCountry).toBe("GR");
    expect(tax.rate).toBe(24);
    const { result } = validate("GR");
    expect(result.tax.country).toBe("EL");
    expect(result.tax.requestedCountry).toBe("GR");
    expect(result.tax.rate).toBe(24);
  });

  it("leaves the empty-country fallback untouched", () => {
    const source = fs.readFileSync(checkoutSourcePath, "utf8");
    expect(source.match(/shippingAddr\.country \|\| "DE"/g)).toHaveLength(3);
    const { result } = validate(undefined);
    expect(result.status).toBe(400);
    expect(result.error).toBe("address_invalid");
    expect(result.state).toBeUndefined();
    expect(result.details).toEqual(
      expect.arrayContaining([{ field: "country", code: "address_field_required" }])
    );
  });

  it("does not change the real audit or security log", () => {
    const render = fs.readFileSync(renderPath, "utf8");
    expect(render).toContain('key: BUZZARD_SALES_ENABLED');
    expect(render).toContain('value: "0"');
    expect(fileSha256(auditLogPath)).toBe(hashesAtStart.audit);
    expect(fileSha256(securityLogPath)).toBe(hashesAtStart.security);
  });
});
