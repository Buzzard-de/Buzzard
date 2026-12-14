import fs from "fs";
import path from "path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import NotFound from "../../app/not-found";
import { LocaleProvider } from "./context";
import { catalogQuality, finnishHintReview } from "./catalogQuality";
import { acceptHumanApproval, humanApprovalReport } from "./humanApproval";
import { approvalPackage, humanPrepPackage, localeInventory, malteseReview, sourceDiffReport } from "./localeInventory";
import { GLOSSARY } from "./glossary";

describe("locale inventory", () => {
  it("counts 1908 machine strings as pending and none as verified", () => {
    const inventory = localeInventory();
    expect(inventory.listed).toBe(30);
    expect(inventory.pending).toBe(1908);
    expect(inventory.verified).toBe(0);
    expect(inventory.humanReviewedStrings).toBe(0);
    expect(inventory.machineTranslationAccepted).toBe(false);
    expect(inventory.rows.every((row) => row.humanReviewed === false && row.verified === 0)).toBe(true);
    expect(inventory.rows.every((row) => row.machine.every((item) => item.status === "PENDING_HUMAN" && item.humanReviewed === false))).toBe(true);
    const tr = inventory.rows.find((row) => row.locale === "tr");
    const fr = inventory.rows.find((row) => row.locale === "fr");
    const de = inventory.rows.find((row) => row.locale === "de");
    const en = inventory.rows.find((row) => row.locale === "en");
    expect(tr?.pending).toBe(18);
    expect(fr?.pending).toBe(72);
    expect(de?.pending).toBe(0);
    expect(en?.pending).toBe(0);
    expect(inventory.rows.filter((row) => row.pending === 72)).toHaveLength(26);
    expect(inventory.rows.filter((row) => row.pending === 18)).toHaveLength(2);
    const lb = inventory.rows.find((row) => row.locale === "lb");
    expect(lb?.englishLeaks).toEqual([]);
    const lbValues = Object.fromEntries((lb?.machine || []).map((item) => [item.key, item.value]));
    expect(lbValues["category.allAutomotive"]).toBe("Alleguer d'Autokategorien");
    expect(lbValues["category.filterAll"]).toBe("Alleguer d'Kategorien");
    expect(lbValues["home.allCategoriesCount"]).toBe("Alleguer d'Kategorien ({count})");
    expect(lbValues["home.openCategories"]).toBe("Alleguer d'Kategorien opmaachen");
    expect(lb?.machine.every((item) => item.humanReviewed === false)).toBe(true);
    expect(inventory.rows.find((row) => row.locale === "ar")?.latinLeaks).toEqual([]);
  });

  it("keeps the card brand line as a glossary match and still pending", () => {
    const fr = approvalPackage("fr");
    expect(fr?.humanReviewed).toBe(false);
    expect(fr?.verified).toBe(0);
    expect(fr?.strings.every((item) => item.humanReviewed === false)).toBe(true);
    const brand = localeInventory().rows.find((row) => row.locale === "fr")?.glossaryHits.find((item) => item.value === "Visa, Mastercard, Amex");
    expect(brand?.kind).toBe("payment");
    expect(brand?.humanReviewed).toBe(false);
    expect(fr?.status).toBe("PENDING_HUMAN");
    const quality = catalogQuality();
    expect(quality.missing).toBe(0);
    expect(quality.empty).toBe(0);
    expect(quality.placeholderMismatches).toBe(0);
    expect(quality.broken).toBe(0);
    expect(quality.wrongLanguage).toBe(0);
    expect(quality.humanReviewedStrings).toBe(0);
    expect(quality.rows.find((row) => row.locale === "lb")?.wrongLanguageKeys).toEqual([]);
    const maltese = humanPrepPackage("mt");
    expect(maltese?.pending).toBe(72);
    expect(maltese?.humanApproved).toBe(0);
    expect(maltese?.strings.every((item) => item.humanText === "" && item.machineStatus === "NOT_APPROVED")).toBe(true);
    const review = malteseReview();
    expect(review.humanTranslator).toBe("ABSENT");
    expect(review.ledgerWrite).toBe(false);
    expect(review.humanApproved).toBe(0);
    expect(review.strings).toHaveLength(72);
    expect(review.strings.every((item) => item.humanText === "" && item.reviewStatus === "AWAITING_HUMAN_TRANSLATOR")).toBe(true);
    const malteseMeaning = quality.rows.find((row) => row.locale === "mt");
    expect(malteseMeaning?.meaning.filter((item) => item.flags.includes("placeholder") || item.flags.includes("brand"))).toEqual([]);
    expect(quality.rows.every((row) => row.meaning.every((item) => !item.flags.includes("brand") && !item.flags.includes("placeholder")))).toBe(true);
    expect(quality.rows.find((row) => row.locale === "fi")?.meaning).toEqual([{ key: "search.megaHint", flags: ["number-spelled"] }]);
    const finnish = finnishHintReview();
    expect(finnish.meaningMatch).toBe(true);
    expect(finnish.humanApproved).toBe(false);
    expect(finnish.humanText).toBe("");
    expect(finnish.reviewStatus).toBe("AWAITING_HUMAN_REVIEW");
    expect(GLOSSARY.some((entry) => entry.kind === "logistics" && entry.term === "DHL")).toBe(true);
    expect(acceptHumanApproval({ locale: "mt", key: "header.tagline", origin: "machine", decision: "ONAYLANDI", reviewerId: "reviewer" }).code).toBe("MACHINE_NOT_HUMAN");
    expect(acceptHumanApproval({ locale: "mt", key: "header.tagline", origin: "human", decision: "ONAYLANDI", reviewerId: "quality_1", autoApproved: true }).code).toBe("AUTO_PASS_NOT_HUMAN");
    expect(humanApprovalReport().humanApproved).toBe(0);
  });

  it("reports extra country keys against the German source", () => {
    const diff = sourceDiffReport();
    expect(diff.source).toBe("de");
    expect(diff.unusedI18nCountryKeys.map((row) => row.locale).sort()).toEqual(["ar", "en", "tr"]);
    expect(diff.otherExtraKeys).toEqual([]);
    const page = fs.readFileSync(path.join(process.cwd(), "app/not-found.tsx"), "utf8");
    expect(page).toContain('t("errors.pageTitle")');
    expect(page).not.toContain("Seite nicht gefunden");
    const html = renderToStaticMarkup(React.createElement(LocaleProvider, null, React.createElement(NotFound)));
    expect(html).toContain("Seite nicht gefunden");
    expect(html).toContain("Produkte ansehen");
    expect(html).toContain('href="/products"');
  });

  it("writes approval packages only when the package directory is set", () => {
    const root = process.env.BUZZARD_LOCALE_PACKAGE_DIR;
    if (!root) return;
    fs.mkdirSync(root, { recursive: true });
    const inventory = localeInventory();
    const quality = catalogQuality();
    const summary = inventory.rows.map((row) => ({
      locale: row.locale,
      authored: row.authored,
      pending: row.pending,
      verified: row.verified,
      humanApproved: 0,
      humanReviewed: row.humanReviewed,
      englishLeaks: row.englishLeaks.length,
      latinLeaks: row.latinLeaks.length,
      meaningFlags: quality.rows.find((item) => item.locale === row.locale)?.meaningFlags || 0,
    }));
    fs.writeFileSync(path.join(root, "summary.json"), JSON.stringify({ pending: inventory.pending, verified: 0, humanApproved: 0, humanReviewedStrings: 0, languages: summary }, null, 2));
    const maltese = inventory.rows.find((row) => row.locale === "mt");
    fs.writeFileSync(path.join(root, "mt-review.json"), JSON.stringify({
      locale: "mt",
      humanTranslator: "ABSENT",
      humanApproved: 0,
      pending: maltese?.pending || 0,
      ledgerWrite: false,
      note: "No authorized human translator is present. humanText stays empty.",
      strings: (maltese?.machine || []).map((item) => ({
        key: item.key,
        german: item.german,
        machineCandidate: item.value,
        machineStatus: "NOT_APPROVED",
        humanText: "",
        reviewStatus: "AWAITING_HUMAN_TRANSLATOR",
      })),
    }, null, 2));
    fs.writeFileSync(path.join(root, "source-diff.json"), JSON.stringify(sourceDiffReport(), null, 2));
    for (const row of inventory.rows) {
      fs.writeFileSync(path.join(root, `${row.locale}.json`), JSON.stringify({
        locale: row.locale,
        status: row.pending > 0 ? "PENDING_HUMAN" : "NO_MACHINE_STRINGS",
        humanReviewed: false,
        verified: 0,
        pending: row.pending,
        strings: row.machine,
      }, null, 2));
      fs.writeFileSync(path.join(root, `${row.locale}.prep.json`), JSON.stringify({
        locale: row.locale,
        purpose: row.pending > 0 ? "AWAITING_HUMAN_TRANSLATION" : "NO_MACHINE_STRINGS",
        humanApproved: 0,
        pending: row.pending,
        strings: row.machine.map((item) => ({
          key: item.key,
          german: item.german,
          machineCandidate: item.value,
          machineStatus: "NOT_APPROVED",
          humanText: "",
          readyForHuman: true,
        })),
      }, null, 2));
    }
    fs.writeFileSync(path.join(root, "quality.json"), JSON.stringify(quality, null, 2));
    fs.writeFileSync(path.join(root, "human-approval.json"), JSON.stringify(humanApprovalReport(), null, 2));
    fs.writeFileSync(path.join(root, "fi-hint-review.json"), JSON.stringify(finnishHintReview(), null, 2));
    expect(fs.existsSync(path.join(root, "de.json"))).toBe(true);
  }, 60000);
});
