import { afterEach, describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { planLocalCampaign, recordLocalConversion, campaignReport, clearPaidAdsState } = require("../lib/marketing/paidAdsGate.js");

const base = {
  productId: "pim_ads_1",
  categoryId: "cat-01",
  country: "DE",
  locale: "de",
  channel: "google",
  limitCents: 5000,
  amountCents: 1500,
  startsAt: "2026-12-01",
  endsAt: "2026-12-31",
  copy: "Bremsbelag",
};

afterEach(() => clearPaidAdsState());

describe("local campaign plan", () => {
  it("drafts a Mira campaign without spending or publishing", () => {
    const campaign = planLocalCampaign({ ...base, actorId: "mira" });
    expect(campaign.ok).toBe(true);
    expect(campaign.code).toBe("DRAFT");
    expect(campaign.role).toBeTruthy();
    expect(campaign.reservedCents).toBe(1500);
    expect(campaign.spentCents).toBe(0);
    expect(campaign.spendCode).toBe("ADS_SPEND_LOCKED");
    expect(campaign.published).toBe(false);
    expect(campaign.seoLive).toBe(false);
    expect(campaign.development.liveDigitalHuman).toBe(false);
    expect(campaign.development.reportedAsReal).toBe(false);
    const conversion = recordLocalConversion(campaign.campaignId, { orderId: "ord_ads1", revenueCents: 8900 });
    expect(conversion).toMatchObject({ counted: false, spentCents: 0, published: false });
    expect(campaignReport()).toMatchObject({ published: 0, spentCents: 0, count: 1 });
  });

  it("keeps an approved plan unpublished and rejects a bad calendar", () => {
    const approved = planLocalCampaign({ ...base, actorId: "leon", humanApproved: true, locale: "en", copy: "Brake pad" });
    expect(approved.code).toBe("APPROVED_NOT_PUBLISHED");
    expect(approved.published).toBe(false);
    expect(approved.actorId).not.toBe("mira");
    expect(planLocalCampaign({ ...base, actorId: "amelia", endsAt: "2026-12-01" }).code).toBe("CALENDAR_INVALID");
    expect(planLocalCampaign({ ...base, actorId: "adrian", locale: "fr" }).code).toBe("LOCALE_UNSUPPORTED");
  });
});
