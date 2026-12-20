/**
 * Canonical Buzzard AI identity registry.
 * Maps the 31 named systems and preserves council extras without deleting roles.
 * Aliases route; they do not merge memory or silently drop permissions.
 */

const CANONICAL_31 = Object.freeze([
  { id: "pusat", name: "Pusat", kind: "orchestrator" },
  { id: "sinan_bey", name: "Sinan", kind: "specialist" },
  { id: "esat_bey", name: "Esat Bey", kind: "specialist" },
  { id: "dogu_bey", name: "Doğu Bey", kind: "specialist" },
  { id: "nedim_bey", name: "Nedim", kind: "specialist" },
  { id: "tuncay_bey", name: "Tuncay", kind: "specialist" },
  { id: "stock_ai", name: "Çakır", kind: "specialist" },
  { id: "category_ai", name: "Pelin", kind: "specialist" },
  { id: "pricing_ai", name: "Akın", kind: "specialist" },
  { id: "seo_ai", name: "Yılmaz", kind: "specialist" },
  { id: "banu_hanim", name: "Banu", kind: "specialist" },
  { id: "sales_analysis_ai", name: "Sencer", kind: "specialist" },
  { id: "zeynep_hanim", name: "Zeynep", kind: "specialist" },
  { id: "product_creation_ai", name: "Product Creation AI", kind: "engine_ai" },
  { id: "supplier_ai", name: "Supplier AI", kind: "engine_ai" },
  { id: "order_ai", name: "Order AI", kind: "engine_ai" },
  { id: "amelia", name: "Amelia", kind: "character" },
  { id: "adrian", name: "Adrian", kind: "character" },
  { id: "mira", name: "Mira", kind: "character" },
  { id: "leon", name: "Leon", kind: "character" },
  { id: "vitrin_ai_chat", name: "Vitrin AI Chat", kind: "surface" },
  { id: "node_ai_orchestrator", name: "Node AI Orchestrator", kind: "orchestrator" },
  { id: "python_task_orchestrator", name: "Python Task Orchestrator", kind: "orchestrator" },
  { id: "guardian", name: "Guardian", kind: "security" },
  { id: "council_18", name: "Council-18", kind: "council" },
  { id: "council_19_customs", name: "Council-19 Customs", kind: "council" },
  { id: "phone_assistant", name: "Phone Assistant", kind: "surface" },
  { id: "ai_center", name: "AI Center", kind: "surface" },
  { id: "voice_ui_8787", name: "Voice UI 8787", kind: "surface" },
  { id: "aslan_bey", name: "Aslan Bey", kind: "specialist" },
  { id: "nesrin_hanim", name: "Nesrin Hanım", kind: "specialist" },
]);

const PRESERVED_COUNCIL_EXTRAS = Object.freeze([
  "textile_ai",
  "automotive_ai",
  "construction_ai",
  "agriculture_ai",
  "electronics_ai",
  "legal_ai",
  "finance_ai",
  "logistics_ai",
  "marketing_ai",
  "customs_ai",
  "phone_ai",
  "customer_ai",
  "price_ai",
]);

const PYTHON_COUNCIL_18 = Object.freeze([
  "chief_strategy_ai",
  "market_intelligence_ai",
  "demand_analyst_ai",
  "competition_ai",
  "profit_ai",
  "supply_ai",
  "forecast_ai",
  "tiktok_intelligence_ai",
  "youtube_intelligence_ai",
  "marketplace_intelligence_ai",
  "compliance_risk_ai",
  "logistics_ai",
  "customer_voice_ai",
  "returns_ai",
  "manufacturer_product_ai",
  "season_ai",
  "product_quality_ai",
  "country_opportunity_ai",
]);

const PYTHON_COUNCIL_19_EXTRA = Object.freeze(["customs_bureaucracy_ai"]);

const ALIASES = Object.freeze({
  sinan: "sinan_bey",
  esat: "esat_bey",
  dogu: "dogu_bey",
  nedim: "nedim_bey",
  tuncay: "tuncay_bey",
  customs_ai: "tuncay_bey",
  cakir: "stock_ai",
  pelin: "category_ai",
  akin: "pricing_ai",
  price_ai: "pricing_ai",
  yilmaz: "seo_ai",
  banu: "banu_hanim",
  customer_ai: "banu_hanim",
  sencer: "sales_analysis_ai",
  zeynep: "zeynep_hanim",
  phone_ai: "zeynep_hanim",
  aslan: "aslan_bey",
  nesrin: "nesrin_hanim",
  product_ai: "product_creation_ai",
  product_creation: "product_creation_ai",
});

const CANONICAL_IDS = Object.freeze(CANONICAL_31.map((row) => row.id));

function allAiIds() {
  return Object.freeze([
    ...new Set([
      ...CANONICAL_IDS,
      ...PRESERVED_COUNCIL_EXTRAS,
      ...PYTHON_COUNCIL_18,
      ...PYTHON_COUNCIL_19_EXTRA,
    ]),
  ]);
}

function resolveCanonical(rawId) {
  const requested = String(rawId || "").trim();
  if (!requested) return { ok: false, code: "IDENTITY_REQUIRED", requested };
  if (CANONICAL_IDS.includes(requested)) {
    return { ok: true, requested, canonicalId: requested, alias: false, preservedExtra: false };
  }
  if (ALIASES[requested]) {
    return {
      ok: true,
      requested,
      canonicalId: ALIASES[requested],
      alias: true,
      preservedExtra: false,
      identitiesMerged: false,
    };
  }
  if (PRESERVED_COUNCIL_EXTRAS.includes(requested) || PYTHON_COUNCIL_18.includes(requested) || PYTHON_COUNCIL_19_EXTRA.includes(requested)) {
    return { ok: true, requested, canonicalId: requested, alias: false, preservedExtra: true };
  }
  return { ok: false, code: "IDENTITY_UNKNOWN", requested };
}

function isAiIdentity(rawId) {
  const requested = String(rawId || "").trim();
  if (!requested) return false;
  if (allAiIds().includes(requested)) return true;
  return Boolean(ALIASES[requested]);
}

function canActAs(actorId, targetId) {
  const actor = resolveCanonical(actorId);
  const target = resolveCanonical(targetId);
  if (!actor.ok || !target.ok) return { ok: false, code: "IDENTITY_UNKNOWN" };
  if (actor.canonicalId !== target.canonicalId) {
    return { ok: false, code: "CROSS_AI_ACTION_DENIED", actorId: actor.canonicalId, targetId: target.canonicalId };
  }
  return { ok: true, actorId: actor.canonicalId };
}

function inventory() {
  const extras = PRESERVED_COUNCIL_EXTRAS.filter((id) => !CANONICAL_IDS.includes(id));
  return {
    canonical31: CANONICAL_31.slice(),
    preservedCouncilExtras: extras,
    pythonCouncil18: PYTHON_COUNCIL_18.slice(),
    pythonCouncil19Extra: PYTHON_COUNCIL_19_EXTRA.slice(),
    aliases: { ...ALIASES },
    missingFromNative17: CANONICAL_IDS.filter((id) => ![
      "pusat", "sinan_bey", "esat_bey", "dogu_bey", "nedim_bey", "tuncay_bey",
      "amelia", "adrian", "mira", "leon", "stock_ai", "category_ai", "pricing_ai",
      "seo_ai", "banu_hanim", "sales_analysis_ai", "zeynep_hanim",
    ].includes(id)),
  };
}

module.exports = {
  CANONICAL_31,
  CANONICAL_IDS,
  PRESERVED_COUNCIL_EXTRAS,
  PYTHON_COUNCIL_18,
  PYTHON_COUNCIL_19_EXTRA,
  ALIASES,
  allAiIds,
  resolveCanonical,
  isAiIdentity,
  canActAs,
  inventory,
};
