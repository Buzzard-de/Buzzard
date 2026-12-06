import { afterEach, describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { quoteLocalTax, taxQuoteReport, clearTaxQuotes, SNAPSHOT } = require("../lib/commerce/ab27Tax.js");
const { split } = require("../lib/finance/taxReserves.js");

afterEach(() => clearTaxQuotes());

describe("local tax quote", () => {
  it("estimates German and French standard VAT from the dated snapshot", () => {
    const germany = quoteLocalTax({ country: "DE", deliveryCountry: "DE", postalCode: "10115", netAmount: 100, taxClass: "standard", customerType: "B2C" });
    expect(germany).toMatchObject({
      ok: true,
      country: "DE",
      germanySeparate: true,
      rate: 19,
      rateStatus: "UNVERIFIED_SNAPSHOT",
      retrievedAt: SNAPSHOT.retrievedAt,
      net: 100,
      vat: 19,
      gross: 119,
      verifiedLive: false,
      filed: false,
      elsterLive: false,
    });
    const france = quoteLocalTax({ country: "FR", deliveryCountry: "FR", postalCode: "75001", netAmount: 50, taxClass: "standard", customerType: "B2C" });
    expect(france.rate).toBe(20);
    expect(france.germanySeparate).toBe(false);
    expect(france.vat).toBe(10);
    const reserve = split({ netProfit: france.net, taxEstimate: france.vat, country: "FR" });
    expect(reserve.germanySeparate).toBe(false);
    expect(reserve.paymentAuthority).toBe(false);
    const report = taxQuoteReport();
    expect(report.germanyCount).toBe(1);
    expect(report.otherCount).toBe(1);
    expect(report.mixed).toBe(false);
  });

  it("does not invent a reduced rate, a B2B zero rate, or a missing net", () => {
    expect(quoteLocalTax({ country: "DE", deliveryCountry: "FR", postalCode: "10115", netAmount: 10, taxClass: "standard" }).code).toBe("ADDRESS_MISMATCH");
    expect(quoteLocalTax({ country: "DE", deliveryCountry: "DE", postalCode: "10115", taxClass: "standard" })).toMatchObject({ code: "MISSING_NET", treatedMissingAsZero: false });
    expect(quoteLocalTax({ country: "FR", deliveryCountry: "FR", postalCode: "75001", netAmount: 10, taxClass: "reduced" })).toMatchObject({
      code: "REDUCED_RATE_UNVERIFIED",
      rate: null,
      verifiedLive: false,
    });
    expect(quoteLocalTax({ country: "DE", deliveryCountry: "DE", postalCode: "10115", netAmount: 10, taxClass: "standard", customerType: "B2B" })).toMatchObject({
      code: "VIES_UNVERIFIED",
      vat: null,
      filed: false,
    });
    expect(taxQuoteReport().rows).toHaveLength(0);
  });
});
