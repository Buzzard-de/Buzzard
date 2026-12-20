/**
 * Human approval identity checks for the TypeScript orchestrator.
 * AI actors cannot approve. Role tokens alone are not a verified human identity.
 */

const HUMAN_ROLES = Object.freeze(["human", "operator"]);

const ROLE_TOKENS = new Set([
  "human",
  "operator",
  "admin",
  "system",
  "SYSTEM",
  "policy:low-risk",
]);

const AI_ACTOR_IDS = new Set([
  "PRODUCT_AI",
  "SUPPLIER_AI",
  "PRICING_AI",
  "INVENTORY_AI",
  "ORDER_AI",
  "MARKETPLACE_AI",
  "CUSTOMS_AI",
  "CUSTOMER_SERVICE_AI",
  "RETURNS_AI",
  "FINANCE_AI",
  "pusat",
  "sinan_bey",
  "esat_bey",
  "dogu_bey",
  "nedim_bey",
  "tuncay_bey",
  "stock_ai",
  "category_ai",
  "pricing_ai",
  "seo_ai",
  "banu_hanim",
  "sales_analysis_ai",
  "zeynep_hanim",
  "product_creation_ai",
  "supplier_ai",
  "order_ai",
  "amelia",
  "adrian",
  "mira",
  "leon",
  "vitrin_ai_chat",
  "node_ai_orchestrator",
  "python_task_orchestrator",
  "guardian",
  "council_18",
  "council_19_customs",
  "phone_assistant",
  "ai_center",
  "voice_ui_8787",
  "aslan_bey",
  "nesrin_hanim",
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

const COMMERCIAL_ACTION =
  /\b(PAYMENT|ORDER|STOCK_BUY|PURCHASE|SUPPLIER|CAPTURE|REFUND|TRANSFER|SALES|CHECKOUT|PAY|MARKETPLACE)\b/i;

export function isAiActor(rawId: string | undefined | null): boolean {
  const value = String(rawId || "").trim();
  if (!value) return false;
  if (AI_ACTOR_IDS.has(value) || AI_ACTOR_IDS.has(value.toLowerCase()) || AI_ACTOR_IDS.has(value.toUpperCase())) {
    return true;
  }
  if (/_AI$/i.test(value)) return true;
  if (/^(ai|bot|agent|worker)[:._-]/i.test(value)) return true;
  return false;
}

export function isCommercialAction(action: string | undefined | null): boolean {
  return COMMERCIAL_ACTION.test(String(action || ""));
}

export function isHighRisk(riskLevel: string | undefined | null, financialImpact?: number): boolean {
  const risk = String(riskLevel || "").toUpperCase();
  if (risk === "HIGH" || risk === "CRITICAL") return true;
  if (typeof financialImpact === "number" && financialImpact >= 500) return true;
  return false;
}

function looksLikeHumanIdentity(identity: string): boolean {
  if (!identity) return false;
  if (ROLE_TOKENS.has(identity) || ROLE_TOKENS.has(identity.toLowerCase())) return false;
  if (isAiActor(identity)) return false;
  if (identity.includes("@") && identity.length >= 5) return true;
  return /^[A-Za-z][A-Za-z0-9._-]{2,63}$/.test(identity);
}

export function verifyHumanApprover(input: {
  actorId?: string;
  humanActorId?: string;
  approvedBy?: string;
  requestedBy?: string;
}): { ok: boolean; errorCode?: string; actorId?: string; humanActorId?: string } {
  const approvedBy = String(input.approvedBy || "").trim();
  const role = String(input.actorId || "").trim();
  const identity = String(input.humanActorId || approvedBy || "").trim();
  const requester = String(input.requestedBy || "").trim();

  if (!identity && !role) {
    return { ok: false, errorCode: "HUMAN_IDENTITY_REQUIRED" };
  }

  if (isAiActor(role) || isAiActor(identity) || isAiActor(approvedBy)) {
    return { ok: false, errorCode: "AI_SELF_APPROVAL_DENIED" };
  }

  if (requester && (identity === requester || approvedBy === requester || role === requester)) {
    return { ok: false, errorCode: "AI_SELF_APPROVAL_DENIED" };
  }

  if (role && !HUMAN_ROLES.includes(role) && !looksLikeHumanIdentity(role) && role !== identity) {
    if (ROLE_TOKENS.has(role) || ROLE_TOKENS.has(role.toLowerCase())) {
      return { ok: false, errorCode: "HUMAN_IDENTITY_REQUIRED" };
    }
    return { ok: false, errorCode: "PERMISSION_DENIED" };
  }

  if (!identity) {
    return { ok: false, errorCode: "HUMAN_IDENTITY_REQUIRED" };
  }

  if (ROLE_TOKENS.has(identity) || ROLE_TOKENS.has(identity.toLowerCase()) || HUMAN_ROLES.includes(identity)) {
    return { ok: false, errorCode: "HUMAN_IDENTITY_REQUIRED" };
  }

  if (!looksLikeHumanIdentity(identity)) {
    return { ok: false, errorCode: "HUMAN_IDENTITY_REQUIRED" };
  }

  return {
    ok: true,
    actorId: HUMAN_ROLES.includes(role) ? role : "human",
    humanActorId: identity,
  };
}

export { HUMAN_ROLES };
