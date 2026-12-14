"use strict";

/**
 * Buzzard workforce contract.
 * File ownership: this directory only.
 * catalog-locale.json and C-01 records are outside this contract and stay unchanged.
 */

const QUALITY_STATUSES = Object.freeze([
  "PASS",
  "CORRECTION_REQUIRED",
  "EXPERT_REVIEW",
  "HUMAN_APPROVAL_REQUIRED",
  "REJECTED",
]);

const HUMAN_DECISIONS = Object.freeze([
  "ONAYLANDI",
  "RED",
  "BEKLEMEDE",
  "DUZELTME",
  "UZMAN",
]);

const WEAK_LOCALES = Object.freeze(["lb", "ga", "mt", "eu"]);

const RETIRED_SHOP_IDS = Object.freeze(["cat-25", "cat-43", "cat-46"]);

const FORBIDDEN_GRANTS = Object.freeze([
  "catalog.write",
  "commercial.execute",
  "agent.elevate",
  "sales.start",
]);

const BASE_LOCALES = Object.freeze([
  "de", "en", "tr", "ar", "fr", "nl", "bg", "hr", "el", "cs", "da", "et", "fi",
  "hu", "it", "lv", "lt", "lb", "mt", "pl", "pt", "ro", "sk", "sl", "es", "ca",
  "eu", "gl", "sv", "ga",
]);

const CONTRACT = Object.freeze({
  version: "1.0.0",
  sourceLocale: "de",
  targetLocaleCount: 29,
  qualityStatuses: QUALITY_STATUSES,
  humanDecisions: HUMAN_DECISIONS,
  weakLocales: WEAK_LOCALES,
  retiredShopIds: RETIRED_SHOP_IDS,
  forbiddenGrants: FORBIDDEN_GRANTS,
  baseLocales: BASE_LOCALES,
  catalogWriteArmed: false,
  commercialExecution: "BLOCKED",
  stubSuccessForbidden: true,
  agentConsensusIsNotHumanApproval: true,
});

function isRetiredCategory(categoryId) {
  const id = String(categoryId || "");
  return RETIRED_SHOP_IDS.some((shop) => id === shop || id.startsWith(`${shop}-`));
}

function isWeakLocale(locale) {
  return WEAK_LOCALES.includes(String(locale || ""));
}

module.exports = {
  CONTRACT,
  QUALITY_STATUSES,
  HUMAN_DECISIONS,
  WEAK_LOCALES,
  RETIRED_SHOP_IDS,
  FORBIDDEN_GRANTS,
  BASE_LOCALES,
  isRetiredCategory,
  isWeakLocale,
};
