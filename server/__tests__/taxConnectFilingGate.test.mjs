import { afterEach, describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  requestTaxConnectFiling,
  evaluateTaxConnectSafety,
  getTaxConnectFilingAudit,
  clearTaxConnectFilingState,
} = require("../lib/commerce/taxConnectFilingGate.js");
const { estimateVat, AB27, getStandardVat } = require("../lib/commerce/ab27Tax.js");
const { calculateTax } = require("../lib/commerce/taxProvider.js");
const { submitFiling } = require("../lib/commerce/taxConnect.js");
const { submitElster } = require("../lib/commerce/germanyTaxPath.js");
const { decideOutcome, classifyGoods } = require("../lib/commerce/sanctionsScreen.js");
const { exchangeClassification } = require("../lib/commerce/taxCustomsBridge.js");
const { acceptLegalRequest } = require("../lib/compliance/legalRequest.js");
const customs = require("../lib/buzzardNative/core/customs/engine.js");
const { evaluatePhase16TaxCompliance } = require("../lib/platform/phase16TaxCompliance.js");
const { PRODUCTION_SAFETY_LOCK } = require("../lib/commerce/productionSafetyLock.js");
const { evaluateEgress } = require("../lib/security/egressPolicy.js");

const SECRET = "tax-connect-secret";
const envBackup = { ...process.env };

afterEach(() => {
  process.env = { ...envBackup };
  clearTaxConnectFilingState();
});

describe("T-16.3 Tax Connect filing gate", () => {
  it("keeps the phase filing check blocked and the 27 VAT rates local", () => {
    const phase = evaluatePhase16TaxCompliance();
    const live = phase.checks.find((check) => check.id === "TAX_CONNECT_LIVE");
    const de = estimateVat({ country: "DE", netAmount: 100 });
    const fr = estimateVat({ country: "FR", netAmount: 100 });
    const hu = estimateVat({ country: "HU", netAmount: 100 });
    const unknown = estimateVat({ country: "US", netAmount: 100 });
    const cart = calculateTax({ country: "DE", subtotal: 100 });
    expect(AB27).toHaveLength(27);
    expect(getStandardVat("DE")).toBe(19);
    expect(getStandardVat("FR")).toBe(20);
    expect(getStandardVat("HU")).not.toBe(getStandardVat("DE"));
    expect(de.vat).toBe(19);
    expect(fr.vat).toBe(20);
    expect(hu.vat).toBe(27);
    expect(de.filingReady).toBe(false);
    expect(cart.tax).toBe(de.vat);
    expect(cart.liveService).toBe(false);
    expect(unknown.code).toBe("VAT_UNKNOWN");
    expect(live.ok).toBe(false);
    expect(live.status).toBe("BLOCKED_EXTERNAL");
    expect(phase.blockedExternal).toContain("TAX_CONNECT_LIVE");
    expect(phase.completeClaim).toBe(false);
    expect(phase.evidence.elster).toBe("ELSTER_BLOCKED");
    expect(submitElster().filed).toBe(false);
    expect(submitFiling("phase16").code).toBe("TAX_CONNECT_BLOCKED");
  });

  it("drafts a German return locally and rejects a bad amount, an old rate, and an unknown country", async () => {
    const draft = await requestTaxConnectFiling({
      country: "DE",
      period: "2026-11",
      netAmount: 100,
      apiKey: SECRET,
      customerName: "Synthetic Buyer",
      email: "buyer@example.test",
    });
    const again = await requestTaxConnectFiling({
      country: "DE",
      period: "2026-11",
      netAmount: 100,
      apiKey: SECRET,
    });
    const badAmount = await requestTaxConnectFiling({ country: "DE", period: "2026-11", netAmount: Number.NaN });
    const oldRate = await requestTaxConnectFiling({ country: "DE", period: "2026-11", netAmount: 100, asOf: "2019-01-01" });
    const unknown = await requestTaxConnectFiling({ country: "US", period: "2026-11", netAmount: 100 });
    const vatId = await requestTaxConnectFiling({ country: "FR", period: "2026-11", netAmount: 80, vatId: "FR00000000000" });
    const oss = await requestTaxConnectFiling({ country: "FR", period: "2026-11", netAmount: 80, scheme: "OSS" });
    expect(draft.ok).toBe(true);
    expect(draft.code).toBe("local_draft");
    expect(draft.filed).toBe(false);
    expect(draft.submitted).toBe(false);
    expect(draft.authorityCalled).toBe(false);
    expect(draft.vat).toBe(19);
    expect(draft.cartTax).toBe(19);
    expect(draft.elsterCode).toBe("ELSTER_BLOCKED");
    expect(draft.trade).toBe("intra_eu");
    expect(draft.duty).toBeNull();
    expect(again.duplicateOperation).toBe(true);
    expect(again.filed).toBe(false);
    expect(badAmount.code).toBe("invalid_tax_amount");
    expect(oldRate.code).toBe("historical_rate_unverified");
    expect(unknown.code).toBe("vat_unknown");
    expect(vatId.code).toBe("vat_id_not_verified");
    expect(oss.code).toBe("oss_ioss_not_filed");
    expect(JSON.stringify(getTaxConnectFilingAudit())).not.toContain(SECRET);
    expect(JSON.stringify(getTaxConnectFilingAudit())).not.toContain("buyer@example.test");
    expect(JSON.stringify(getTaxConnectFilingAudit())).not.toContain("Synthetic Buyer");
  });

  it("holds incomplete customs, external trade, sanctions, and customer disclosure", async () => {
    const missingHs = exchangeClassification({ originCountry: "DE", destCountry: "FR", vatKnown: true });
    const recorded = exchangeClassification({
      hsCode: "61091000",
      originCountry: "DE",
      destCountry: "FR",
      vatKnown: true,
    });
    const goods = classifyGoods({});
    const hinted = classifyGoods({ hs: "6109.10", cn: "61091000", taric: "6109100010" });
    const external = await requestTaxConnectFiling({
      country: "DE",
      destination: "US",
      period: "2026-11",
      netAmount: 50,
      idempotencyKey: "external-us",
    });
    const incomplete = await requestTaxConnectFiling({
      country: "FR",
      period: "2026-11",
      netAmount: 40,
      idempotencyKey: "customs-missing",
      customs: { vatKnown: false },
    });
    const listed = decideOutcome({ retrievedAt: new Date().toISOString(), prohibited: true });
    const suspected = decideOutcome({ retrievedAt: new Date().toISOString(), exactMatch: true });
    const stale = decideOutcome({});
    const prohibited = await requestTaxConnectFiling({
      country: "DE",
      period: "2026-11",
      netAmount: 10,
      idempotencyKey: "listed-party",
      screening: { retrievedAt: new Date().toISOString(), prohibited: true },
    });
    const review = await requestTaxConnectFiling({
      country: "DE",
      period: "2026-11",
      netAmount: 10,
      idempotencyKey: "name-match",
      screening: { retrievedAt: new Date().toISOString(), exactMatch: true },
    });
    const screen = customs.screen({ sku: "unknown-sku", origin: "DE", destination: "KP" });
    const duty = customs.duty({ goodsValue: 40, origin: "CN", destination: "DE", hs: "61091000" });
    const filed = customs.fileDeclaration();
    const legal = acceptLegalRequest({ requestId: "req-1", subject: "synthetic" });
    const disclosure = await requestTaxConnectFiling({
      country: "DE",
      period: "2026-11",
      netAmount: 10,
      idempotencyKey: "disclose",
      discloseCustomer: true,
      legalRequest: { requestId: "req-2" },
    });
    const crossBorder = await requestTaxConnectFiling({
      country: "FR",
      period: "2026-11",
      netAmount: 10,
      idempotencyKey: "other-state",
      otherMemberState: true,
    });
    expect(missingHs.code).toBe("HUMAN_REVIEW");
    expect(recorded.code).toBe("EXCHANGE_RECORDED");
    expect(recorded.note).toContain("Not a live customs filing");
    expect(goods.binding).toBe(false);
    expect(goods.incomplete).toBe(true);
    expect(hinted.binding).toBe(false);
    expect(external.code).toBe("outside_union_review");
    expect(external.duty).toBeNull();
    expect(external.importVat).toBeNull();
    expect(external.filed).toBe(false);
    expect(incomplete.code).toBe("customs_incomplete");
    expect(listed.outcome).toBe("PROHIBITED");
    expect(listed.code).toBe("LISTED_PARTY");
    expect(suspected.code).toBe("NAME_MATCH");
    expect(stale.outcome).toBe("HUMAN_REVIEW");
    expect(prohibited.code).toBe("listed_party");
    expect(prohibited.filed).toBe(false);
    expect(review.code).toBe("sanctions_human_review");
    expect(screen.status).toBe("BLOCKED");
    expect(screen.autoClear).toBe(false);
    expect(screen.liveSanctions).toBe(false);
    expect(duty.duty).toBeNull();
    expect(duty.importVat).toBeNull();
    expect(duty.definitive).toBe(false);
    expect(filed.code).toBe("HUMAN_GATE_REQUIRED");
    expect(legal.dataReleased).toBe(false);
    expect(legal.released).toBe(false);
    expect(disclosure.code).toBe("customer_data_not_released");
    expect(disclosure.dataReleased).toBe(false);
    expect(crossBorder.code).toBe("eu_central_approval_required");
    expect(crossBorder.dataReleased).toBe(false);
  });

  it("does not file when a token exists, sales are on, or the authority times out", async () => {
    let calls = 0;
    const timeout = await requestTaxConnectFiling({
      country: "IT",
      period: "2026-11",
      netAmount: 100,
      idempotencyKey: "tax-timeout",
    }, {
      transport: async () => {
        calls += 1;
        const error = new Error("tax authority timeout");
        error.name = "AbortError";
        error.code = "timeout";
        throw error;
      },
    });
    const again = await requestTaxConnectFiling({
      country: "IT",
      period: "2026-11",
      netAmount: 100,
      idempotencyKey: "tax-timeout",
    }, {
      transport: async () => {
        calls += 1;
        return { status: 200, filed: true };
      },
    });
    expect(timeout.code).toBe("pending_reconciliation");
    expect(timeout.filed).toBe(false);
    expect(timeout.retryAllowed).toBe(false);
    expect(again.duplicateOperation).toBe(true);
    expect(again.filed).toBe(false);
    expect(calls).toBe(1);

    const accepted = await requestTaxConnectFiling({
      country: "IT",
      period: "2026-11",
      netAmount: 25,
      idempotencyKey: "tax-200",
    }, {
      transport: async () => ({ status: 200, filed: true, submitted: true }),
    });
    expect(accepted.code).toBe("local_draft");
    expect(accepted.filed).toBe(false);
    expect(accepted.submitted).toBe(false);

    process.env.BUZZARD_TAX_CONNECT_KEY = SECRET;
    process.env.BUZZARD_TAX_CONNECT_URL = "https://tax.example.test";
    const unarmed = await requestTaxConnectFiling({
      country: "IT",
      period: "2026-11",
      netAmount: 30,
      dryRun: false,
      apiKey: SECRET,
      idempotencyKey: "unarmed",
    });
    expect(unarmed.code).toBe("tax_connect_not_armed");
    expect(unarmed.filed).toBe(false);
    expect(unarmed.credentialsAreNotArming).toBe(true);

    process.env.BUZZARD_SALES_ENABLED = "1";
    expect((await requestTaxConnectFiling({ country: "IT", period: "2026-11", netAmount: 1 })).code).toBe("sales_locked");
    process.env.BUZZARD_SALES_ENABLED = "0";
    expect(evaluateTaxConnectSafety(false).code).toBe("production_safety_lock");
    expect(PRODUCTION_SAFETY_LOCK).toBe(true);

    clearTaxConnectFilingState();
    const destination = "https://tax.example.test/filing";
    expect(evaluateEgress({ destinationUrl: destination, payload: { classification: "finance" } }).allowed).toBe(false);
    let armedCalls = 0;
    const armed = await requestTaxConnectFiling({
      country: "IT",
      period: "2026-11",
      netAmount: 30,
      dryRun: false,
      taxConnectArmed: true,
      approvedHost: "tax.example.test",
      apiKey: SECRET,
      idempotencyKey: "armed",
    }, {
      transport: async () => {
        armedCalls += 1;
        return { status: 200, filed: true };
      },
    });
    expect(armed.code).toBe("egress_denied");
    expect(armed.filed).toBe(false);
    expect(armed.submitted).toBe(false);
    expect(armed.authorityCalled).toBe(false);
    expect(armed.authorityCode).toBe("TAX_CONNECT_BLOCKED");
    expect(armed.networkAttempted).toBe(false);
    expect(armedCalls).toBe(0);
    expect(JSON.stringify(getTaxConnectFilingAudit())).not.toContain(SECRET);
  });
});
