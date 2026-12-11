"use strict";

const { BASE_LOCALES, WEAK_LOCALES, isWeakLocale } = require("../contract");
const { regionalConflict } = require("./quality");
const { scriptOf } = require("../armies/continue");

const REGIONS = {
  es: [
    { id: "es-ES", name: "Spain" },
    { id: "es-MX", name: "Mexico" },
    { id: "es-AR", name: "Argentina" },
  ],
  pt: [
    { id: "pt-PT", name: "Portugal" },
    { id: "pt-BR", name: "Brazil" },
  ],
  ar: [
    { id: "ar-MSA", name: "Modern Standard Arabic" },
    { id: "ar-EG", name: "Egypt" },
    { id: "ar-MA", name: "Maghreb" },
  ],
};

function profileFor(id) {
  return {
    id,
    source: id === "de",
    weak: isWeakLocale(id),
    regions: REGIONS[id] ? REGIONS[id].map((region) => ({ ...region })) : [],
    grammarRef: `profile:${id}:grammar`,
    terminologyRef: `profile:${id}:terminology`,
    cultureRef: `profile:${id}:culture`,
    qualityRef: `profile:${id}:quality`,
    auditRef: `profile:${id}:audit`,
    rulesState: "RULES_ACTIVE",
    autoPass: isWeakLocale(id) ? false : null,
  };
}

function createLanguageRegistry() {
  const languages = new Map(BASE_LOCALES.map((id) => [id, profileFor(id)]));

  function add(profile) {
    if (!profile || !profile.id) return { ok: false, code: "LANGUAGE_ID_REQUIRED" };
    if (languages.has(profile.id)) return { ok: false, code: "LANGUAGE_EXISTS" };
    const stored = {
      ...profileFor(profile.id),
      ...profile,
      regions: profile.regions || [],
      rulesState: profile.rules ? "RULES_SUPPLIED" : "PROFILE_ONLY",
      autoPass: isWeakLocale(profile.id) ? false : profile.autoPass ?? null,
    };
    languages.set(profile.id, stored);
    return { ok: true, language: stored };
  }

  function addRegion(locale, region) {
    const language = languages.get(locale);
    if (!language) return { ok: false, code: "UNKNOWN_LANGUAGE" };
    if (!region?.id) return { ok: false, code: "REGION_ID_REQUIRED" };
    if (language.regions.some((item) => item.id === region.id)) return { ok: false, code: "REGION_EXISTS" };
    language.regions.push({ id: region.id, name: region.name || region.id });
    return { ok: true, language };
  }

  function inspect(locale, { text = "", region = null, rtl = undefined } = {}) {
    const language = languages.get(locale);
    if (!language) return { ok: false, code: "UNKNOWN_LANGUAGE", autoPass: false };
    if (region && !language.regions.some((item) => item.id === region)) {
      return { ok: false, code: "REGION_MISMATCH", autoPass: false, weak: language.weak };
    }
    const script = scriptOf(locale, text, rtl);
    const regional = Boolean(region && regionalConflict(region, text));
    const passed = script.ok === true && !regional;
    return {
      ok: true,
      code: language.weak ? "WEAK_LOCALE_NO_AUTO_PASS" : passed ? "LOCALE_CHECK_PASSED" : "LOCALE_CHECK_FAILED",
      passed,
      scriptCode: script.code,
      autoPass: false,
      weak: language.weak,
      region: region || null,
    };
  }

  function list() {
    return [...languages.values()];
  }

  function get(id) {
    return languages.get(id) || null;
  }

  return {
    add,
    addRegion,
    inspect,
    list,
    get,
    targetCount: () => list().filter((language) => !language.source).length,
    weakLocales: () => WEAK_LOCALES.slice(),
  };
}

module.exports = { createLanguageRegistry };
