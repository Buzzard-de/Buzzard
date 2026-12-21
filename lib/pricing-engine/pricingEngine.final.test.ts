import { createRequire } from "module";
import fs from "fs";
import os from "os";
import path from "path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  buildFixturePricingInput,
  buildMarketplacePricePayload,
  calculatePrice,
  convertCurrencyRefusingLiveFx,
  handleFinalWavePricingQuote,
  quotePrice,
  quotePriceForCountry,
  readQuoteSnapshot,
  refuseLiveFx,
  resolveLocalVatRate,
} from "./index";

type FinalWaveRouteHandler = (req: unknown, res: unknown) => unknown;

const require = createRequire(import.meta.url);

function tempStore(): string {
  return path.join(
    os.tmpdir(),
    `g04-pricing-final-${Date.now()}-${Math.random().toString(16).slice(2)}.sqlite`
  );
}

describe("Pricing Engine final wave", () => {
  let storePath: string;

  beforeEach(() => {
    storePath = tempStore();
    process.env.BUZZARD_FINAL_WAVE_PRICING_STORE = storePath;
  });

  afterEach(() => {
    delete process.env.BUZZARD_FINAL_WAVE_PRICING_STORE;
    for (const suffix of ["", "-wal", "-shm"]) {
      const file = `${storePath}${suffix}`;
      if (fs.existsSync(file)) fs.unlinkSync(file);
    }
  });

  it("quotes a country in local currency using fixture FX only", () => {
    const quoted = quotePriceForCountry({
      ...buildFixturePricingInput("reifen-pilot-sport"),
      countryCode: "PL",
      marketId: "PL",
    });
    expect(quoted.ok).toBe(true);
    expect(quoted.live).toBe(false);
    expect(quoted.dryRun).toBe(true);
    expect(quoted.data?.countryCode).toBe("PL");
    expect(quoted.data?.currency).toBe("PLN");
    expect(quoted.data?.localCurrency).toBe("PLN");
    expect(quoted.data?.liveFx).toBe(false);
    expect(quoted.data?.chargeable).toBe(false);
    expect(quoted.data?.vatVerified).toBe(false);
    expect(quoted.data?.net).toBeGreaterThan(0);
    expect(quoted.data?.marketplacePayload.published).toBe(false);
    expect(quoted.data?.marketplacePayload.currency).toBe("PLN");
  });

  it("refuses live FX and blocks conversion when no local rate exists", () => {
    const refused = refuseLiveFx("EUR", "PLN");
    expect(refused.ok).toBe(false);
    expect(refused.liveFx).toBe(false);
    expect(refused.code).toBe("EXTERNAL ACCESS REQUIRED");

    const liveQuote = quotePriceForCountry({
      ...buildFixturePricingInput("reifen-pilot-sport"),
      countryCode: "PL",
      liveFx: true,
    });
    expect(liveQuote.ok).toBe(false);
    expect(liveQuote.code).toBe("EXTERNAL ACCESS REQUIRED");
    expect(liveQuote.live).toBe(false);

    const missing = convertCurrencyRefusingLiveFx(10, "EUR", "QAR");
    expect(missing.ok).toBe(false);
    expect(missing.code).toBe("MISSING_CURRENCY");

    const qa = quotePriceForCountry({
      ...buildFixturePricingInput("reifen-pilot-sport"),
      countryCode: "QA",
      marketId: "QA",
    });
    expect(qa.ok).toBe(false);
    expect(qa.code).toBe("MISSING_CURRENCY");
  });

  it("leaves EE/RO/SK VAT source conflicts unresolved and non-chargeable", () => {
    for (const code of ["EE", "RO", "SK"]) {
      const local = resolveLocalVatRate(code);
      expect(local.sourceConflict).toBe(true);
      expect(local.vatRate).toBeNull();
      expect(local.vatVerified).toBe(false);
      expect(local.chargeable).toBe(false);
      expect(local.reason).toBe("VAT_SOURCE_CONFLICT_UNRESOLVED");

      const quoted = quotePriceForCountry({
        ...buildFixturePricingInput("motoroel-5w30"),
        countryCode: code,
        marketId: code,
      });
      expect(quoted.data?.vatVerified).toBe(false);
      expect(quoted.data?.chargeable).toBe(false);
      expect(quoted.data?.vatSourceConflict).toBe(true);
      expect(quoted.data?.vat).toBe(0);
      expect(quoted.data?.breakdown.taxContext.reason).toBe("VAT_SOURCE_CONFLICT_UNRESOLVED");
    }
  });

  it("keeps German VAT unverified and emits an unpublished marketplace payload", () => {
    const quoted = quotePrice(buildFixturePricingInput("bremsscheibe-280", { channel: "amazon" }));
    expect(quoted.ok).toBe(true);
    expect(quoted.data?.vatVerified).toBe(false);
    expect(quoted.data?.chargeable).toBe(false);
    const payload = buildMarketplacePricePayload(quoted.data!);
    expect(payload.published).toBe(false);
    expect(payload.live).toBe(false);
    expect(payload.chargeable).toBe(false);
    expect(payload.channel).toBe("amazon");
    expect(payload.gross).toBeGreaterThan(0);
  });

  it("still blocks quotes when supplier cost is unknown and enforces minimum profit", () => {
    const missing = buildFixturePricingInput("reifen-pilot-sport");
    missing.supplierOffer.supplierPrice = 0;
    expect(quotePriceForCountry({ ...missing, countryCode: "DE" }).ok).toBe(false);
    expect(calculatePrice(missing).pricingStatus).toBe("MISSING_COST");

    const belowProfit = calculatePrice(
      buildFixturePricingInput("reifen-pilot-sport", {
        _testOverrides: {
          targetMarginPercent: 0.11,
          minimumMarginPercent: 0,
          minimumProfitAmount: 1000,
        },
      })
    );
    expect(belowProfit.pricingStatus).toBe("BELOW_MINIMUM_PROFIT");
  });

  it("handles the final-wave quote runtime and persists an isolated snapshot", () => {
    const result = handleFinalWavePricingQuote({
      productId: "reifen-pilot-sport",
      supplierId: "TEST_SUPPLIER_A",
      countryCode: "DE",
      channel: "direct",
      supplierPrice: 60,
      supplierCurrency: "EUR",
      stock: 4,
      knownShippingCost: 10,
    });
    expect(result.ok).toBe(true);
    expect(result.live).toBe(false);
    expect(result.dryRun).toBe(true);
    expect(result.published).toBe(false);
    expect(result.chargeable).toBe(false);
    expect(result.data?.currency).toBe("EUR");
    expect(result.data?.marketplacePayload?.published).toBe(false);
    expect(result.data?.snapshotId).toBeTruthy();

    const stored = readQuoteSnapshot(String(result.data?.snapshotId));
    expect(stored.ok).toBe(true);
    expect(stored.snapshot?.chargeable).toBe(false);
    expect(stored.snapshot?.published).toBe(false);
  });

  it("rejects live publication flags and live FX on the quote runtime", () => {
    const published = handleFinalWavePricingQuote({
      productId: "reifen-pilot-sport",
      supplierId: "TEST_SUPPLIER_A",
      countryCode: "DE",
      channel: "amazon",
      supplierPrice: 60,
      published: true,
    });
    expect(published.ok).toBe(false);
    expect(published.code).toBe("PRICING_FIELDS_NOT_CLIENT_WRITABLE");

    const liveFx = handleFinalWavePricingQuote({
      productId: "reifen-pilot-sport",
      supplierId: "TEST_SUPPLIER_A",
      countryCode: "PL",
      channel: "direct",
      supplierPrice: 60,
      liveFx: true,
    });
    expect(liveFx.ok).toBe(false);
    expect(liveFx.code).toBe("EXTERNAL ACCESS REQUIRED");
  });

  it("registers GET and POST /api/final-wave/pricing/quote", async () => {
    const plugin = require("../../server/plugins/finalWaveG04PricingPlugin.js") as {
      register: (app: {
        get: (path: string, handler: FinalWaveRouteHandler) => void;
        post: (path: string, handler: FinalWaveRouteHandler) => void;
      }) => void;
    };
    const routes: Record<string, FinalWaveRouteHandler> = {};
    plugin.register({
      get(route, handler) {
        routes[`GET ${route}`] = handler;
      },
      post(route, handler) {
        routes[`POST ${route}`] = handler;
      },
    });
    expect(typeof routes["POST /api/final-wave/pricing/quote"]).toBe("function");
    expect(typeof routes["GET /api/final-wave/pricing/quote"]).toBe("function");

    const payload = await new Promise<Record<string, unknown>>((resolve) => {
      const res = {
        statusCode: 200,
        status(code: number) {
          this.statusCode = code;
          return this;
        },
        json(body: Record<string, unknown>) {
          resolve({ statusCode: this.statusCode, ...body });
        },
      };
      routes["POST /api/final-wave/pricing/quote"](
        {
          query: {},
          body: {
            productId: "motoroel-5w30",
            supplierId: "TEST_SUPPLIER_A",
            countryCode: "DE",
            channel: "direct",
            supplierPrice: 30,
            supplierCurrency: "EUR",
            stock: 5,
            knownShippingCost: 7,
          },
        },
        res
      );
    });

    expect(payload.statusCode).toBe(200);
    expect(payload.ok).toBe(true);
    expect(payload.live).toBe(false);
    expect(payload.dryRun).toBe(true);
    expect(payload.published).toBe(false);
    expect((payload.data as { marketplacePayload?: { published?: boolean } })?.marketplacePayload?.published).toBe(
      false
    );
  });
});
