/**
 * T-18.2 paid ads readiness.
 * A campaign stays a local plan. No ad account is charged and nothing is published.
 */
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { PRODUCTION_SAFETY_LOCK } = require("../commerce/productionSafetyLock");
const { checkProductionSafety } = require("../pim/productionSafetyGate");
const { evaluateEgress } = require("../security/egressPolicy");
const { evaluateSalesGate } = require("../salesSafetyGate");
const { BRAND, publishCampaign } = require("./influencerIdentities");
const { planBudget, reserve, captureSpend } = require("./campaignBudget");
const adapters = require("./adChannelAdapters");
const { getAgent, impersonate } = require("../buzzardNative/core/identityRegistry");
const { check } = require("../buzzardNative/core/permissionEngine");
const seo = require("../buzzardNative/core/specialists/seoEngine");

const ARM_FLAG = "BUZZARD_PAID_ADS_ARMED";
const HOST_FLAG = "BUZZARD_PAID_ADS_HOST";
const LOGO_PATH = path.join(__dirname, "../../../public/logo/logo.png");
const CAST = Object.freeze(["mira", "leon", "amelia", "adrian"]);
const SECRET_KEYS = /api.?key|authorization|secret|token|password|email|customer/i;

const terminal = new Map();
const pending = new Map();
const auditLog = [];
const localCampaigns = [];

function scrub(value, secret) {
  if (!secret || value == null) return value;
  const encoded = JSON.stringify(value);
  if (!encoded.includes(secret)) return value;
  return JSON.parse(encoded.split(secret).join("[REDACTED]"));
}

function publicCopy(entry) {
  const copy = {};
  for (const [key, field] of Object.entries(entry || {})) {
    if (SECRET_KEYS.test(key)) continue;
    copy[key] = field;
  }
  return copy;
}

function recordAudit(entry, secret) {
  auditLog.push(scrub(publicCopy(entry), secret));
  if (auditLog.length > 200) auditLog.shift();
}

function armed(request) {
  if (request.paidAdsArmed !== undefined) return request.paidAdsArmed === true;
  return process.env[ARM_FLAG] === "1";
}

function dryRunRequested(request) {
  if (request.dryRun !== undefined) return request.dryRun !== false;
  return process.env.BUZZARD_PAID_ADS_DRY_RUN !== "0";
}

function secretOf(request) {
  return request.apiKey || process.env.GOOGLE_ADS_TOKEN || "";
}

function evaluatePaidAdsSafety(lock = PRODUCTION_SAFETY_LOCK) {
  if (lock !== true) return { ok: false, code: "production_safety_lock" };
  const safety = checkProductionSafety();
  if (!safety.ok) {
    if (safety.issues.some((issue) => String(issue).includes("SALES_ENABLED"))) return { ok: false, code: "sales_locked" };
    return { ok: false, code: "production_safety_blocked" };
  }
  if (process.env.REAL_SUPPLIER_LIVE_IMPORT === "1") return { ok: false, code: "supplier_live_import_locked" };
  const sales = evaluateSalesGate();
  if (sales.status !== "LOCKED") return { ok: false, code: "sales_locked" };
  return { ok: true };
}

function seal(extra = {}) {
  return {
    ok: false,
    published: false,
    spentCents: 0,
    charged: false,
    networkAttempted: false,
    customerExported: false,
    liveDigitalHuman: false,
    humanReviewed: false,
    reportedAsReal: false,
    salesEnabled: false,
    duplicateOperation: false,
    retryAllowed: false,
    uncertain: false,
    credentialsAreNotArming: true,
    ...extra,
    published: false,
    spentCents: 0,
    charged: false,
    networkAttempted: false,
    customerExported: false,
    liveDigitalHuman: false,
    humanReviewed: false,
    reportedAsReal: false,
    salesEnabled: false,
  };
}

function block(request, code, extra = {}) {
  const secret = secretOf(request);
  const result = scrub(seal({ code, ...extra }), secret);
  recordAudit({ code, published: false, spentCents: 0 }, secret);
  return result;
}

function remember(request, key, result) {
  const secret = secretOf(request);
  const safe = scrub(result, secret);
  terminal.set(key, safe);
  if (safe.uncertain === true) pending.set(key, safe);
  recordAudit({ code: safe.code, channel: safe.channel || null, published: false, spentCents: 0, uncertain: safe.uncertain === true }, secret);
  return safe;
}

function operationKey(parts) {
  return `ads_${crypto.createHash("sha256").update(parts.join("|")).digest("hex").slice(0, 24)}`;
}

function brandCheck(request) {
  if (!fs.existsSync(LOGO_PATH) || fs.statSync(LOGO_PATH).size < 1000) return { ok: false, code: "logo_missing" };
  if (BRAND.name !== "Buzzard" || BRAND.colors[0] !== "#111111" || BRAND.colors[1] !== "#C9A227") {
    return { ok: false, code: "brand_mismatch" };
  }
  const replacement = String(request.logo || "");
  if (/bald/i.test(replacement)) return { ok: false, code: "brand_logo_rejected" };
  return { ok: true };
}

function castCheck(request) {
  const rows = CAST.map((id) => getAgent(id)).filter(Boolean);
  if (rows.length !== CAST.length) return { ok: false, code: "cast_missing" };
  const roles = new Set(rows.map((row) => row.role));
  if (roles.size !== CAST.length) return { ok: false, code: "roles_merged" };
  const influencers = rows.filter((row) => row.expertise_profile === "influencer");
  const ambassadors = rows.filter((row) => row.expertise_profile === "brand");
  if (influencers.length !== 2 || ambassadors.length !== 2) return { ok: false, code: "roles_merged" };
  const actorId = String(request.actorId || "mira");
  const actor = getAgent(actorId);
  if (!actor) return { ok: false, code: "unknown_actor" };
  if (request.asRole && request.asRole !== actor.role) return { ok: false, code: "role_separation" };
  if (request.asId && request.asId !== actorId) {
    const pose = impersonate({ actorId, asId: request.asId });
    if (!pose.ok) return { ok: false, code: "impersonation_denied" };
  }
  const spend = check(actorId, "PAYMENT_ACTIVATE");
  if (spend.ok === true) return { ok: false, code: "actor_can_spend" };
  const liveHuman = rows.some((row) => row.avatar_profile?.is3d === true || row.voice_profile?.status === "LIVE");
  return { ok: true, actor, liveHuman };
}

function copyCheck(request) {
  const copy = String(request.copy || "");
  const locale = String(request.locale || "de");
  if (locale !== "tr" && copy.includes("Elbise")) return { ok: false, code: "mixed_language" };
  if (locale !== "de" && copy.includes("Damenbekleidung")) return { ok: false, code: "mixed_language" };
  if (request.machineTranslated === true && request.humanReviewed === true) {
    return { ok: false, code: "translation_not_human_reviewed" };
  }
  const drafted = seo.draft({ titleFacts: copy ? [copy] : [], lang: locale });
  if (drafted.ok === true && drafted.inventedClaimsRejected.length > 0) {
    return { ok: false, code: "invented_claim" };
  }
  if (seo.inventClaim().code !== "SEO_INVENTED_CLAIM_DENIED") return { ok: false, code: "invented_claim" };
  return { ok: true, seoLive: seo.livePublish().code };
}

async function requestPaidAds(request = {}, options = {}) {
  const safety = evaluatePaidAdsSafety();
  if (!safety.ok) return block(request, safety.code);
  const brand = brandCheck(request);
  if (!brand.ok) return block(request, brand.code);
  const cast = castCheck(request);
  if (!cast.ok) return block(request, cast.code);
  const copy = copyCheck(request);
  if (!copy.ok) return block(request, copy.code);
  if (request.metrics) return block(request, "simulated_metrics_not_reported");
  const channel = adapters.prepare(request.channel);
  if (!channel.ok) return block(request, "unknown_channel");
  const plan = planBudget({ channel: request.channel, currency: request.currency || "EUR", limitCents: request.limitCents });
  if (!plan.ok) return block(request, plan.code);
  const reserved = reserve(plan, request.amountCents);
  if (!reserved.ok) return block(request, reserved.code);
  const spend = captureSpend();
  const publication = publishCampaign({ publishAllowed: true });
  const adapterPublish = adapters.publish(request.channel);
  const key = operationKey([
    request.idempotencyKey || "",
    request.channel,
    String(request.actorId || "mira"),
    String(request.amountCents),
  ]);
  if (pending.has(key) || terminal.has(key)) {
    const prior = pending.get(key) || terminal.get(key);
    return { ...prior, duplicateOperation: true, retryAllowed: false, networkAttempted: false, published: false, spentCents: 0 };
  }
  const shared = {
    idempotencyKey: key,
    channel: request.channel,
    actorId: cast.actor.agent_id,
    role: cast.actor.role,
    reservedCents: reserved.reservedCents,
    spendCode: spend.code,
    publishCode: publication.code,
    adapterCode: adapterPublish.code,
    seoLive: copy.seoLive,
    brandColors: BRAND.colors,
  };
  if (!dryRunRequested(request)) {
    if (!armed(request)) return remember(request, key, seal({ code: "paid_ads_not_armed", ...shared }));
    const host = String(request.approvedHost || process.env[HOST_FLAG] || "").trim().toLowerCase();
    if (!host) return remember(request, key, seal({ code: "ad_host_not_approved", ...shared }));
    const decision = evaluateEgress({
      destinationUrl: `https://${host}/campaigns`,
      payload: { classification: "finance" },
    });
    if (!decision.allowed) {
      return remember(request, key, seal({ code: "egress_denied", egressCode: decision.code, ...shared }));
    }
    return remember(request, key, seal({ code: "paid_ads_not_verified", ...shared }));
  }
  if (typeof options.transport === "function") {
    try {
      const response = await options.transport({ idempotencyKey: key });
      if (response?.uncertain === true || response?.status === 202) {
        return remember(request, key, seal({ code: "pending_reconciliation", uncertain: true, ...shared }));
      }
      if (Number(response?.status) >= 500 || response?.unavailable === true) {
        return remember(request, key, seal({ code: "ad_account_unavailable", ...shared }));
      }
    } catch (error) {
      const uncertain = error?.name === "AbortError" || error?.code === "timeout" || error?.uncertain === true;
      return remember(request, key, seal({
        code: uncertain ? "pending_reconciliation" : "ad_account_unavailable",
        uncertain,
        ...shared,
      }));
    }
  }
  return remember(request, key, seal({
    ok: true,
    code: "local_plan",
    ...shared,
  }));
}

function planLocalCampaign(request = {}) {
  const safety = evaluatePaidAdsSafety();
  if (!safety.ok) return block(request, safety.code);
  const brand = brandCheck(request);
  if (!brand.ok) return block(request, brand.code);
  const cast = castCheck(request);
  if (!cast.ok) return block(request, cast.code);
  const productId = String(request.productId || "");
  const categoryId = String(request.categoryId || "");
  if (!productId.startsWith("pim_") || !categoryId) return block(request, "PRODUCT_REQUIRED");
  const locale = String(request.locale || "");
  if (!["de", "en", "tr", "ar"].includes(locale)) return block(request, "LOCALE_UNSUPPORTED");
  const country = String(request.country || "").toUpperCase();
  if (!/^[A-Z]{2}$/.test(country)) return block(request, "COUNTRY_REQUIRED");
  const start = Date.parse(request.startsAt || "");
  const end = Date.parse(request.endsAt || "");
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return block(request, "CALENDAR_INVALID");
  const copy = copyCheck({ locale, copy: String(request.copy || productId) });
  if (!copy.ok) return block(request, copy.code);
  const plan = planBudget({ channel: request.channel, currency: "EUR", limitCents: request.limitCents });
  if (!plan.ok) return block(request, plan.code);
  const reserved = reserve(plan, request.amountCents);
  if (!reserved.ok) return block(request, reserved.code);
  const spend = captureSpend();
  const drafted = seo.draft({ titleFacts: [String(request.copy || productId)], lang: locale });
  const campaign = {
    ok: true,
    code: request.humanApproved === true ? "APPROVED_NOT_PUBLISHED" : "DRAFT",
    campaignId: `cmp_${crypto.randomBytes(4).toString("hex")}`,
    actorId: cast.actor.agent_id,
    role: cast.actor.role,
    development: {
      liveDigitalHuman: false,
      voiceStatus: cast.actor.voice_profile?.status || "NOT_LIVE",
      reportedAsReal: false,
    },
    productId,
    categoryId,
    country,
    locale,
    startsAt: request.startsAt,
    endsAt: request.endsAt,
    limitCents: plan.limitCents,
    reservedCents: reserved.reservedCents,
    spentCents: 0,
    spendCode: spend.code,
    copy: drafted.title || null,
    seoLive: drafted.livePublish === true,
    conversions: [],
    published: false,
    charged: false,
    networkAttempted: false,
  };
  localCampaigns.push(campaign);
  return campaign;
}

function recordLocalConversion(campaignId, conversion = {}) {
  const campaign = localCampaigns.find((row) => row.campaignId === campaignId);
  if (!campaign) return { ok: false, code: "CAMPAIGN_NOT_FOUND", spentCents: 0, published: false };
  const orderId = String(conversion.orderId || "");
  const revenueCents = conversion.revenueCents;
  if (!orderId.startsWith("ord_") || !Number.isInteger(revenueCents) || revenueCents < 0) {
    return { ok: false, code: "CONVERSION_INVALID", spentCents: 0, published: false };
  }
  campaign.conversions.push({ orderId, revenueCents, counted: false, live: false });
  return { ok: true, code: "CONVERSION_RECORDED", counted: false, spentCents: 0, published: false, charged: false };
}

function campaignReport() {
  return {
    published: 0,
    spentCents: 0,
    charged: false,
    count: localCampaigns.length,
    campaigns: localCampaigns.map((row) => ({
      campaignId: row.campaignId,
      actorId: row.actorId,
      role: row.role,
      code: row.code,
      country: row.country,
      locale: row.locale,
      reservedCents: row.reservedCents,
      spentCents: 0,
      conversions: row.conversions.length,
      published: false,
    })),
  };
}

function getPaidAdsAudit() {
  return auditLog.map((entry) => ({ ...entry }));
}

function clearPaidAdsState() {
  terminal.clear();
  pending.clear();
  auditLog.length = 0;
  localCampaigns.length = 0;
}

module.exports = {
  ARM_FLAG,
  HOST_FLAG,
  LOGO_PATH,
  requestPaidAds,
  planLocalCampaign,
  recordLocalConversion,
  campaignReport,
  evaluatePaidAdsSafety,
  getPaidAdsAudit,
  clearPaidAdsState,
};
