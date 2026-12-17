import { describe, it, expect } from "vitest";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { readCountryCodeStatus } = require("../lib/commerce/commerceValidation.js");

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "..", "..");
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

describe("M09 read-only country code status", () => {
  it("treats undefined, null, and blank strings as missing", () => {
    expect(readCountryCodeStatus(undefined)).toEqual({ status: "MISSING", country: null });
    expect(readCountryCodeStatus(null)).toEqual({ status: "MISSING", country: null });
    expect(readCountryCodeStatus("")).toEqual({ status: "MISSING", country: null });
    expect(readCountryCodeStatus(" ")).toEqual({ status: "MISSING", country: null });
    expect(readCountryCodeStatus("   ")).toEqual({ status: "MISSING", country: null });
  });

  it("returns the normalized code when a string is provided", () => {
    expect(readCountryCodeStatus("DE")).toEqual({ status: "PROVIDED", country: "DE" });
    expect(readCountryCodeStatus("de")).toEqual({ status: "PROVIDED", country: "DE" });
    expect(readCountryCodeStatus(" GR ")).toEqual({ status: "PROVIDED", country: "GR" });
  });

  it("rejects unsupported types", () => {
    expect(readCountryCodeStatus(49)).toEqual({ status: "INVALID_TYPE", country: null });
    expect(readCountryCodeStatus({ code: "DE" })).toEqual({ status: "INVALID_TYPE", country: null });
    expect(readCountryCodeStatus(["DE"])).toEqual({ status: "INVALID_TYPE", country: null });
    expect(readCountryCodeStatus(true)).toEqual({ status: "INVALID_TYPE", country: null });
  });

  it("does not turn a missing value into DE", () => {
    for (const value of [undefined, null, "", " ", "   "]) {
      const result = readCountryCodeStatus(value);
      expect(result.status).toBe("MISSING");
      expect(result.country).toBeNull();
      expect(result.country).not.toBe("DE");
    }
  });

  it("does not mutate the supplied value or write logs", () => {
    const code = " gr ";
    const boxed = { code: "DE" };
    const beforeBox = { ...boxed };
    expect(readCountryCodeStatus(code).country).toBe("GR");
    expect(code).toBe(" gr ");
    expect(readCountryCodeStatus(boxed).status).toBe("INVALID_TYPE");
    expect(boxed).toEqual(beforeBox);
    expect(fileSha256(auditLogPath)).toBe(hashesAtStart.audit);
    expect(fileSha256(securityLogPath)).toBe(hashesAtStart.security);
  });
});
