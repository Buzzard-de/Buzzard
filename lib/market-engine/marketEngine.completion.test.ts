import { describe, expect, it } from "vitest";
import {
  assessCustomsAndCompliance,
  calculateDisplayPrice,
  convertLocalCurrency,
  EU27_COUNTRY_CODES,
  GCC_COUNTRY_CODES,
  getCountryConfiguration,
  getCurrencyProfile,
  getEgyptMarket,
  getEgyptMarketSnapshot,
  getMarket,
  getMarketEngineCoverage,
  getMarketSnapshot,
  getShippingRule,
  getVatContext,
  listCountryConfigurations,
  listEu27MarketSnapshots,
  listEuMarkets,
  listGccMarketSnapshots,
  listGccMarkets,
  openMarketIsolatedStore,
  refuseProtectedMarketDb,
  resolveLocalVat,
  validateMarketRegistry,
} from "./index";

function assertDryRunEnvelope(result: { live: false; dryRun: true; ok: boolean }) {
  expect(result.live).toBe(false);
  expect(result.dryRun).toBe(true);
}

describe("Market Engine completion — local EU-27, GCC, Egypt", () => {
  it("refuses protected database paths even when BUZZARD_DB_PATH ends with buzzard.db", () => {
    const configured = process.env.BUZZARD_DB_PATH ?? "";
    const protectedCandidates = [
      "/workspace/server/data/buzzard.db",
      "/tmp/buzzard-safe-forward-c293/server/data/buzzard.db",
      "/tmp/isolated-market-test/buzzard.db",
    ];
    if (configured) protectedCandidates.push(configured);

    for (const candidate of protectedCandidates) {
      if (!String(candidate).endsWith("buzzard.db") && candidate !== configured) continue;
      if (String(candidate).endsWith("buzzard.db") || String(candidate).includes("/buzzard.db")) {
        const refusal = refuseProtectedMarketDb(candidate);
        expect(refusal.ok).toBe(false);
        expect(refusal.live).toBe(false);
        expect(refusal.dryRun).toBe(true);
        expect(refusal.data?.refused).toBe(true);
        expect(refusal.data?.opened).toBe(false);
        expect(() => openMarketIsolatedStore(candidate)).toThrow(/PROTECTED_PATH_REFUSED|ISOLATED_PATH_REQUIRED/);
      }
    }

    const canonical = refuseProtectedMarketDb("/workspace/server/data/buzzard.db");
    expect(canonical.ok).toBe(false);
    expect(canonical.code).toBe("PROTECTED_PATH_REFUSED");
    expect(() => openMarketIsolatedStore("/workspace/server/data/buzzard.db")).toThrow(/PROTECTED_PATH_REFUSED/);
  });

  it("keeps the 35-market registry valid", () => {
    const registry = validateMarketRegistry();
    expect(registry.valid).toBe(true);
    expect(registry.count).toBe(35);
  });

  it("covers all EU-27 markets from local country data", () => {
    expect(EU27_COUNTRY_CODES).toHaveLength(27);
    const markets = listEuMarkets();
    expect(markets).toHaveLength(27);
    expect(new Set(markets.map((m) => m.countryCode)).size).toBe(27);
    for (const code of EU27_COUNTRY_CODES) {
      const market = getMarket(code);
      expect(market?.countryCode).toBe(code);
      expect(market?.currency).toBeTruthy();
      expect(market?.shippingRegion.startsWith("EU_")).toBe(true);
    }
    const snapshots = listEu27MarketSnapshots();
    assertDryRunEnvelope(snapshots);
    expect(snapshots.ok).toBe(true);
    expect(snapshots.data).toHaveLength(27);
    expect(snapshots.code).toBe("EU27_COMPLETE");
  });

  it("covers all GCC markets from local country data", () => {
    expect(GCC_COUNTRY_CODES).toEqual(["SA", "AE", "QA", "KW", "BH", "OM"]);
    const markets = listGccMarkets();
    expect(markets).toHaveLength(6);
    for (const market of markets) {
      expect(market.shippingRegion).toBe("GCC");
      expect(market.paymentRegion).toBe("GCC");
      expect(market.textDirection).toBe("rtl");
      expect(["SAR", "AED", "QAR", "KWD", "BHD", "OMR"]).toContain(market.currency);
    }
    const snapshots = listGccMarketSnapshots();
    assertDryRunEnvelope(snapshots);
    expect(snapshots.ok).toBe(true);
    expect(snapshots.data).toHaveLength(6);
    expect(snapshots.code).toBe("GCC_COMPLETE");
  });

  it("covers Egypt as a local MENA market", () => {
    const egypt = getEgyptMarket();
    expect(egypt?.countryCode).toBe("EG");
    expect(egypt?.currency).toBe("EGP");
    expect(egypt?.shippingRegion).toBe("MENA");
    expect(egypt?.textDirection).toBe("rtl");
    const snapshot = getEgyptMarketSnapshot();
    assertDryRunEnvelope(snapshot);
    expect(snapshot.ok).toBe(true);
    expect(snapshot.data?.countryCode).toBe("EG");
    expect(snapshot.data?.bloc).toBe("EGYPT");
    expect(snapshot.data?.vatVerified).toBe(false);
    expect(snapshot.data?.chargeable).toBe(false);
  });
});

describe("Market Engine completion — country, VAT, currency", () => {
  it("returns complete local country configuration for DE, SA, and EG", () => {
    for (const code of ["DE", "SA", "EG"]) {
      const result = getCountryConfiguration(code);
      assertDryRunEnvelope(result);
      expect(result.ok).toBe(true);
      expect(result.data?.complete).toBe(true);
      expect(result.data?.vatVerified).toBe(false);
      expect(result.data?.chargeable).toBe(false);
      expect(result.data?.currency).toBeTruthy();
    }
    const all = listCountryConfigurations();
    expect(all.ok).toBe(true);
    expect(all.data).toHaveLength(35);
  });

  it("uses local VAT snapshots and never marks them verified or chargeable", () => {
    const de = resolveLocalVat("DE");
    expect(de.vatRate).toBe(0.19);
    expect(de.vatVerified).toBe(false);
    expect(de.chargeable).toBe(false);
    expect(de.rateKnown).toBe(true);

    const gr = resolveLocalVat("GR");
    expect(gr.vatRate).toBe(0.24);
    expect(gr.standardVatRate).toBe(0.24);
    expect(gr.sourceConflict).toBe(false);

    const sa = resolveLocalVat("SA");
    expect(sa.vatRate).toBe(0.15);
    expect(sa.source).toBe("LOCAL_MARKET_OVERLAY");
    expect(sa.vatVerified).toBe(false);
    expect(sa.chargeable).toBe(false);

    const eg = resolveLocalVat("EG");
    expect(eg.vatRate).toBe(0.14);
    expect(eg.chargeable).toBe(false);

    const qa = resolveLocalVat("QA");
    expect(qa.vatRate).toBe(0);
    expect(qa.rateKnown).toBe(true);
    expect(qa.chargeable).toBe(false);
  });

  it("does not invent a VAT rate for unknown countries or conflicting local sources", () => {
    const unknown = resolveLocalVat("US");
    expect(unknown.vatRate).toBeNull();
    expect(unknown.rateKnown).toBe(false);
    expect(unknown.vatVerified).toBe(false);
    expect(unknown.chargeable).toBe(false);
    expect(unknown.source).toBe("NONE");

    for (const code of ["EE", "RO", "SK"]) {
      const conflict = resolveLocalVat(code);
      expect(conflict.sourceConflict).toBe(true);
      expect(conflict.vatRate).toBeNull();
      expect(conflict.vatVerified).toBe(false);
      expect(conflict.chargeable).toBe(false);
      const config = getCountryConfiguration(code);
      expect(config.data?.complete).toBe(false);
      expect(config.data?.missingFields).toContain("vatRateConflict");
    }

    const snapshot = getMarketSnapshot("US");
    expect(snapshot.ok).toBe(false);
    expect(snapshot.live).toBe(false);
    expect(snapshot.dryRun).toBe(true);
  });

  it("keeps VAT context unverified and non-chargeable for EU, GCC, and Egypt", () => {
    const de = getVatContext({ sellerCountry: "DE", buyerCountry: "DE", customerType: "B2C" });
    expect(de.rate).toBe(0.19);
    expect(de.vatVerified).toBe(false);
    expect(de.chargeable).toBe(false);

    const sa = getVatContext({ sellerCountry: "DE", buyerCountry: "SA", customerType: "B2C" });
    expect(sa.rate).toBe(0.15);
    expect(sa.reason).toBe("B2C_EXPORT");
    expect(sa.chargeable).toBe(false);

    const eg = getVatContext({ sellerCountry: "DE", buyerCountry: "EG", customerType: "B2C" });
    expect(eg.rate).toBe(0.14);
    expect(eg.vatVerified).toBe(false);

    const unknown = getVatContext({ sellerCountry: "DE", buyerCountry: "US", customerType: "B2C" });
    expect(unknown.reason).toBe("UNKNOWN_MARKET");
    expect(unknown.rateKnown).toBe(false);
    expect(unknown.chargeable).toBe(false);
  });

  it("exposes local currency profiles including GCC 3-decimal currencies", () => {
    const de = getCurrencyProfile("DE");
    expect(de.data?.currency).toBe("EUR");
    expect(de.data?.decimalDigits).toBe(2);

    const hu = getCurrencyProfile("HU");
    expect(hu.data?.currency).toBe("HUF");
    expect(hu.data?.decimalDigits).toBe(0);

    const kw = getCurrencyProfile("KW");
    expect(kw.data?.currency).toBe("KWD");
    expect(kw.data?.decimalDigits).toBe(3);

    const bh = getCurrencyProfile("BH");
    expect(bh.data?.decimalDigits).toBe(3);

    const om = getCurrencyProfile("OM");
    expect(om.data?.decimalDigits).toBe(3);

    const eg = getCurrencyProfile("EG");
    expect(eg.data?.currency).toBe("EGP");

    const same = convertLocalCurrency(10, "EUR", "EUR");
    expect(same.ok).toBe(true);
    expect(same.data?.converted).toBe(false);

    const fx = convertLocalCurrency(10, "EUR", "SAR");
    expect(fx.ok).toBe(false);
    expect(fx.code).toBe("EXTERNAL ACCESS REQUIRED");
    expect(fx.live).toBe(false);
  });

  it("never marks display prices chargeable", () => {
    const price = calculateDisplayPrice(
      { amount: 119, currency: "EUR", priceIncludesVat: true },
      { countryCode: "DE", sellerCountry: "DE", customerType: "B2C" }
    );
    expect(price.chargeable).toBe(false);
    expect(price.vatVerified).toBe(false);
    expect(price.live).toBe(false);
    expect(price.dryRun).toBe(true);
    expect(price.grossPrice).toBe(119);
  });
});

describe("Market Engine completion — shipping, customs, compliance", () => {
  it("returns local shipping rules without purchasing labels", () => {
    const de = getShippingRule("DE");
    assertDryRunEnvelope(de);
    expect(de.ok).toBe(true);
    expect(de.data?.region).toBe("EU_CENTRAL");
    expect(de.data?.deliveryWindow).toBeTruthy();
    expect(de.data?.customsRequiredFromDefaultSeller).toBe(false);
    expect(de.data?.labelPurchased).toBe(false);
    expect(de.data?.live).toBe(false);

    const ae = getShippingRule("AE");
    expect(ae.data?.region).toBe("GCC");
    expect(ae.data?.customsRequiredFromDefaultSeller).toBe(true);

    const eg = getShippingRule("EG");
    expect(eg.data?.region).toBe("MENA");
    expect(eg.data?.customsRequiredFromDefaultSeller).toBe(true);
  });

  it("classifies intra-EU shipments as customs not required", () => {
    const result = assessCustomsAndCompliance({ originCountry: "DE", destinationCountry: "FR" });
    assertDryRunEnvelope(result);
    expect(result.ok).toBe(true);
    expect(result.data?.decision).toBe("CUSTOMS_NOT_REQUIRED");
    expect(result.data?.intraEu).toBe(true);
    expect(result.data?.liveCustomsApi).toBe(false);
    expect(result.data?.dutyEstimate).toBeNull();
    expect(result.data?.chargeable).toBe(false);
  });

  it("requires local customs review for GCC and Egypt without a live customs API", () => {
    for (const destination of ["SA", "AE", "QA", "KW", "BH", "OM", "EG"]) {
      const result = assessCustomsAndCompliance({ originCountry: "DE", destinationCountry: destination });
      expect(result.ok).toBe(true);
      expect(result.data?.decision).toBe("CUSTOMS_REVIEW_REQUIRED");
      expect(result.data?.customsRequired).toBe(true);
      expect(result.data?.documentsRequired).toBe(true);
      expect(result.data?.liveCustomsApi).toBe(false);
      expect(result.data?.dutyEstimate).toBeNull();
      expect(result.data?.vatEstimate).toBeNull();
      expect(result.data?.vatVerified).toBe(false);
      expect(result.data?.chargeable).toBe(false);
    }
  });

  it("blocks customs assessment for unknown markets", () => {
    const result = assessCustomsAndCompliance({ originCountry: "DE", destinationCountry: "US" });
    expect(result.ok).toBe(false);
    expect(result.data?.decision).toBe("CUSTOMS_BLOCKED");
    expect(result.live).toBe(false);
  });

  it("reports coverage with zero verified or chargeable VAT and live false", () => {
    const coverage = getMarketEngineCoverage();
    assertDryRunEnvelope(coverage);
    expect(coverage.ok).toBe(true);
    expect(coverage.data?.registryCount).toBe(35);
    expect(coverage.data?.eu27).toBe(27);
    expect(coverage.data?.gcc).toBe(6);
    expect(coverage.data?.egypt).toBe(1);
    expect(coverage.data?.configured).toBe(35);
    expect(coverage.data?.vatVerifiedCount).toBe(0);
    expect(coverage.data?.chargeableCount).toBe(0);
    expect(coverage.data?.live).toBe(false);
  });
});
