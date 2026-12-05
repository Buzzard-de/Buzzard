import { afterEach, describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import fs from "node:fs";

const require = createRequire(import.meta.url);
const {
  requestPaidAds,
  evaluatePaidAdsSafety,
  getPaidAdsAudit,
  clearPaidAdsState,
  LOGO_PATH,
} = require("../lib/marketing/paidAdsGate.js");
const { evaluatePhase18Marketing } = require("../lib/platform/phase18Marketing.js");
const { BRAND, publishCampaign } = require("../lib/marketing/influencerIdentities.js");
const { captureSpend } = require("../lib/marketing/campaignBudget.js");
const { getAgent } = require("../lib/buzzardNative/core/identityRegistry.js");
const { check } = require("../lib/buzzardNative/core/permissionEngine.js");
const seo = require("../lib/buzzardNative/core/specialists/seoEngine.js");
const { PRODUCTION_SAFETY_LOCK } = require("../lib/commerce/productionSafetyLock.js");
const { evaluateEgress } = require("../lib/security/egressPolicy.js");

const SECRET = "google-ads-secret";
const envBackup = { ...process.env };
const plan = { channel: "google", limitCents: 5000, amountCents: 1000, copy: "Schwarzes Leinenkleid" };

afterEach(() => {
  process.env = { ...envBackup };
  clearPaidAdsState();
});

describe("T-18.2 paid ads gate", () => {
  it("keeps the phase ads check blocked and the four characters separate", async () => {
    const phase = evaluatePhase18Marketing();
    const ads = phase.checks.find((check) => check.id === "MKT_LIVE_ADS");
    const mira = getAgent("mira");
    const leon = getAgent("leon");
    const amelia = getAgent("amelia");
    const adrian = getAgent("adrian");
    const draft = await requestPaidAds({ ...plan, actorId: "mira", apiKey: SECRET, email: "buyer@example.test" });
    const again = await requestPaidAds({ ...plan, actorId: "mira", apiKey: SECRET });
    expect(ads.ok).toBe(false);
    expect(ads.status).toBe("BLOCKED_EXTERNAL");
    expect(phase.blockedExternal).toContain("MKT_LIVE_ADS");
    expect(phase.completeClaim).toBe(false);
    expect(BRAND.colors).toEqual(["#111111", "#C9A227"]);
    expect(fs.statSync(LOGO_PATH).size).toBeGreaterThan(1000);
    expect(mira.role).toBe("ai_influencer_female");
    expect(leon.role).toBe("ai_influencer_male");
    expect(amelia.role).toBe("brand_ambassador_female");
    expect(adrian.role).toBe("brand_ambassador_male");
    expect(mira.expertise_profile).toBe("influencer");
    expect(amelia.expertise_profile).toBe("brand");
    expect(mira.avatar_profile.is3d).toBe(false);
    expect(mira.voice_profile.status).not.toBe("LIVE");
    expect(check("mira", "PAYMENT_ACTIVATE").ok).toBe(false);
    expect(draft.ok).toBe(true);
    expect(draft.code).toBe("local_plan");
    expect(draft.published).toBe(false);
    expect(draft.spentCents).toBe(0);
    expect(draft.charged).toBe(false);
    expect(draft.spendCode).toBe("ADS_SPEND_LOCKED");
    expect(draft.publishCode).toBe("PUBLISH_BLOCKED");
    expect(draft.liveDigitalHuman).toBe(false);
    expect(draft.humanReviewed).toBe(false);
    expect(again.duplicateOperation).toBe(true);
    expect(again.spentCents).toBe(0);
    expect(captureSpend().code).toBe("ADS_SPEND_LOCKED");
    expect(publishCampaign({ publishAllowed: true }).published).toBe(false);
    expect(JSON.stringify(getPaidAdsAudit())).not.toContain(SECRET);
    expect(JSON.stringify(getPaidAdsAudit())).not.toContain("buyer@example.test");
  });

  it("rejects a bald-eagle swap, a merged role, mixed copy, a fake claim, and simulated metrics", async () => {
    const bald = await requestPaidAds({ ...plan, logo: "american bald eagle", idempotencyKey: "bald" });
    const merged = await requestPaidAds({
      ...plan,
      actorId: "mira",
      asRole: "brand_ambassador_female",
      idempotencyKey: "merged",
    });
    const pose = await requestPaidAds({ ...plan, actorId: "mira", asId: "amelia", idempotencyKey: "pose" });
    const mixed = await requestPaidAds({ ...plan, locale: "de", copy: "Elbise", idempotencyKey: "mixed" });
    const translated = await requestPaidAds({
      ...plan,
      machineTranslated: true,
      humanReviewed: true,
      idempotencyKey: "translated",
    });
    const claim = await requestPaidAds({ ...plan, copy: "lifetime warranty", idempotencyKey: "claim" });
    const metrics = await requestPaidAds({ ...plan, metrics: { revenue: 999 }, idempotencyKey: "metrics" });
    const unknown = await requestPaidAds({ ...plan, channel: "ebay", idempotencyKey: "ebay" });
    expect(bald.code).toBe("brand_logo_rejected");
    expect(merged.code).toBe("role_separation");
    expect(pose.code).toBe("impersonation_denied");
    expect(mixed.code).toBe("mixed_language");
    expect(translated.code).toBe("translation_not_human_reviewed");
    expect(translated.humanReviewed).toBe(false);
    expect(claim.code).toBe("invented_claim");
    expect(seo.inventClaim().code).toBe("SEO_INVENTED_CLAIM_DENIED");
    expect(seo.livePublish().code).toBe("HUMAN_GATE_REQUIRED");
    expect(metrics.code).toBe("simulated_metrics_not_reported");
    expect(metrics.reportedAsReal).toBe(false);
    expect(unknown.code).toBe("unknown_channel");
    for (const result of [bald, merged, pose, mixed, translated, claim, metrics, unknown]) {
      expect(result.published).toBe(false);
      expect(result.spentCents).toBe(0);
    }
  });

  it("does not spend when a token exists, sales are on, or the ad host times out", async () => {
    let calls = 0;
    const timeout = await requestPaidAds({ ...plan, idempotencyKey: "ads-timeout" }, {
      transport: async () => {
        calls += 1;
        const error = new Error("ads timeout");
        error.name = "AbortError";
        error.code = "timeout";
        throw error;
      },
    });
    const again = await requestPaidAds({ ...plan, idempotencyKey: "ads-timeout" }, {
      transport: async () => {
        calls += 1;
        return { status: 200, charged: true, published: true };
      },
    });
    expect(timeout.code).toBe("pending_reconciliation");
    expect(timeout.spentCents).toBe(0);
    expect(timeout.retryAllowed).toBe(false);
    expect(again.duplicateOperation).toBe(true);
    expect(calls).toBe(1);

    const accepted = await requestPaidAds({ ...plan, idempotencyKey: "ads-200" }, {
      transport: async () => ({ status: 200, charged: true, spentCents: 1000 }),
    });
    expect(accepted.code).toBe("local_plan");
    expect(accepted.spentCents).toBe(0);
    expect(accepted.published).toBe(false);

    process.env.GOOGLE_ADS_TOKEN = SECRET;
    const unarmed = await requestPaidAds({ ...plan, dryRun: false, apiKey: SECRET, idempotencyKey: "unarmed" });
    expect(unarmed.code).toBe("paid_ads_not_armed");
    expect(unarmed.spentCents).toBe(0);
    expect(unarmed.credentialsAreNotArming).toBe(true);

    process.env.BUZZARD_SALES_ENABLED = "1";
    expect((await requestPaidAds(plan)).code).toBe("sales_locked");
    process.env.BUZZARD_SALES_ENABLED = "0";
    expect(evaluatePaidAdsSafety(false).code).toBe("production_safety_lock");
    expect(PRODUCTION_SAFETY_LOCK).toBe(true);

    clearPaidAdsState();
    const destination = "https://ads.example.test/campaigns";
    expect(evaluateEgress({ destinationUrl: destination, payload: { classification: "finance" } }).allowed).toBe(false);
    let armedCalls = 0;
    const armed = await requestPaidAds({
      ...plan,
      dryRun: false,
      paidAdsArmed: true,
      approvedHost: "ads.example.test",
      apiKey: SECRET,
      idempotencyKey: "armed",
    }, {
      transport: async () => {
        armedCalls += 1;
        return { status: 200, charged: true };
      },
    });
    expect(armed.code).toBe("egress_denied");
    expect(armed.published).toBe(false);
    expect(armed.spentCents).toBe(0);
    expect(armed.networkAttempted).toBe(false);
    expect(armed.customerExported).toBe(false);
    expect(armedCalls).toBe(0);
    expect(JSON.stringify(getPaidAdsAudit())).not.toContain(SECRET);
  });
});
