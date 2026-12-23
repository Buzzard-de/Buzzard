import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import { catalogs, translate } from "../../lib/i18n/translations.ts";
import { localizePath, stripLocalePrefix } from "../../lib/i18n/routing.ts";
import { SUPPORTED_LOCALES } from "../../lib/i18n/types.ts";
import { CONTACT_EMAIL } from "../../lib/site/contact.ts";
import { getMarketTaxQuote } from "../../lib/market/tax.ts";
import { getRegionalVatStatus } from "../../lib/market/regionalVat.ts";
import {
  getMarketOfficialLanguages,
  isOfficialLanguageSelectable,
  listMultilingualMarketStatus,
} from "../../lib/market/officialLanguages.ts";

const require = createRequire(import.meta.url);
const { CONTACT_EMAIL: SERVER_CONTACT_EMAIL, getPublicContact } = require("../lib/siteContact.js");
const phone = require("../lib/phoneAssistantService.js");
const competitor = require("../lib/commerce/competitorPriceNotes.js");
const orchestrator = require("../lib/orchestratorBridge.js");
const gates = require("../lib/commerce/eu27ReadinessGates.js");

describe("AB-27 final software gaps", () => {
  it("keeps FAQ and contact copy distinct in every storefront locale", () => {
    const answers = new Set();
    for (const locale of SUPPORTED_LOCALES) {
      const answer = translate(locale, "help.accountA");
      const contact = translate(locale, "help.contact");
      expect(answer.trim(), `${locale} FAQ`).not.toBe("");
      expect(contact.trim(), `${locale} contact`).not.toBe("");
      expect(answer).not.toMatch(/UNKNOWN/);
      answers.add(answer);
    }
    expect(answers.size).toBe(SUPPORTED_LOCALES.length);
    expect(Object.keys(catalogs).sort()).toEqual([...SUPPORTED_LOCALES].sort());
  });

  it("uses one approved contact source across chat, phone, FAQ, impressum and kontakt", () => {
    expect(CONTACT_EMAIL).toBe("info@buzzard24.de");
    expect(SERVER_CONTACT_EMAIL).toBe(CONTACT_EMAIL);
    expect(getPublicContact().verifiedMailbox).toBe(false);
    expect(getPublicContact().verifiedPhoneReachability).toBe(false);
    expect(phone.routeToHumanSupport("de").contact).toBe(CONTACT_EMAIL);
    expect(phone.routeToHumanSupport("de").verifiedPhoneReachability).toBe(false);
    expect(phone.routeToHumanSupport("de").message).toContain(CONTACT_EMAIL);
    expect(phone.routeToHumanSupport("de").message).not.toMatch(/Geschäftszeiten|business hours/i);

    const sources = [
      "server/lib/aiChatService.js",
      "server/lib/ai-chat-locale-responses.json",
      "server/lib/phoneAssistantService.js",
      "components/help/HelpPage.tsx",
      "components/contact/ContactPage.tsx",
      "app/impressum/page.tsx",
      "render.yaml",
    ];
    for (const file of sources) {
      const text = readFileSync(file, "utf8");
      if (file === "server/lib/aiChatService.js") {
        expect(text, file).toContain('replaceAll("service@buzzard24.de", CONTACT_EMAIL)');
        expect(text.replaceAll('replaceAll("service@buzzard24.de", CONTACT_EMAIL)', ""), file).not.toContain(
          "service@buzzard24.de"
        );
        continue;
      }
      expect(text, file).not.toContain("service@buzzard24.de");
    }
    expect(readFileSync("render.yaml", "utf8")).toContain('CONTACT_PHONE');
    expect(readFileSync("render.yaml", "utf8")).toContain("+4915126219394");
    expect(readFileSync("app/impressum/page.tsx", "utf8")).not.toMatch(/UNKNOWN/);
    expect(readFileSync("app/impressum/page.tsx", "utf8")).toContain("wird nach Vergabe hier veröffentlicht");
    expect(readFileSync("app/impressum/page.tsx", "utf8")).toContain("wird nach Eintragung hier veröffentlicht");
  });

  it("maps locale URLs and keeps German unprefixed", () => {
    expect(localizePath("/hilfe/", "en")).toBe("/en/hilfe/");
    expect(localizePath("/kontakt/", "ar")).toBe("/ar/kontakt/");
    expect(localizePath("/hilfe/", "de")).toBe("/hilfe/");
    expect(stripLocalePrefix("/en/hilfe/")).toEqual({ locale: "en", path: "/hilfe/" });
    expect(existsSync("app/[locale]/hilfe/page.tsx")).toBe(true);
    expect(existsSync("app/[locale]/kontakt/page.tsx")).toBe(true);
    expect(existsSync("app/[locale]/impressum/page.tsx")).toBe(true);
    expect(readFileSync("components/LanguageSelector.tsx", "utf8")).toContain("localizePath");
    expect(readFileSync("app/[locale]/page.tsx", "utf8")).toContain("HomePageContent");
    expect(readFileSync("app/[locale]/page.tsx", "utf8")).not.toContain("router.replace(\"/\")");
    expect(readFileSync("lib/i18n/context.tsx", "utf8")).toContain("localeFromPathname");
    expect(readFileSync("lib/market/context.tsx", "utf8")).not.toContain("setLocale(");
  });

  it("records P2 official languages, competitor UNKNOWN notes, regional VAT close, and orchestrator close", async () => {
    expect(getMarketOfficialLanguages("BE")).toEqual(["nl", "fr", "de"]);
    expect(getMarketOfficialLanguages("FI")).toEqual(["fi", "sv"]);
    expect(getMarketOfficialLanguages("CY")).toEqual(["el", "tr"]);
    expect(getMarketOfficialLanguages("LU")).toEqual(["lb", "fr", "de"]);
    expect(isOfficialLanguageSelectable("BE", "fr")).toBe(true);
    expect(isOfficialLanguageSelectable("FI", "sv")).toBe(true);
    expect(listMultilingualMarketStatus().every((row) => row.missingLocales.length === 0)).toBe(true);

    const notes = competitor.listEu27CompetitorPriceNotes("CAK10690");
    expect(notes).toHaveLength(27);
    expect(notes.every((row) => row.price === "UNKNOWN" && row.sourced === false && row.invented === false)).toBe(true);

    expect(getRegionalVatStatus("ES", "35001")).toMatchObject({
      regional: true,
      region: "Canary Islands",
      rate: "UNKNOWN",
      saleAllowed: false,
      chargeable: false,
    });
    expect(getRegionalVatStatus("PT", "9500-001")).toMatchObject({
      regional: true,
      region: "Azores",
      saleAllowed: false,
    });
    expect(getMarketTaxQuote("ES", "35001")).toMatchObject({
      blocked: true,
      chargeable: false,
      legalApproval: false,
      code: "regional_vat_unapproved",
    });
    expect(getMarketTaxQuote("RO").chargeable).toBe(false);

    const previous = process.env.BUZZARD_ORCHESTRATOR_URL;
    delete process.env.BUZZARD_ORCHESTRATOR_URL;
    const closed = await orchestrator.getOrchestratorStatus();
    expect(closed).toMatchObject({
      configured: false,
      consciouslyClosed: true,
      salesDecision: false,
    });
    if (previous === undefined) delete process.env.BUZZARD_ORCHESTRATOR_URL;
    else process.env.BUZZARD_ORCHESTRATOR_URL = previous;

    expect(gates.getSupportLanguageStatus().missingOfficialLocales).toEqual([]);
    expect(readFileSync("render.yaml", "utf8")).toMatch(/BUZZARD_SALES_ENABLED\n\s+value: "0"/);
  });
});
