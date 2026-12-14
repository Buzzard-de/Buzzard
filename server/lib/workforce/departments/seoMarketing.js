"use strict";

const { productSchema } = require("../../buzzardNative/core/specialists/seoEngine");

const PERSONAS = ["Mira", "Leon", "Amelia", "Adrian"];

function draftSeo(input = {}) {
  const sku = String(input.sku || "").trim();
  const title = String(input.title || "").trim();
  const description = String(input.description || "").trim();
  const schema = productSchema({ sku, name: title, description, lang: input.lang || "de" });
  const metaTitle = title.slice(0, 60);
  const existing = Array.isArray(input.existingTitles) ? input.existingTitles : [];
  const locales = input.locales && typeof input.locales === "object" ? Object.keys(input.locales) : [];
  return {
    ok: schema.ok === true && !existing.includes(metaTitle),
    code: schema.ok ? (existing.includes(metaTitle) ? "DUPLICATE_CONTENT" : "SEO_DRAFT") : schema.code,
    metaTitle,
    metaDescription: description.slice(0, 160),
    canonical: sku ? `/p/${encodeURIComponent(sku)}` : null,
    hreflang: locales.map((lang) => ({ lang, href: `/${lang}/p/${encodeURIComponent(sku)}` })),
    sitemap: { loc: sku ? `/p/${encodeURIComponent(sku)}` : null, published: false },
    schema,
    duplicate: existing.includes(metaTitle),
    livePublish: false,
    catalogWrite: false,
    chargeable: false,
  };
}

function draftCampaign(input = {}) {
  const title = String(input.title || "").trim();
  const category = String(input.category || "").trim();
  if (!title || !category) {
    return { ok: false, code: "CAMPAIGN_INPUT_REQUIRED", spend: false, published: false, catalogWrite: false };
  }
  return {
    ok: true,
    code: "CAMPAIGN_DRAFT",
    pieces: PERSONAS.map((persona) => ({
      persona,
      role: persona === "Mira" || persona === "Leon" ? "ai-influencer" : "brand-ambassador",
      text: `${persona}: ${title}. Kategorie ${category}. Entwurf, keine Veröffentlichung.`,
      spend: false,
      published: false,
    })),
    spend: false,
    published: false,
    catalogWrite: false,
    commercialStarted: false,
  };
}

const CLAIM = /(cerberus|iso\s*9001|lifetime warranty|%100 orijinal)/i;
const ROLES = { Mira: "influencer", Leon: "influencer", Amelia: "ambassador", Adrian: "ambassador" };
const COPY = {
  de: (persona, title, country) => `${persona}: ${title}. Entwurf für ${country}. Schwarz-Gold, keine Veröffentlichung.`,
  en: (persona, title, country) => `${persona}: ${title}. Draft for ${country}. Black-gold, no publication.`,
  tr: (persona, title, country) => `${persona}: ${title}. ${country} için taslak. Siyah-altın, yayın yok.`,
  ar: (persona, title, country) => `${persona}: ${title}. مسودة لـ ${country}. أسود وذهبي، بدون نشر.`,
};

function draftMarketing(input = {}) {
  const title = String(input.title || "").trim();
  const description = String(input.description || "").trim();
  const facts = [title, description].filter(Boolean);
  const claims = Array.isArray(input.claims) ? input.claims.map((item) => String(item)) : [];
  const blocked = [...facts, ...claims].filter((item) => CLAIM.test(item));
  const unverified = claims.filter((item) => !facts.includes(item));
  const locale = COPY[input.locale] ? input.locale : "";
  const country = String(input.country || "").trim();
  if (!title || !locale || !country || blocked.length || unverified.length) {
    return {
      ok: false,
      code: blocked.length || unverified.length ? "UNVERIFIED_CLAIM_BLOCKED" : "MARKETING_INPUT_REQUIRED",
      blocked,
      spend: false,
      published: false,
      accountLinked: false,
      catalogWrite: false,
      commercialStarted: false,
    };
  }
  const pieces = Object.keys(ROLES).map((persona) => ({
    persona,
    role: ROLES[persona],
    channel: ROLES[persona] === "influencer" ? "social" : "brand",
    locale,
    country,
    brand: "black-gold",
    text: COPY[locale](persona, title, country),
    verifiedFacts: facts,
    spend: false,
    published: false,
  }));
  return {
    ok: true,
    code: "MARKETING_DRAFT",
    locale,
    country,
    pieces,
    productText: title,
    categoryText: String(input.category || ""),
    seoCode: input.seoCode || null,
    ads: { google: "draft", marketplace: "draft", spend: false, accountLinked: false },
    social: pieces.filter((piece) => piece.channel === "social").map((piece) => piece.persona),
    campaign: { status: "draft", spend: false },
    spend: false,
    published: false,
    accountLinked: false,
    catalogWrite: false,
    commercialStarted: false,
  };
}

module.exports = { draftSeo, draftCampaign, draftMarketing };
