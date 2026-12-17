import { describe, it, expect } from "vitest";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { readMoneyCents, roundMoney } = require("../lib/commerce/commerceValidation.js");

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "..", "..");
const validationPath = path.join(root, "server", "lib", "commerce", "commerceValidation.js");
const auditLogPath = path.join(root, "server", "data", "audit-log.json");
const securityLogPath = path.join(root, "server", "data", "security-log.json");

function fileSha256(filePath) {
  if (!fs.existsSync(filePath)) return "absent";
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex");
}

const hashesAtStart = {
  audit: fileSha256(auditLogPath),
  security: fileSha256(securityLogPath),
};

describe("M08 read-only money cents", () => {
  it("converts 1 euro to 100 cents", () => {
    expect(readMoneyCents(1)).toBe(100);
  });

  it("converts 1.25 euro to 125 cents", () => {
    expect(readMoneyCents(1.25)).toBe(125);
  });

  it("converts 12.34 euro to 1234 cents", () => {
    expect(readMoneyCents(12.34)).toBe(1234);
  });

  it("converts 0 euro to 0 cents", () => {
    expect(readMoneyCents(0)).toBe(0);
  });

  it("converts a negative finite amount", () => {
    expect(readMoneyCents(-1.25)).toBe(-125);
  });

  it("keeps 1.005 on the current roundMoney result of 100 cents", () => {
    expect(roundMoney(1.005)).toBe(1);
    expect(readMoneyCents(1.005)).toBe(100);
  });

  it("returns null for null", () => {
    expect(readMoneyCents(null)).toBeNull();
  });

  it("returns null for undefined", () => {
    expect(readMoneyCents(undefined)).toBeNull();
  });

  it("returns null for an empty string", () => {
    expect(readMoneyCents("")).toBeNull();
  });

  it("returns null for a numeric string", () => {
    expect(readMoneyCents("1.25")).toBeNull();
  });

  it("returns null for NaN", () => {
    expect(readMoneyCents(Number.NaN)).toBeNull();
  });

  it("returns null for Infinity", () => {
    expect(readMoneyCents(Number.POSITIVE_INFINITY)).toBeNull();
  });

  it("returns null for negative Infinity", () => {
    expect(readMoneyCents(Number.NEGATIVE_INFINITY)).toBeNull();
  });

  it("returns null for an object", () => {
    expect(readMoneyCents({ amount: 1.25 })).toBeNull();
  });

  it("returns null for an array", () => {
    expect(readMoneyCents([1.25])).toBeNull();
  });

  it("returns integers for valid amounts", () => {
    for (const amount of [1, 1.25, 12.34, 0, -1.25, 1.005, 19.99]) {
      const cents = readMoneyCents(amount);
      expect(Number.isInteger(cents)).toBe(true);
    }
    expect(readMoneyCents(19.99)).toBe(1999);
  });

  it("does not change roundMoney and does not write logs", () => {
    const source = fs.readFileSync(validationPath, "utf8");
    expect(source).toMatch(/function roundMoney\(n\) \{\n  return Math\.round\(Number\(n\) \* 100\) \/ 100;\n\}/);
    expect(roundMoney(1.25)).toBe(1.25);
    expect(roundMoney(12.34)).toBe(12.34);
    expect(roundMoney(1.005)).toBe(1);
    expect(fileSha256(auditLogPath)).toBe(hashesAtStart.audit);
    expect(fileSha256(securityLogPath)).toBe(hashesAtStart.security);
  });
});
