"use strict";

const { BASE_LOCALES } = require("../contract");
const { createLanguageRegistry } = require("../translation/languages");

function checkLocaleSlots(slots = {}) {
  const registry = createLanguageRegistry();
  const checked = {};
  for (const locale of BASE_LOCALES) {
    const text = String(slots[locale] || "").trim();
    if (!text) {
      checked[locale] = { present: false, passed: false, autoPass: false, weak: registry.get(locale)?.weak === true };
      continue;
    }
    const result = registry.inspect(locale, { text });
    checked[locale] = {
      present: true,
      passed: result.passed === true,
      autoPass: result.weak ? false : result.code === "LOCALE_CHECK_PASSED",
      weak: result.weak === true,
      code: result.code,
    };
  }
  return {
    ok: checked.de?.passed === true && checked.en?.passed === true && checked.tr?.passed === true && checked.ar?.passed === true,
    code: "LOCALE_SLOTS_CHECKED",
    localeCount: BASE_LOCALES.length,
    targetCount: registry.targetCount(),
    rtl: ["ar"],
    slots: checked,
    catalogWrite: false,
    c01Write: false,
  };
}

module.exports = { checkLocaleSlots };
