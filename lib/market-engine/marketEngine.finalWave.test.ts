import { createRequire } from "module";
import fs from "fs";
import os from "os";
import path from "path";
import { describe, expect, it } from "vitest";
import {
  bridgeCustomsAndCompliance,
  convertLocalCurrency,
  EU27_COUNTRY_CODES,
  GCC_COUNTRY_CODES,
  getCountryConfiguration,
  getCountryTradeRules,
  getCurrencyProfile,
  getEgyptMarketSnapshot,
  getMarketplaceEligibility,
  getMarketEngineCoverage,
  getShippingRule,
  getVatSource,
  getVatSourceSystemStatus,
  listEu27MarketSnapshots,
  listGccMarketSnapshots,
  listVatSources,
  persistMarketCoverageSnapshot,
  refuseProtectedMarketDb,
  screenMarketSanctions,
} from "./index";

type FinalWaveRouteHandler = (req: unknown, res: unknown) => unknown;

const require = createRequire(import.meta.url);

function assertDryRun(result: { live: false; dryRun: true }) {
  expect(result.live).toBe(false);
  expect(result.dryRun).toBe(true);
}

describe("Market Engine final wave — remaining local integration", () => {
  it("keeps EU-27, GCC-6, and Egypt configuration local and unverified", () => {
    expect(listEu27MarketSnapshots().data).toHaveLength(27);
    expect(listGccMarketSnapshots().data).toHaveLength(6);
    expect(getEgyptMarketSnapshot().data?.countryCode).toBe("EG");
    for (const code of [...EU27_COUNTRY_CODES, ...GCC_COUNTRY_CODES, "EG"]) {
      const config = getCountryConfiguration(code);
      assertDryRun(config);
      expect(config.ok).toBe(true);
      expect(config.data?.vatVerified).toBe(false);
      expect(config.data?.chargeable).toBe(false);
      expect(getCurrencyProfile(code).data?.currency).toBeTruthy();
      expect(getShippingRule(code).data?.labelPurchased).toBe(false);
    }
  });

  it("exposes a VAT source system that never marks rates verified", () => {
    const status = getVatSourceSystemStatus();
    assertDryRun(status);
    expect(status.data?.vatVerifiedCount).toBe(0);
    expect(status.data?.chargeableCount).toBe(0);
    expect(status.data?.officialSource).toBe(false);
    expect(status.data?.productionApproved).toBe(false);
    expect(status.data?.conflictCountries).toEqual(expect.arrayContaining(["EE", "RO", "SK"]));

    const listed = listVatSources();
    expect(listed.data).toHaveLength(35);
    for (const row of listed.data ?? []) {
      expect(row.vatVerified).toBe(false);
      expect(row.chargeable).toBe(false);
      expect(row.officialSource).toBe(false);
    }

    for (const code of ["EE", "RO", "SK"]) {
      const source = getVatSource(code);
      expect(source.data?.sourceConflict).toBe(true);
      expect(source.data?.vatRate).toBeNull();
      expect(source.data?.overlayRate).not.toBe(source.data?.standardVatRate);
      expect(source.code).toBe("LOCAL_SOURCE_CONFLICT");
    }

    const de = getVatSource("DE");
    expect(de.data?.vatRate).toBe(0.19);
    expect(de.data?.vatVerified).toBe(false);
  });

  it("bridges customs without verifying duty, VAT, or a live customs API", () => {
    const intra = bridgeCustomsAndCompliance({ originCountry: "DE", destinationCountry: "FR" });
    assertDryRun(intra);
    expect(intra.ok).toBe(true);
    expect(intra.data?.customs.decision).toBe("CUSTOMS_NOT_REQUIRED");
    expect(intra.data?.customsVerified).toBe(false);
    expect(intra.data?.vatVerified).toBe(false);
    expect(intra.data?.liveCustomsApi).toBe(false);
    expect(intra.data?.sanctions.clear).toBe(false);

    const gcc = bridgeCustomsAndCompliance({ originCountry: "DE", destinationCountry: "SA" });
    expect(gcc.data?.customs.decision).toBe("CUSTOMS_REVIEW_REQUIRED");
    expect(gcc.data?.customs.dutyEstimate).toBeNull();
    expect(gcc.data?.productionApproved).toBe(false);

    const unknown = bridgeCustomsAndCompliance({ originCountry: "DE", destinationCountry: "US" });
    expect(unknown.ok).toBe(false);
    expect(unknown.data?.customs.decision).toBe("CUSTOMS_BLOCKED");
    expect(unknown.data?.customsVerified).toBe(false);
  });

  it("never returns CLEAR from the sanctions hook", () => {
    const screened = screenMarketSanctions({ countryCode: "DE", party: "Example GmbH", decision: "CLEAR", clear: true });
    assertDryRun(screened);
    expect(screened.data?.clear).toBe(false);
    expect(screened.data?.decision).not.toBe("CLEAR");
    expect(screened.data?.hold).toBe(true);
    expect(screened.data?.sanctionsVerified).toBe(false);
    expect(screened.data?.officialListLoaded).toBe(false);

    const listed = screenMarketSanctions({ party: "LISTED-PARTY-FIXTURE" });
    expect(listed.data?.clear).toBe(false);
    expect(listed.data?.decision).not.toBe("CLEAR");
  });

  it("keeps country trade rules and marketplace eligibility fail-closed", () => {
    const deFr = getCountryTradeRules({ originCountry: "DE", destinationCountry: "FR" });
    assertDryRun(deFr);
    expect(deFr.data?.intraEu).toBe(true);
    expect(deFr.data?.commercialTradeAllowed).toBe(false);
    expect(deFr.data?.productionApproval).toBe("WITHHELD");
    expect(deFr.data?.sanctionsClear).toBe(false);
    expect(deFr.data?.vatVerified).toBe(false);

    const ee = getCountryTradeRules({ destinationCountry: "EE" });
    expect(ee.data?.vatSourceConflict).toBe(true);
    expect(ee.data?.vatRate).toBeNull();
    expect(ee.data?.decision).toBe("TRADE_BLOCKED");

    const deMarket = getMarketplaceEligibility("DE");
    expect(deMarket.data?.eligibleForPublish).toBe(false);
    expect(deMarket.data?.published).toBe(false);
    expect(deMarket.data?.channels.find((row) => row.channel === "amazon")?.marketSupported).toBe(true);
    expect(deMarket.data?.channels.every((row) => row.eligibleForPublish === false)).toBe(true);

    const egMarket = getMarketplaceEligibility("EG");
    expect(egMarket.data?.channels.find((row) => row.channel === "amazon")?.marketSupported).toBe(true);
    expect(egMarket.data?.live).toBe(false);
  });

  it("does not invent FX rates and keeps coverage unverified", () => {
    const fx = convertLocalCurrency(10, "EUR", "EGP");
    expect(fx.ok).toBe(false);
    expect(fx.code).toBe("EXTERNAL ACCESS REQUIRED");

    const coverage = getMarketEngineCoverage();
    expect(coverage.data?.eu27).toBe(27);
    expect(coverage.data?.gcc).toBe(6);
    expect(coverage.data?.egypt).toBe(1);
    expect(coverage.data?.vatVerifiedCount).toBe(0);
    expect(coverage.data?.customsVerified).toBe(false);
    expect(coverage.data?.sanctionsVerified).toBe(false);
    expect(coverage.data?.productionApproved).toBe(false);
  });

  it("persists coverage only in an isolated sqlite file", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "g07-market-"));
    const file = path.join(dir, "market-final.sqlite");
    const stored = persistMarketCoverageSnapshot(file);
    assertDryRun(stored);
    expect(stored.ok).toBe(true);
    expect(stored.data?.vatVerifiedCount).toBe(0);

    const refused = persistMarketCoverageSnapshot("/workspace/server/data/buzzard.db");
    expect(refused.ok).toBe(false);
    expect(refuseProtectedMarketDb("/workspace/server/data/buzzard.db").data?.opened).toBe(false);
  });
});

describe("Market Engine final wave — HTTP plugin", () => {
  it("registers /api/final-wave/markets and keeps public results dry-run", async () => {
    const plugin = require("../../server/plugins/finalWaveG07MarketsPlugin.js");
    const routes = new Map<string, FinalWaveRouteHandler>();
    const app = {
      get(routePath: string, handler: FinalWaveRouteHandler) {
        routes.set(`GET ${routePath}`, handler);
      },
      post(routePath: string, handler: FinalWaveRouteHandler) {
        routes.set(`POST ${routePath}`, handler);
      },
    };
    plugin.register(app);

    expect(routes.has("GET /api/final-wave/markets")).toBe(true);
    expect(routes.has("GET /api/final-wave/markets/:code")).toBe(true);

    const invoke = async (key: string, req: Record<string, unknown>) => {
      const handler = routes.get(key);
      expect(handler).toBeTypeOf("function");
      let status = 200;
      let body: Record<string, unknown> | undefined;
      const res = {
        status(code: number) {
          status = code;
          return this;
        },
        json(payload: Record<string, unknown>) {
          body = payload;
          return this;
        },
      };
      await handler!(req, res);
      return { status, body: body! };
    };

    const list = await invoke("GET /api/final-wave/markets", { query: {}, params: {} });
    expect(list.body.live).toBe(false);
    expect(list.body.dryRun).toBe(true);
    expect(list.body.vatVerified).toBe(false);
    expect((list.body.data as { eu27: number }).eu27).toBe(27);

    const de = await invoke("GET /api/final-wave/markets/:code", { query: {}, params: { code: "DE" } });
    expect(de.body.live).toBe(false);
    expect((de.body.data as { vatVerified: boolean }).vatVerified).toBe(false);
    expect((de.body.data as { sanctions: { clear: boolean } }).sanctions.clear).toBe(false);

    const sanctions = await invoke("POST /api/final-wave/markets/sanctions", {
      query: {},
      params: {},
      body: { countryCode: "SA", party: "Example", decision: "CLEAR", clear: true },
    });
    expect((sanctions.body.data as { clear: boolean }).clear).toBe(false);
    expect((sanctions.body.data as { decision: string }).decision).not.toBe("CLEAR");
  });
});
