import { afterEach, describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  AB27,
  RATE_STATUS,
  SNAPSHOT,
  assessRateWindow,
  calculateVatAmount,
  quoteLocalTax,
  rateRecord,
  taxQuoteReport,
  clearTaxQuotes,
} = require("../lib/commerce/ab27Tax.js");
const { split } = require("../lib/finance/taxReserves.js");
const { localViesAdapter, viesHistory, clearViesHistory } = require("../lib/commerce/viesAdapter.js");

afterEach(() => {
  clearTaxQuotes();
  clearViesHistory();
});

const address = { deliveryCountry: "DE", postalCode: "10115", netAmount: 100, onDate: "2026-12-06" };

describe("local tax quote", () => {
  it("keeps the AB-27 snapshot unverified and Germany separate", () => {
    expect(AB27).toHaveLength(27);
    expect(RATE_STATUS.standard.verified).toBe(false);
    expect(RATE_STATUS.standard.validFrom).toBeNull();
    expect(RATE_STATUS.reduced.rate).toBeNull();
    expect(RATE_STATUS.reduced.status).toBe("MISSING");
    for (const country of AB27) {
      const standard = rateRecord(country, "standard");
      const reduced = rateRecord(country, "reduced");
      expect(standard.verified).toBe(false);
      expect(standard.chargeable).toBe(false);
      expect(standard.snapshotRate).toEqual(expect.any(Number));
      expect(reduced.rate).toBeNull();
      expect(reduced.status).toBe("MISSING");
    }
    const germany = quoteLocalTax({ ...address, country: "DE", taxClass: "standard", productClass: "standard", customerType: "B2C" });
    expect(germany).toMatchObject({
      ok: false,
      code: "RATE_WAITING",
      country: "DE",
      germanySeparate: true,
      rate: null,
      snapshotRate: 19,
      rateStatus: "UNVERIFIED_SNAPSHOT",
      source: SNAPSHOT.source,
      retrievedAt: SNAPSHOT.retrievedAt,
      windowCode: "RATE_WINDOW_MISSING",
      net: 100,
      vat: null,
      gross: null,
      verified: false,
      chargeable: false,
      filed: false,
      elsterLive: false,
    });
    const france = quoteLocalTax({ country: "FR", deliveryCountry: "FR", postalCode: "75001", netAmount: 50, taxClass: "standard", customerType: "B2C", onDate: "2026-12-06" });
    expect(france.snapshotRate).toBe(20);
    expect(france.rate).toBeNull();
    expect(france.germanySeparate).toBe(false);
    expect(france.vat).toBeNull();
    const reserve = split({ netProfit: france.net, taxEstimate: 0, country: "FR" });
    expect(reserve.germanySeparate).toBe(false);
    expect(reserve.paymentAuthority).toBe(false);
    expect(split({ netProfit: 100, taxEstimate: 19, country: "DE" }).germanySeparate).toBe(true);
    const report = taxQuoteReport();
    expect(report.germanyCount).toBe(1);
    expect(report.otherCount).toBe(1);
    expect(report.mixed).toBe(false);
    expect(report.verifiedLive).toBe(false);
  });

  it("checks windows, classes, rounding, and local VIES states without a tax advantage", () => {
    expect(assessRateWindow({ validFrom: "2020-01-01", validUntil: "2024-12-31", onDate: "2026-12-06" }).code).toBe("RATE_EXPIRED");
    expect(assessRateWindow({ validFrom: "2027-01-01", validUntil: "2027-12-31", onDate: "2026-12-06" }).code).toBe("RATE_NOT_YET_VALID");
    expect(assessRateWindow({ validFrom: null, validUntil: null, onDate: "2026-12-06" }).chargeable).toBe(false);
    expect(quoteLocalTax({ country: "DE", deliveryCountry: "FR", postalCode: "10115", netAmount: 10, taxClass: "standard" }).code).toBe("ADDRESS_MISMATCH");
    expect(quoteLocalTax({ country: "DE", deliveryCountry: "DE", postalCode: "10115", taxClass: "standard" })).toMatchObject({ code: "MISSING_NET", treatedMissingAsZero: false });
    expect(quoteLocalTax({ ...address, country: "DE", taxClass: "standard", productClass: "reduced" }).code).toBe("CLASS_MISMATCH");
    expect(quoteLocalTax({ country: "FR", deliveryCountry: "FR", postalCode: "75001", netAmount: 10, taxClass: "reduced", onDate: "2026-12-06" })).toMatchObject({
      code: "REDUCED_RATE_UNVERIFIED",
      rate: null,
      snapshotRate: null,
      verified: false,
      chargeable: false,
    });
    expect(calculateVatAmount({ net: 10, rate: 19 })).toMatchObject({ vat: 1.9, gross: 11.9, rounding: "HALF_UP_CENT", appliesCountryRate: false });
    expect(calculateVatAmount({ net: 1, rate: 7.5 })).toMatchObject({ vat: 0.08, gross: 1.08, appliesCountryRate: false });
    const modes = ["valid", "invalid", "unreachable", "uncertain"];
    for (const mode of modes) {
      const quote = quoteLocalTax({
        ...address,
        country: "DE",
        taxClass: "standard",
        customerType: "B2B",
        vatId: "DE123456789",
        adapter: localViesAdapter(mode),
      });
      expect(quote.advantageApplied).toBe(false);
      expect(quote.vatIdVerified).toBe(false);
      expect(quote.verifiedLive).toBe(false);
      expect(quote.vat).toBeNull();
      expect(quote.rate).toBeNull();
    }
    expect(viesHistory().map((row) => [row.code, row.reachable, row.certain])).toEqual([
      ["VIES_LOCAL_VALID", true, true],
      ["VIES_LOCAL_INVALID", true, true],
      ["VIES_LOCAL_UNKNOWN", false, false],
      ["VIES_LOCAL_UNKNOWN", true, false],
    ]);
    expect(viesHistory().every((row) => row.networkAttempted === false && row.verifiedLive === false)).toBe(true);
    const uncertain = viesHistory()[3];
    expect(uncertain.certain).toBe(false);
    expect(uncertain.advantageApplied).toBe(false);
  });
});
