import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const require = createRequire(import.meta.url);
const { calculateTaxSync } = require("../lib/commercialIntegrations.js");

describe("phase 4 commercial safety", () => {
  it("does not apply the German VAT rate to an unknown country", () => {
    const quote = calculateTaxSync("XX", 100, 0);
    expect(quote.blocked).toBe(true);
    expect(quote.tax).toBeNull();
    expect(quote.status).toBe("tax_rate_unknown");
    expect(quote.legalStatus).toBe("NEEDS_LEGAL_REVIEW");
  });

  it("keeps payment sessions behind the sales lock and hides reset tokens in production", () => {
    const payments = fs.readFileSync(path.join(root, "plugins/commercialIntegrationsPlugin.js"), "utf8");
    const account = fs.readFileSync(path.join(root, "plugins/customerAccountPlugin.js"), "utf8");
    expect(payments).toContain("if (!requireSalesEnabled(req, res)) return;");
    expect(payments).toContain('console.error("Payment session error")');
    expect(account).toContain('process.env.NODE_ENV !== "production"');
    expect(account).not.toContain("resetToken: reset.token");
  });

  it("keeps the existing German placeholder rate explicit", () => {
    const quote = calculateTaxSync("de", 100, 0);
    expect(quote.countryCode).toBe("DE");
    expect(quote.rate).toBe(0.19);
    expect(quote.tax).toBe(19);
    expect(quote.legalStatus).toBe("NEEDS_LEGAL_REVIEW");
  });
});
