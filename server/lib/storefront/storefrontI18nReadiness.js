/**
 * Part 18 — Multilingual readiness (architecture check — no invented translations).
 */
const fs = require("fs");
const path = require("path");

const REQUIRED_LOCALES = ["de", "en", "ar"];
const OPTIONAL_LOCALES = ["fr", "tr"];
const PROJECT_ROOT = path.resolve(__dirname, "../../../");

const UI_LOCALES = [
  "de", "en", "tr", "ar", "bg", "bs", "cs", "da", "el", "es", "et", "fi", "fr", "ga", "hr", "hu", "it",
  "lb", "lt", "lv", "mk", "mt", "nl", "no", "pl", "pt", "ro", "sk", "sl", "sq", "sr", "sv", "uk",
];

function localeFileExists(locale) {
  const ts = path.join(PROJECT_ROOT, "lib", "i18n", "locales", `${locale}.ts`);
  const json = path.join(PROJECT_ROOT, "lib", "i18n", "locales", "messages", `${locale}.json`);
  return fs.existsSync(ts) || fs.existsSync(json);
}

function getI18nReadiness() {
  const configured = UI_LOCALES.filter(localeFileExists);
  const requiredPresent = REQUIRED_LOCALES.every((l) => configured.includes(l));
  const frPresent = localeFileExists("fr");

  return {
    configuredLocales: configured,
    requiredLocales: REQUIRED_LOCALES,
    optionalLocales: OPTIONAL_LOCALES,
    frConfigured: frPresent,
    trConfigured: configured.includes("tr"),
    rtlSupport: configured.includes("ar"),
    rtlStylesheet: fs.existsSync(path.join(PROJECT_ROOT, "styles", "rtl.css")),
    translationArchitecture: "lib/i18n/locales/*.ts + lib/i18n/translations.ts",
    autoInventTranslations: false,
    requiredPresent,
    note: frPresent
      ? "FR locale file present"
      : "FR not configured — TR available instead; do not invent FR translations",
  };
}

module.exports = {
  REQUIRED_LOCALES,
  getI18nReadiness,
};
