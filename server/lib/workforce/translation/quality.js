"use strict";

const { QUALITY_STATUSES, isWeakLocale, isRetiredCategory } = require("../contract");

const ROLES = ["grammar", "meaning", "category", "terminology", "quality"];

const DEFAULT_REVIEWERS = {
  grammar: "grammar_1",
  meaning: "meaning_1",
  category: "category_1",
  terminology: "local_1",
  quality: "quality_1",
};

function scriptMatches(locale, text) {
  if (locale === "ar") return /\p{Script=Arabic}/u.test(text);
  if (locale === "bg") return /\p{Script=Cyrillic}/u.test(text);
  if (locale === "el") return /\p{Script=Greek}/u.test(text);
  return /\p{Script=Latin}/u.test(text);
}

function bracketsBalanced(text) {
  let depth = 0;
  for (const char of text) {
    if (char === "(") depth += 1;
    if (char === ")") depth -= 1;
    if (depth < 0) return false;
  }
  return depth === 0;
}

const REGIONAL_MARKERS = {
  "es-MX": /\bvosotros\b/i,
  "pt-BR": /\bautocarro\b/i,
};

function regionalConflict(region, text) {
  if (!region || !REGIONAL_MARKERS[region]) return false;
  return REGIONAL_MARKERS[region].test(text);
}

function tokens(value) {
  return String(value || "")
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((token) => token.length > 2);
}

function chain({ producerId, candidate, locale, reviews }) {
  const base = {
    autoPass: false,
    catalogWrite: false,
    agentConsensusIsHumanApproval: false,
    humanApprovalRequired: true,
    weakLocale: isWeakLocale(locale),
    scoreIsHumanDecision: false,
  };
  if (!candidate || candidate.performed !== true || !candidate.text) {
    return {
      ...base,
      ok: true,
      status: "REJECTED",
      humanApprovalRequired: false,
      code: candidate?.code || "TRANSLATION_NOT_PERFORMED",
    };
  }
  if (!producerId || !Array.isArray(reviews)) {
    return { ...base, ok: false, status: "EXPERT_REVIEW", code: "CHAIN_INPUT_REQUIRED" };
  }
  const seen = new Set();
  for (const role of ROLES) {
    const review = reviews.find((item) => item.role === role);
    if (!review || !QUALITY_STATUSES.includes(review.verdict)) {
      return { ...base, ok: true, status: "EXPERT_REVIEW", code: "INCOMPLETE_CHAIN" };
    }
    if (review.agentId === producerId || seen.has(review.agentId)) {
      return { ...base, ok: true, status: "REJECTED", code: "SELF_REVIEW_FORBIDDEN", humanApprovalRequired: false };
    }
    seen.add(review.agentId);
  }
  const verdicts = ROLES.map((role) => reviews.find((item) => item.role === role).verdict);
  let status = "PASS";
  let code = "CHAIN_COMPLETE";
  if (verdicts.includes("REJECTED")) status = "REJECTED";
  else if (verdicts.includes("CORRECTION_REQUIRED")) status = "CORRECTION_REQUIRED";
  else if (verdicts.includes("EXPERT_REVIEW")) status = "EXPERT_REVIEW";
  else if (verdicts.includes("HUMAN_APPROVAL_REQUIRED")) status = "HUMAN_APPROVAL_REQUIRED";
  else if (isWeakLocale(locale)) {
    status = "EXPERT_REVIEW";
    code = "WEAK_LOCALE_NO_AUTO_PASS";
  }
  return {
    ...base,
    ok: true,
    status,
    code,
    humanApprovalRequired: status !== "REJECTED",
    reviews: ROLES.map((role) => reviews.find((item) => item.role === role)),
  };
}

function evaluate({
  producerId = "translator_1",
  sourceText = "",
  candidate,
  locale,
  categoryId,
  categoryTerms = [],
  requiredTerms = [],
  backTranslation = null,
  reviewers = DEFAULT_REVIEWERS,
  region = null,
} = {}) {
  if (isRetiredCategory(categoryId)) {
    return {
      ok: true,
      status: "REJECTED",
      code: "RETIRED_EXCLUDED",
      autoPass: false,
      catalogWrite: false,
      humanApprovalRequired: false,
      agentConsensusIsHumanApproval: false,
      scoreIsHumanDecision: false,
    };
  }
  const text = candidate?.text || "";
  const grammarFail = !text || text.trim() === sourceText.trim() || !scriptMatches(locale, text) || !bracketsBalanced(text);
  const regionalFail = regionalConflict(region, text);
  const sourceTokens = new Set(tokens(sourceText));
  const backTokens = tokens(backTranslation?.text);
  const meaningRan = backTranslation?.performed === true && backTokens.length > 0 && backTranslation.provider !== "stub";
  const meaningOverlap = meaningRan && backTokens.some((token) => sourceTokens.has(token));
  const categoryHits = categoryTerms.filter((term) => text.toLowerCase().includes(String(term).toLowerCase()));
  const missingTerms = requiredTerms.filter((term) => !text.toLowerCase().includes(String(term).toLowerCase()));

  const reviews = [
    {
      role: "grammar",
      agentId: reviewers.grammar,
      verdict: grammarFail ? "CORRECTION_REQUIRED" : "PASS",
      method: "DETERMINISTIC_GRAMMAR",
      score: grammarFail ? 25 : 80,
    },
    {
      role: "meaning",
      agentId: reviewers.meaning,
      verdict: !meaningRan ? "HUMAN_APPROVAL_REQUIRED" : meaningOverlap ? "PASS" : "CORRECTION_REQUIRED",
      method: meaningRan ? "BACK_TRANSLATION_OVERLAP" : "MEANING_NOT_COMPARED",
      score: meaningRan && meaningOverlap ? 70 : 0,
    },
    {
      role: "category",
      agentId: reviewers.category,
      verdict: categoryTerms.length === 0 ? "HUMAN_APPROVAL_REQUIRED" : categoryHits.length ? "PASS" : "CORRECTION_REQUIRED",
      method: categoryTerms.length ? "CATEGORY_LEXICON" : "CATEGORY_CONTEXT_NOT_CHECKED",
      score: categoryHits.length ? 75 : 0,
    },
    {
      role: "terminology",
      agentId: reviewers.terminology,
      verdict: requiredTerms.length === 0 ? "HUMAN_APPROVAL_REQUIRED" : missingTerms.length ? "CORRECTION_REQUIRED" : "PASS",
      method: requiredTerms.length ? "TERMINOLOGY_LIST" : "NO_TERMINOLOGY_RULE",
      score: requiredTerms.length && !missingTerms.length ? 85 : 0,
    },
    {
      role: "quality",
      agentId: reviewers.quality,
      verdict: grammarFail || regionalFail ? "CORRECTION_REQUIRED" : "PASS",
      method: regionalFail ? "REGIONAL_VARIANT" : "INDEPENDENT_STRUCTURE",
      score: grammarFail || regionalFail ? 20 : 60,
      region: region || null,
    },
  ];
  const result = chain({ producerId, candidate, locale, reviews });
  const score = Math.round(reviews.reduce((sum, review) => sum + review.score, 0) / reviews.length);
  return { ...result, score, scoreIsHumanDecision: false };
}

function createReviewQueues() {
  const correction = [];
  const expert = [];
  const hold = [];

  function accept(entry) {
    if (!entry || !entry.status) return { ok: false, code: "QUEUE_INPUT_REQUIRED" };
    if (entry.status === "CORRECTION_REQUIRED") correction.push(entry);
    else if (entry.status === "EXPERT_REVIEW") expert.push(entry);
    else if (entry.status === "HUMAN_APPROVAL_REQUIRED" || entry.status === "MODEL_NOT_INSTALLED") hold.push(entry);
    return { ok: true, correction: correction.length, expert: expert.length, hold: hold.length };
  }

  function report(entries = []) {
    const counts = {};
    for (const entry of entries) counts[entry.status] = (counts[entry.status] || 0) + 1;
    return {
      counts,
      correctionQueue: correction.length,
      expertQueue: expert.length,
      holdQueue: hold.length,
      weakLocaleAutoPass: entries.filter((entry) => entry.weakLocale && entry.status === "PASS").length,
      catalogWrite: false,
    };
  }

  return { accept, report, correction, expert, hold };
}

module.exports = {
  chain,
  evaluate,
  createReviewQueues,
  ROLES,
  DEFAULT_REVIEWERS,
  regionalConflict,
};
