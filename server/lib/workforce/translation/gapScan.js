"use strict";

const { BASE_LOCALES, isWeakLocale } = require("../contract");
const { guardApprovedTranslation } = require("../armies/campaign");
const { scriptOf } = require("../armies/continue");

function scanTranslationGaps(slots = {}, limit = 3) {
  const gaps = [];
  for (const locale of BASE_LOCALES) {
    if (locale === "de") continue;
    const slot = slots[locale] || {};
    if (slot.status === "ONAYLANDI" || slot.decision === "ONAYLANDI") continue;
    if (!String(slot.text || "").trim()) {
      gaps.push({ locale, code: "TRANSLATION_MISSING", acceptance: `${locale} has a draft that does not rewrite an approved row`, catalogWrite: false });
    } else if (isWeakLocale(locale)) {
      gaps.push({ locale, code: "WEAK_LOCALE_REVIEW", acceptance: `${locale} stays out of auto-approval`, autoPass: false, catalogWrite: false });
    }
    if (gaps.length >= limit) break;
  }
  return { ok: true, code: gaps.length ? "TRANSLATION_GAPS" : "TRANSLATION_SCAN_IDLE", created: gaps, catalogWrite: false, c01Write: false };
}

function auditLocaleScripts(slots = {}, limit = 3) {
  const findings = [];
  const created = [];
  for (const locale of BASE_LOCALES) {
    const slot = slots[locale] || {};
    const text = String(slot.text || "");
    const approved = slot.status === "ONAYLANDI" || slot.decision === "ONAYLANDI";
    if (approved) {
      findings.push({ locale, code: "APPROVED_UNCHANGED", applied: false, text, catalogWrite: false, c01Write: false });
      continue;
    }
    if (!text.trim()) {
      if (locale === "de") continue;
      const gap = { locale, code: "TRANSLATION_MISSING", acceptance: `${locale} draft uses only its own script`, catalogWrite: false, c01Write: false };
      findings.push(gap);
      if (created.length < limit) created.push(gap);
      continue;
    }
    const script = scriptOf(locale, text, slot.rtl);
    if (!script.ok) {
      const gap = { locale, code: script.code, applied: false, text, autoPass: false, catalogWrite: false, c01Write: false };
      findings.push(gap);
      if (created.length < limit) created.push(gap);
      continue;
    }
    if (isWeakLocale(locale) && slot.autoPass === true) {
      findings.push({ locale, code: "WEAK_LOCALE_NO_AUTO_PASS", applied: false, autoPass: false, catalogWrite: false, c01Write: false });
      continue;
    }
    findings.push({ locale, code: "SCRIPT_OK", applied: false, catalogWrite: false, c01Write: false });
  }
  return {
    ok: findings.every((item) => item.applied !== true && item.catalogWrite !== true && item.c01Write !== true),
    code: created.length ? "TRANSLATION_GAPS" : "TRANSLATION_SCAN_IDLE",
    findings,
    created,
    localeCount: BASE_LOCALES.length,
    catalogWrite: false,
    c01Write: false,
  };
}

function protectApprovedBatch(records = []) {
  const results = records.map((record) => guardApprovedTranslation(record, record.patch || {}));
  return {
    ok: results.every((item) => item.applied !== true && item.catalogWrite !== true),
    code: results.some((item) => item.code === "APPROVED_LOCKED") ? "APPROVED_LOCKED" : "TRANSLATION_GUARD_PASS",
    results,
    catalogWrite: false,
    c01Write: false,
  };
}

module.exports = { scanTranslationGaps, protectApprovedBatch, auditLocaleScripts };
