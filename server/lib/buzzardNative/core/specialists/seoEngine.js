const { check } = require("../permissionEngine");

const BANNED_CLAIM = /(cerberus|iso\s*9001|lifetime warranty|%100 orijinal)/i;

function productSchema({ sku, name, description, lang = "de" } = {}) {
  const facts = [name, description].filter(Boolean);
  const invented = facts.filter((fact) => BANNED_CLAIM.test(fact));
  if (invented.length) {
    return { ok: false, code: "SEO_INVENTED_CLAIM_DENIED", schemaCheck: "SCHEMA_REJECTED", inventedClaimsRejected: invented, livePublish: false, catalogWrite: false, chargeable: false };
  }
  if (!sku || !name) {
    return { ok: false, code: "SCHEMA_INCOMPLETE", schemaCheck: "SCHEMA_INCOMPLETE", livePublish: false, catalogWrite: false, chargeable: false };
  }
  return {
    ok: true,
    code: "SCHEMA_READY",
    schemaCheck: "PASS",
    livePublish: false,
    catalogWrite: false,
    chargeable: false,
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "Product",
      sku: String(sku),
      name: String(name).slice(0, 70),
      description: description ? String(description).slice(0, 155) : undefined,
      inLanguage: lang,
    },
  };
}

function draft({ actorId = "seo_ai", titleFacts = [], lang = "de", existing = [], sku = null } = {}) {
  if (!check(actorId, "SEO_DRAFT").ok) return { ok: false, code: "PERMISSION_DENIED" };
  const facts = titleFacts.filter((t) => t && !BANNED_CLAIM.test(t));
  const invented = titleFacts.filter((t) => BANNED_CLAIM.test(t));
  const title = facts.slice(0, 8).join(" ").slice(0, 70);
  const meta = facts.join(". ").slice(0, 155);
  const dup = existing.includes(title);
  const schema = productSchema({ sku, name: title, description: meta, lang });
  return {
    ok: true,
    lang,
    title,
    metaDescription: meta,
    keywords: facts.slice(0, 5),
    inventedClaimsRejected: invented,
    duplicate: dup,
    livePublish: false,
    catalogWrite: false,
    chargeable: false,
    schemaCheck: schema.schemaCheck,
    schema: schema.jsonLd || null,
  };
}

function inventClaim() {
  return { ok: false, code: "SEO_INVENTED_CLAIM_DENIED" };
}

function livePublish() {
  return { ok: false, code: "HUMAN_GATE_REQUIRED", action: "SEO_LIVE_PUBLISH" };
}

module.exports = { draft, inventClaim, livePublish, productSchema };
