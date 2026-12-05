import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const catalogPath = path.resolve(import.meta.dirname, "../data/buzzard.db");
const ledgerPath = path.resolve(import.meta.dirname, "../../data/master/buzzard_ordered_phases.v1.json");

const forbidden = [
  require.resolve("../lib/db.js"),
  require.resolve("../lib/commerce/goLiveApproval.js"),
  require.resolve("../lib/marketingCenter.js"),
  require.resolve("../lib/marketingLoyalty.js"),
];

function catalogHash() {
  return createHash("sha256").update(readFileSync(catalogPath)).digest("hex");
}

function withFetchGuard(run) {
  const calls = [];
  const original = globalThis.fetch;
  globalThis.fetch = (...args) => {
    calls.push(args);
    throw new Error("network");
  };
  try {
    return { calls, value: run() };
  } finally {
    globalThis.fetch = original;
  }
}

describe("Phase 18.1 marketing publish lock", () => {
  it("keeps synthetic drafts unpublished and does not load the catalog modules", () => {
    const before = catalogHash();
    for (const id of forbidden) expect(require.cache[id]).toBeUndefined();

    const guarded = withFetchGuard(() => {
      const { evaluatePhase18Marketing } = require("../lib/platform/phase18Marketing.js");
      const { BRAND, IDENTITIES, campaignDraft, publishCampaign } = require("../lib/marketing/influencerIdentities.js");
      return { report: evaluatePhase18Marketing(), BRAND, IDENTITIES, campaignDraft, publishCampaign };
    });
    const { report, BRAND, IDENTITIES, campaignDraft, publishCampaign } = guarded.value;
    const check = (id) => report.checks.find((row) => row.id === id);

    expect(BRAND.disclosureRequired).toBe(true);
    expect(check("MKT_BRAND").ok).toBe(BRAND.disclosureRequired === true);
    expect(check("MKT_BRAND").ok).toBe(true);

    expect(IDENTITIES.length).toBeGreaterThanOrEqual(2);
    for (const identity of IDENTITIES) {
      expect(identity.synthetic).toBe(true);
      expect(identity.realPerson).toBe(false);
      expect(String(identity.disclosure || "").length).toBeGreaterThan(0);
    }
    expect(check("MKT_IDENTITIES").ok).toBe(true);
    expect(campaignDraft({ identityId: "real-person", channel: "social", brief: "no" })).toEqual({
      ok: false,
      code: "UNKNOWN_IDENTITY",
    });

    const draft = campaignDraft({
      identityId: "bz_influencer_f",
      channel: "social",
      brief: "Seasonal dry-run",
    });
    expect(draft.ok).toBe(true);
    expect(draft.status).toBe("DRAFT");
    expect(draft.publishAllowed).toBe(false);
    expect(draft.requiresHumanApproval).toBe(true);
    expect(check("MKT_CAMPAIGN_DRAFT").ok).toBe(true);

    const blocked = publishCampaign(draft);
    const forced = publishCampaign({ publishAllowed: true });
    for (const result of [blocked, forced]) {
      expect(result.ok).toBe(false);
      expect(result.published).toBe(false);
      expect(result.live).toBe(false);
      expect(result.code).toBe("PUBLISH_BLOCKED");
    }
    expect(report.evidence.publishCode).toBe("PUBLISH_BLOCKED");
    expect(report.evidence.published).toBe(false);
    expect(report.evidence.publishAllowed).toBe(false);
    expect(report.evidence.unknown).toBe("UNKNOWN_IDENTITY");

    const ads = check("MKT_LIVE_ADS");
    expect(ads.ok).toBe(false);
    expect(ads.status).toBe("BLOCKED_EXTERNAL");
    expect(report.blockedExternal).toContain("MKT_LIVE_ADS");
    expect(report.completeClaim).toBe(false);
    expect(report.live).toBe(false);
    expect(report.title).toBe("Pazarlama ve marka");

    for (const id of forbidden) expect(require.cache[id]).toBeUndefined();
    expect(guarded.calls).toEqual([]);
    expect(catalogHash()).toBe(before);
    expect(before).toBe("111b338cbdf7b95b0fc388e34d477ec1fe98dc0e72fb09900c14228b2e6a05c8");

    const phase = JSON.parse(readFileSync(ledgerPath, "utf8")).orderedPhases.find((row) => row.n === 18);
    expect(phase).toMatchObject({
      id: "marketing",
      status: "SOFTWARE_PARTIAL",
      verifiedPercent: 32,
      completeClaim: false,
    });
  });
});
