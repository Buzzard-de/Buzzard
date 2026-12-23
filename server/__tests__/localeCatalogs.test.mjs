import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const { renderTemplate } = require("../../server/lib/notificationEngine.js");
const chatLocales = require("../../server/lib/ai-chat-locale-responses.json");
import { catalogs, translate } from "../../lib/i18n/translations.ts";
import { RTL_LOCALES, SUPPORTED_LOCALES } from "../../lib/i18n/types.ts";
import { getIntlLocale } from "../../lib/i18n/format.ts";
import { EMAIL_TEMPLATE_KEYS, getEmailTemplate } from "../../lib/email/templates.ts";
import { languageCodeFromTag } from "../../lib/i18n/detect.ts";

function leafMap(tree, prefix = "", out = new Map()) {
  for (const [key, value] of Object.entries(tree)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "string") out.set(path, value);
    else leafMap(value, path, out);
  }
  return out;
}

function placeholders(value) {
  return [...String(value).matchAll(/\{[a-zA-Z0-9_]+\}/g)].map((match) => match[0]).sort().join(",");
}

describe("33 UI language catalogs", () => {
  const english = leafMap(catalogs.en);

  it("covers exactly 33 languages and keeps Arabic as the only RTL locale", () => {
    expect(SUPPORTED_LOCALES).toHaveLength(33);
    expect(new Set(SUPPORTED_LOCALES).size).toBe(33);
    expect(RTL_LOCALES).toEqual(["ar"]);
    expect(Object.keys(catalogs).sort()).toEqual([...SUPPORTED_LOCALES].sort());
  });

  it("matches English keys, placeholders, and does not show raw keys", () => {
    for (const locale of SUPPORTED_LOCALES) {
      const own = leafMap(catalogs[locale]);
      const missing = [...english.keys()].filter((key) => !own.has(key));
      const extra = [...own.keys()].filter((key) => !english.has(key));
      expect(missing, `${locale} missing`).toEqual([]);
      expect(extra, `${locale} extra`).toEqual([]);
      let copied = 0;
      for (const [key, source] of english) {
        const value = own.get(key);
        expect(value.trim(), `${locale} ${key}`).not.toBe("");
        expect(value, `${locale} ${key}`).not.toBe(key);
        if (source !== value) {
          expect(value, `${locale} ${key}`).not.toBe(key.split(".").pop());
        }
        expect(placeholders(value), `${locale} ${key}`).toBe(placeholders(source));
        expect(translate(locale, key), `${locale} ${key}`).toBe(value);
        if (locale !== "en" && value === source && /[A-Za-z]{5,}/.test(source)) copied += 1;
      }
      if (locale !== "en") expect(copied, `${locale} copied English sentences`).toBeLessThan(40);
    }
  });

  it("does not copy a whole catalog from another language or mark reviews accepted", () => {
    const serialized = SUPPORTED_LOCALES.map((locale) => JSON.stringify(catalogs[locale]));
    expect(new Set(serialized).size).toBe(SUPPORTED_LOCALES.length);
    const files = SUPPORTED_LOCALES.filter((locale) => !["de", "en", "tr", "ar"].includes(locale));
    for (const locale of files) {
      const text = readFileSync(`lib/i18n/locales/messages/${locale}.json`, "utf8");
      expect(text).not.toContain("ACCEPTED");
    }
    expect(translate("fr", "missing.key")).toBe("…");
    expect(translate("fr", "missing.key")).not.toBe("missing.key");
  });

  it("keeps email templates in each language with the same placeholders", () => {
    const reference = Object.fromEntries(
      EMAIL_TEMPLATE_KEYS.map((key) => [key, getEmailTemplate(key, "en")])
    );
    for (const locale of SUPPORTED_LOCALES) {
      for (const key of EMAIL_TEMPLATE_KEYS) {
        const template = getEmailTemplate(key, locale);
        expect(template.subject.trim()).not.toBe("");
        expect(template.body.trim()).not.toBe("");
        expect(placeholders(template.subject)).toBe(placeholders(reference[key].subject));
        expect(placeholders(template.body)).toBe(placeholders(reference[key].body));
        if (locale !== "en") {
          expect(template.subject).not.toBe(reference[key].subject);
        }
      }
    }
    expect(getEmailTemplate("order_confirmation", "fr").subject).not.toBe(
      getEmailTemplate("order_confirmation", "de").subject
    );
    const frenchOrder = renderTemplate("new_order", "fr", { orderNumber: "BZ-1" });
    expect(frenchOrder.subject).toContain("BZ-1");
    expect(frenchOrder.subject).not.toContain("Bestellbestätigung");
    expect(chatLocales.fr.greeting.startsWith("Bonjour")).toBe(true);
    expect(chatLocales.fr.greeting).not.toContain("Hallo");
    for (const locale of SUPPORTED_LOCALES) {
      if (["de", "en", "tr", "ar"].includes(locale)) continue;
      expect(chatLocales[locale].greeting.trim()).not.toBe("");
      expect(chatLocales[locale].status.paid.trim()).not.toBe("");
      const note = renderTemplate("new_order", locale, { orderNumber: "BZ-1" });
      expect(note.subject).not.toBe("…");
      expect(note.subject).not.toContain("Bestellbestätigung");
    }
  });

  it("maps browser tags and Intl locales without treating Norwegian Bokmål as English", () => {
    expect(languageCodeFromTag("nb-NO")).toBe("no");
    expect(languageCodeFromTag("nn")).toBe("no");
    expect(getIntlLocale("no")).toBe("nb-NO");
    expect(getIntlLocale("ar")).toBe("ar-AE");
    expect(getIntlLocale("uk")).toBe("uk-UA");
    expect(formatSample("fr")).not.toBe(formatSample("de"));
  });
});

function formatSample(locale) {
  return getIntlLocale(locale);
}
