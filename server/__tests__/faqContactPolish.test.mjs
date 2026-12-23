import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { catalogs, translate } from "../../lib/i18n/translations.ts";
import { SUPPORTED_LOCALES } from "../../lib/i18n/types.ts";
import {
  CONTACT_EMAIL,
  CONTACT_PHONE_DISPLAY,
  CONTACT_PHONE_TEL,
} from "../../lib/site/contact.ts";

const GERMAN_ACCOUNT_A =
  "Buzzard befindet sich derzeit im Katalogmodus. Sie können Produkte und Kategorien ansehen und Artikel für eine Produktanfrage vormerken. Der Online-Kauf und die Zahlungsabwicklung sind noch nicht freigeschaltet. Sobald alle Voraussetzungen erfüllt sind, informieren wir Sie über den Verkaufsstart.";

const TECHNICAL_FAQ =
  /\b(backend|api|admin(?:istrator)?|server|arka uç|واجهة برمجية|لوحة الإدارة)\b/i;

describe("customer-facing FAQ and contact polish", () => {
  it("uses the catalog-mode German FAQ answer and keeps every locale distinct", () => {
    expect(translate("de", "help.accountA")).toBe(GERMAN_ACCOUNT_A);
    expect(translate("de", "help.accountQ")).toBe("Was kann ich im Katalogmodus tun?");

    const answers = new Set();
    const questions = new Set();
    for (const locale of SUPPORTED_LOCALES) {
      const question = translate(locale, "help.accountQ");
      const answer = translate(locale, "help.accountA");
      expect(question.trim(), `${locale} accountQ`).not.toBe("");
      expect(answer.trim(), `${locale} accountA`).not.toBe("");
      expect(question, `${locale} accountQ`).not.toMatch(TECHNICAL_FAQ);
      expect(answer, `${locale} accountA`).not.toMatch(TECHNICAL_FAQ);
      expect(answer, `${locale} accountA`).not.toMatch(/UNKNOWN/);
      if (locale !== "de") {
        expect(answer, `${locale} must not reuse German`).not.toBe(GERMAN_ACCOUNT_A);
      }
      if (locale !== "en") {
        expect(answer, `${locale} must not reuse English`).not.toBe(translate("en", "help.accountA"));
      }
      answers.add(answer);
      questions.add(question);
    }
    expect(answers.size).toBe(SUPPORTED_LOCALES.length);
    expect(questions.size).toBe(SUPPORTED_LOCALES.length);
    expect(Object.keys(catalogs).sort()).toEqual([...SUPPORTED_LOCALES].sort());
  });

  it("keeps published phone and email aligned with the contact source", () => {
    expect(CONTACT_EMAIL).toBe("info@buzzard24.de");
    expect(CONTACT_PHONE_DISPLAY).toBe("+49 151 26219394");
    expect(CONTACT_PHONE_TEL).toBe("+4915126219394");

    const contactSource = readFileSync("lib/site/contact.ts", "utf8");
    const envExample = readFileSync(".env.example", "utf8");
    const pagesDeploy = readFileSync(".github/workflows/deploy-pages.yml", "utf8");
    const helpPage = readFileSync("components/help/HelpPage.tsx", "utf8");
    const contactPage = readFileSync("components/contact/ContactPage.tsx", "utf8");
    const impressum = readFileSync("app/impressum/page.tsx", "utf8");

    expect(contactSource).toContain("info@buzzard24.de");
    expect(contactSource).toContain("+49 151 26219394");
    expect(envExample).toContain("NEXT_PUBLIC_CONTACT_EMAIL=info@buzzard24.de");
    expect(envExample).toContain("NEXT_PUBLIC_CONTACT_PHONE_DISPLAY=+49 151 26219394");
    expect(pagesDeploy).toContain("NEXT_PUBLIC_CONTACT_EMAIL: info@buzzard24.de");
    expect(pagesDeploy).toContain('NEXT_PUBLIC_CONTACT_PHONE_DISPLAY: "+49 151 26219394"');

    for (const source of [helpPage, contactPage, impressum]) {
      expect(source).toContain("CONTACT_EMAIL");
      expect(source).toContain("CONTACT_PHONE_DISPLAY");
      expect(source).not.toContain("service@buzzard24.de");
    }
    expect(helpPage).not.toMatch(/>\s*UNKNOWN\s*</);
    expect(readFileSync("app/kontakt/page.tsx", "utf8")).toContain("ContactPage");
  });

  it("keeps sales locked and the contact route reachable", () => {
    const render = readFileSync("render.yaml", "utf8");
    expect(render).toMatch(/BUZZARD_SALES_ENABLED\n\s+value: "0"/);
    const redirects = JSON.parse(readFileSync("data/buzzard_redirects.json", "utf8"));
    expect(redirects.some((rule) => rule.from === "/kontakt/" && rule.to === "/impressum/")).toBe(false);
    expect(redirects).toEqual(
      expect.arrayContaining([expect.objectContaining({ from: "/kontakt.html", to: "/kontakt/" })])
    );
    expect(readFileSync("public/_redirects", "utf8")).not.toMatch(/^\/kontakt \/impressum\//m);
    expect(readFileSync("app/sitemap.ts", "utf8")).toContain('"/kontakt/"');
  });
});
