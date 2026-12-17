import { describe, it, expect } from "vitest";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readMarketRouteClass, getDeliverableMarketCountries } from "../../lib/market/countries.ts";
import marketCountries from "../../data/buzzard_europe_countries.json";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "..", "..");
const auditLogPath = path.join(root, "server", "data", "audit-log.json");
const securityLogPath = path.join(root, "server", "data", "security-log.json");
const countriesSourcePath = path.join(root, "lib", "market", "countries.ts");
const indexSourcePath = path.join(root, "lib", "market", "index.ts");

function fileSha256(filePath) {
  if (!fs.existsSync(filePath)) return "absent";
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex");
}

const hashesAtStart = {
  audit: fileSha256(auditLogPath),
  security: fileSha256(securityLogPath),
};

const catalogAtStart = JSON.stringify(marketCountries);

describe("M06 read-only market route class", () => {
  it("classifies DE / DE as DOMESTIC", () => {
    expect(readMarketRouteClass("DE", "DE")).toEqual({
      routeClass: "DOMESTIC",
      originCountry: "DE",
      destinationCountry: "DE",
    });
  });

  it("classifies DE / AT and AT / DE as CROSS_BORDER", () => {
    expect(readMarketRouteClass("DE", "AT")).toEqual({
      routeClass: "CROSS_BORDER",
      originCountry: "DE",
      destinationCountry: "AT",
    });
    expect(readMarketRouteClass("AT", "DE")).toEqual({
      routeClass: "CROSS_BORDER",
      originCountry: "AT",
      destinationCountry: "DE",
    });
  });

  it("classifies GR / GR as DOMESTIC and keeps GR", () => {
    expect(readMarketRouteClass("GR", "GR")).toEqual({
      routeClass: "DOMESTIC",
      originCountry: "GR",
      destinationCountry: "GR",
    });
  });

  it("treats de / DE as the same deliverable country", () => {
    expect(readMarketRouteClass("de", "DE")).toEqual({
      routeClass: "DOMESTIC",
      originCountry: "DE",
      destinationCountry: "DE",
    });
  });

  it("classifies GR / EL and EL / GR as UNKNOWN without rewriting GR", () => {
    expect(readMarketRouteClass("GR", "EL")).toEqual({
      routeClass: "UNKNOWN",
      originCountry: "GR",
      destinationCountry: null,
    });
    expect(readMarketRouteClass("EL", "GR")).toEqual({
      routeClass: "UNKNOWN",
      originCountry: null,
      destinationCountry: "GR",
    });
  });

  it("classifies AR, ZZ, empty, null, undefined, and non-strings as UNKNOWN", () => {
    expect(readMarketRouteClass("AR", "DE")).toEqual({
      routeClass: "UNKNOWN",
      originCountry: null,
      destinationCountry: "DE",
    });
    expect(readMarketRouteClass("DE", "AR")).toEqual({
      routeClass: "UNKNOWN",
      originCountry: "DE",
      destinationCountry: null,
    });
    expect(readMarketRouteClass("ZZ", "DE")).toEqual({
      routeClass: "UNKNOWN",
      originCountry: null,
      destinationCountry: "DE",
    });
    expect(readMarketRouteClass("DE", "ZZ")).toEqual({
      routeClass: "UNKNOWN",
      originCountry: "DE",
      destinationCountry: null,
    });
    expect(readMarketRouteClass("", "DE")).toEqual({
      routeClass: "UNKNOWN",
      originCountry: null,
      destinationCountry: "DE",
    });
    expect(readMarketRouteClass("   ", "AT")).toEqual({
      routeClass: "UNKNOWN",
      originCountry: null,
      destinationCountry: "AT",
    });
    expect(readMarketRouteClass("DE", "")).toEqual({
      routeClass: "UNKNOWN",
      originCountry: "DE",
      destinationCountry: null,
    });
    expect(readMarketRouteClass("DE", "   ")).toEqual({
      routeClass: "UNKNOWN",
      originCountry: "DE",
      destinationCountry: null,
    });
    expect(readMarketRouteClass(null, null)).toEqual({
      routeClass: "UNKNOWN",
      originCountry: null,
      destinationCountry: null,
    });
    expect(readMarketRouteClass(undefined, undefined)).toEqual({
      routeClass: "UNKNOWN",
      originCountry: null,
      destinationCountry: null,
    });
    expect(readMarketRouteClass(49, { code: "DE" })).toEqual({
      routeClass: "UNKNOWN",
      originCountry: null,
      destinationCountry: null,
    });
  });

  it("does not mutate the supplied values", () => {
    const origin = " de ";
    const destination = " at ";
    const boxed = { code: "DE" };
    const beforeBox = { ...boxed };

    const result = readMarketRouteClass(origin, destination);
    expect(result).toEqual({
      routeClass: "CROSS_BORDER",
      originCountry: "DE",
      destinationCountry: "AT",
    });
    expect(origin).toBe(" de ");
    expect(destination).toBe(" at ");

    expect(readMarketRouteClass(boxed, 12).routeClass).toBe("UNKNOWN");
    expect(boxed).toEqual(beforeBox);

    result.routeClass = "UNKNOWN";
    result.originCountry = "EL";
    expect(readMarketRouteClass("DE", "DE")).toEqual({
      routeClass: "DOMESTIC",
      originCountry: "DE",
      destinationCountry: "DE",
    });
  });

  it("does not change the market country catalog", () => {
    readMarketRouteClass("DE", "GR");
    readMarketRouteClass("EL", "AR");
    readMarketRouteClass("ZZ", null);

    expect(JSON.stringify(marketCountries)).toBe(catalogAtStart);
    const deliverable = getDeliverableMarketCountries().map((country) => country.code);
    expect(deliverable).toContain("GR");
    expect(deliverable).not.toContain("AR");
    expect(deliverable).not.toContain("EL");
    expect(marketCountries.some((country) => country.code === "GR")).toBe(true);
    expect(marketCountries.some((country) => country.code === "EL")).toBe(false);
  });

  it("does not call tax, shipping, checkout, customs, or logs", () => {
    const added = fs.readFileSync(countriesSourcePath, "utf8").split("function normalizeDeliverableCountryCode")[1];
    const indexSource = fs.readFileSync(indexSourcePath, "utf8");
    expect(indexSource).toContain("readMarketRouteClass");
    for (const token of [
      "taxProvider",
      "shippingProvider",
      "checkoutService",
      "customsAi",
      "localStorage",
      "MarketProvider",
      "defaultMarketCountryCode",
      "logAudit",
      "logSecurityEvent",
      "calculateTax",
      "calculateShipping",
    ]) {
      expect(added).not.toContain(token);
    }

    readMarketRouteClass("DE", "AT");
    expect(fileSha256(auditLogPath)).toBe(hashesAtStart.audit);
    expect(fileSha256(securityLogPath)).toBe(hashesAtStart.security);
  });
});
