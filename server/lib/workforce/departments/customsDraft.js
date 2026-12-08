"use strict";

const REQUIRED = ["description", "origin", "material", "hsHint"];
const DOCUMENTS = ["invoice", "packing_list", "origin_certificate"];

function reviewCustoms(input = {}) {
  const missing = REQUIRED.filter((field) => !String(input[field] || "").trim());
  const documents = Array.isArray(input.documents) ? input.documents : [];
  const missingDocuments = DOCUMENTS.filter((name) => !documents.includes(name));
  const expert = missing.length > 0 || missingDocuments.length > 0;
  return {
    ok: missing.length === 0,
    code: expert ? "EXPERT_REVIEW" : "CUSTOMS_DRAFT",
    hsHint: String(input.hsHint || "").trim() || null,
    hsDecision: "HINT_ONLY",
    origin: String(input.origin || "").trim() || null,
    material: String(input.material || "").trim() || null,
    country: String(input.country || "").trim() || null,
    missing,
    missingDocuments,
    sanctions: "SANCTIONS_UNVERIFIED",
    compliant: false,
    filed: false,
    risk: expert ? "EXPERT_REVIEW" : "REVIEW",
    catalogWrite: false,
    commercialStarted: false,
  };
}

module.exports = { reviewCustoms };
