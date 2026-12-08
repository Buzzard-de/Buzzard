"use strict";

const { isWeakLocale } = require("../contract");
const { chain } = require("./quality");

const REGIONAL_ROLE = "regional";

function blockedCandidate(candidate) {
  if (!candidate || candidate.performed !== true || !candidate.text) {
    return {
      ok: false,
      status: "BLOCKED_EXTERNAL_DEPENDENCY",
      code: candidate?.code || "TRANSLATION_NOT_PERFORMED",
      decision: null,
      autoApproved: false,
      catalogWrite: false,
      commercialStarted: false,
    };
  }
  return null;
}

function reviewTranslation({
  producerId,
  candidate,
  locale,
  reviews,
  attempts = 0,
  expertEvidence = null,
  now = new Date().toISOString(),
} = {}) {
  const blocked = blockedCandidate(candidate);
  if (blocked) return blocked;
  const regional = (reviews || []).find((item) => item.role === REGIONAL_ROLE);
  if (!regional || regional.agentId === producerId || regional.verdict !== "PASS") {
    return {
      ok: true,
      status: "EXPERT_REVIEW",
      code: regional ? "REGIONAL_REVIEW_FAILED" : "INCOMPLETE_CHAIN",
      decision: "EXPERT_REVIEW",
      autoApproved: false,
      catalogWrite: false,
      commercialStarted: false,
      weakLocale: isWeakLocale(locale),
    };
  }
  const result = chain({ producerId, candidate, locale, reviews });
  if (result.status !== "PASS") {
    const nextAttempts = attempts + 1;
    if (nextAttempts >= 3) {
      return {
        ...result,
        attempts: nextAttempts,
        status: "EXPERT_REVIEW",
        code: "ATTEMPTS_EXHAUSTED",
        decision: "EXPERT_REVIEW",
        autoApproved: false,
        stopped: true,
        catalogWrite: false,
        commercialStarted: false,
      };
    }
    return {
      ...result,
      attempts: nextAttempts,
      decision: null,
      autoApproved: false,
      catalogWrite: false,
      commercialStarted: false,
    };
  }
  if (isWeakLocale(locale) && expertEvidence?.verified !== true) {
    return {
      ok: true,
      status: "EXPERT_REVIEW",
      code: "WEAK_LOCALE_NO_AUTO_PASS",
      decision: "EXPERT_REVIEW",
      autoApproved: false,
      catalogWrite: false,
      commercialStarted: false,
      weakLocale: true,
    };
  }
  if (isWeakLocale(locale) && expertEvidence.reviewerId === producerId) {
    return {
      ok: true,
      status: "REJECTED",
      code: "SELF_REVIEW_FORBIDDEN",
      decision: null,
      autoApproved: false,
      catalogWrite: false,
      commercialStarted: false,
    };
  }
  return {
    ok: true,
    status: "PASS",
    code: "QUALITY_AUTHORITY",
    decision: "ONAYLANDI",
    approvalSource: "QUALITY_AUTHORITY",
    humanDecision: null,
    autoApproved: true,
    catalogWrite: false,
    commercialStarted: false,
    decidedAt: now,
    producerId,
    weakLocale: isWeakLocale(locale),
  };
}

module.exports = { reviewTranslation };
