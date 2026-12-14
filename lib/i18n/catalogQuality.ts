import { auditLocales } from "./localeAudit";
import { catalogs } from "./translations";
import { glossaryExact } from "./glossary";
import type { BuzzardLocale } from "./types";

const COPYRIGHT_ALLOW = new Set(["All Rechter reservéiert."]);

function flatten(obj: unknown, prefix = ""): Record<string, string> {
  if (!obj || typeof obj !== "object") return {};
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
    const next = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "string") out[next] = value;
    else Object.assign(out, flatten(value, next));
  }
  return out;
}

export function englishFunctionLeak(locale: string, value: string): boolean {
  if (locale === "en" || COPYRIGHT_ALLOW.has(value)) return false;
  return /^All\s+\S/.test(value);
}

const SPELLED_NUMBERS: Record<string, Record<string, string[]>> = {
  fi: { "3": ["kolmella", "kolme", "kolmen", "kolmea"] },
};

export function meaningFlags(german: string, value: string, locale = ""): string[] {
  const flags: string[] = [];
  const placeholders = (text: string) => [...text.matchAll(/\{[a-zA-Z0-9_]+\}/g)].map((match) => match[0]).sort().join();
  if (placeholders(german) !== placeholders(value)) flags.push("placeholder");
  const bare = (text: string) => text.replace(/buzzard24/gi, "Buzzard");
  const lower = value.toLowerCase();
  for (const number of bare(german).match(/\d+/g) || []) {
    if (bare(value).includes(number)) continue;
    const spelled = SPELLED_NUMBERS[locale]?.[number] || [];
    flags.push(spelled.some((word) => lower.includes(word)) ? "number-spelled" : "number");
  }
  if (german.includes("Buzzard24") && !value.includes("Buzzard24")) flags.push("brand");
  else if (/\bBuzzard\b/.test(german) && !value.includes("Buzzard")) flags.push("brand");
  return [...new Set(flags)];
}

export function finnishHintReview() {
  const german = flatten(catalogs.de)["search.megaHint"] || "";
  const candidate = flatten(catalogs.fi)["search.megaHint"] || "";
  return {
    locale: "fi",
    key: "search.megaHint",
    german,
    machineCandidate: candidate,
    sourceMeaning: "Search categories across 3 levels",
    candidateMeaning: "Search categories on three levels",
    digit: "3",
    spelled: "kolmella",
    meaningMatch: german.includes("3") && candidate.toLowerCase().includes("kolmella"),
    humanText: "",
    humanApproved: false,
    reviewStatus: "AWAITING_HUMAN_REVIEW" as const,
    note: "The digit 3 is spelled in Finnish. This record is not a human approval.",
  };
}

export function brokenCharacterCodes(value: string): string[] {
  const codes: string[] = [];
  if (value.includes("\uFFFD")) codes.push("replacement");
  if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(value)) codes.push("control");
  return codes;
}

export function catalogQuality() {
  const audit = auditLocales();
  const rows = audit.rows.map((row) => {
    const values = flatten(catalogs[row.locale as BuzzardLocale]);
    const broken = Object.entries(values)
      .filter(([, value]) => brokenCharacterCodes(value).length > 0)
      .map(([key, value]) => ({ key, codes: brokenCharacterCodes(value) }));
    const wrongLanguage = Object.entries(values)
      .filter(([, value]) => englishFunctionLeak(row.locale, value) && !glossaryExact(value))
      .map(([key]) => key);
    const german = flatten(catalogs.de);
    const meaning = Object.keys(values)
      .filter((key) => row.locale !== "de" && key in german)
      .map((key) => ({ key, flags: meaningFlags(german[key], values[key], row.locale) }))
      .filter((item) => item.flags.length > 0);
    const glossaryMixed = row.mixedLanguageKeys.filter((key) => glossaryExact(values[key] || ""));
    return {
      locale: row.locale,
      missing: row.missingKeys.length,
      empty: row.emptyKeys.length,
      placeholderMismatches: row.placeholderMismatches.length,
      broken: broken.length,
      brokenKeys: broken,
      wrongLanguage: wrongLanguage.length,
      wrongLanguageKeys: wrongLanguage,
      glossaryMixed: glossaryMixed.length,
      meaningFlags: meaning.length,
      meaning,
      humanReviewed: false as const,
    };
  });
  const total = (pick: (row: (typeof rows)[number]) => number) => rows.reduce((sum, row) => sum + pick(row), 0);
  return {
    listed: rows.length,
    missing: total((row) => row.missing),
    empty: total((row) => row.empty),
    placeholderMismatches: total((row) => row.placeholderMismatches),
    broken: total((row) => row.broken),
    wrongLanguage: total((row) => row.wrongLanguage),
    meaningFlags: total((row) => row.meaningFlags),
    humanReviewedStrings: 0,
    machineTranslationAccepted: false as const,
    rows,
  };
}
