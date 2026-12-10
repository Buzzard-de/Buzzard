"use strict";

const { BASE_LOCALES, isWeakLocale } = require("../contract");
const { guardApprovedTranslation } = require("../armies/campaign");
const { scriptOf } = require("../armies/continue");

const LOCAL_DRAFTS = Object.freeze({
  el: Object.freeze({
    Ölfilter: "Φίλτρο λαδιού",
    "Oil filter": "Φίλτρο λαδιού",
  }),
});

function grammarTeam(locale, text, rtl) {
  if (!String(text || "").trim()) return { team: "grammar", code: "TRANSLATION_MISSING" };
  return { team: "grammar", code: scriptOf(locale, text, rtl).code };
}

function meaningTeam() {
  return { team: "meaning", code: "MODEL_NOT_INSTALLED", approved: false };
}

function localTeam(locale, slot) {
  if (isWeakLocale(locale) && slot.autoPass === true) return { team: "local", code: "WEAK_LOCALE_NO_AUTO_PASS" };
  return { team: "local", code: "LOCAL_HELD" };
}

function categoryTeam(approved, text, patch) {
  const lock = guardApprovedTranslation(
    { status: approved ? "ONAYLANDI" : "BEKLEMEDE", text: text || "" },
    patch || {}
  );
  return { team: "category", code: lock.code, applied: lock.applied === true };
}

function qualityTeam(parts) {
  if (parts.meaning === "MODEL_NOT_INSTALLED") return { team: "quality", code: "MEANING_UNVERIFIED", approved: false };
  return { team: "quality", code: "DRAFT", approved: false };
}

function greekDraft(source) {
  const text = LOCAL_DRAFTS.el[source];
  if (!text) return { ok: false, code: "GREEK_DRAFT_UNAVAILABLE", approved: false, catalogWrite: false };
  return { ok: true, code: "GREEK_DRAFT", text, status: "DRAFT", approved: false, downloaded: false, catalogWrite: false, c01Write: false };
}

function reviewLocaleBoard(slots = {}) {
  const findings = BASE_LOCALES.map((locale) => {
    const slot = slots[locale] || {};
    const approved = slot.status === "ONAYLANDI" || slot.decision === "ONAYLANDI";
    const text = String(slot.text || "");
    const category = categoryTeam(approved, text, slot.patch);
    if (approved) {
      return {
        locale,
        grammar: "APPROVED_UNCHANGED",
        meaning: "NOT_RECHECKED",
        local: isWeakLocale(locale) ? "WEAK_HELD" : "APPROVED_UNCHANGED",
        category: category.code,
        quality: "HUMAN_RECORD",
        draft: null,
        approved: true,
        autoApproved: false,
        applied: false,
      };
    }
    const grammar = grammarTeam(locale, text, slot.rtl);
    const meaning = meaningTeam();
    const local = localTeam(locale, slot);
    const quality = qualityTeam({ meaning: meaning.code });
    const draft = locale === "el" && grammar.code === "GREEK_SCRIPT_REQUIRED" ? greekDraft(slot.source || text) : null;
    return {
      locale,
      grammar: grammar.code,
      meaning: meaning.code,
      local: local.code,
      category: category.code,
      quality: quality.code,
      draft,
      approved: false,
      autoApproved: false,
      applied: false,
    };
  });
  return {
    ok: findings.length === BASE_LOCALES.length && findings.every((item) => item.applied === false && item.autoApproved === false),
    code: "LOCALE_BOARD",
    locales: findings.length,
    findings,
    gaps: findings.filter((item) => item.grammar === "TRANSLATION_MISSING" || item.grammar.endsWith("_REQUIRED") || item.grammar === "SCRIPT_OWNERSHIP"),
    model: "MODEL_NOT_INSTALLED",
    catalogWrite: false,
    c01Write: false,
  };
}

module.exports = { reviewLocaleBoard, grammarTeam, meaningTeam, localTeam, categoryTeam, qualityTeam, greekDraft };
