import { auditLocales } from "./localeAudit";
import { catalogs } from "./translations";
import { glossaryExact, unexpectedLatinTokens } from "./glossary";
import { englishFunctionLeak } from "./catalogQuality";
import type { BuzzardLocale } from "./types";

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

export function localeInventory() {
  const audit = auditLocales();
  const german = flatten(catalogs.de);
  const rows = audit.rows.map((row) => {
    const values = flatten(catalogs[row.locale as BuzzardLocale]);
    const machine = row.machineGeneratedKeys.map((key) => {
      const value = values[key] || "";
      const glossary = glossaryExact(value);
      return {
        key,
        german: german[key] || "",
        value,
        origin: "machine" as const,
        status: "PENDING_HUMAN" as const,
        verified: false as const,
        humanReviewed: false as const,
        glossaryExact: Boolean(glossary),
        glossaryKind: glossary?.kind || null,
        englishLeak: englishFunctionLeak(row.locale, value),
      };
    });
    const glossaryHits = Object.entries(values)
      .filter(([, value]) => glossaryExact(value))
      .map(([key, value]) => ({ key, value, kind: glossaryExact(value)?.kind || null, humanReviewed: false as const }));
    const latinLeaks = Object.entries(values)
      .filter(([, value]) => row.locale === "ar" && unexpectedLatinTokens(value).length > 0)
      .map(([key, value]) => ({ key, tokens: unexpectedLatinTokens(value), value }));
    return {
      locale: row.locale,
      authored: row.nativeKeys.length,
      pending: machine.length,
      verified: 0,
      humanReviewed: false as const,
      complete: false as const,
      machine,
      extraKeys: row.extraKeys,
      englishLeaks: machine.filter((item) => item.englishLeak).map((item) => item.key),
      latinLeaks,
      glossaryHits,
      glossaryExact: machine.filter((item) => item.glossaryExact).length,
    };
  });
  return {
    listed: rows.length,
    pending: rows.reduce((sum, row) => sum + row.pending, 0),
    verified: 0,
    humanReviewedStrings: 0,
    machineTranslationAccepted: false as const,
    rows,
  };
}

export function sourceDiffReport() {
  const inventory = localeInventory();
  return {
    source: "de",
    countryNamesLiveIn: "lib/market/country-names.json",
    unusedI18nCountryKeys: inventory.rows
      .filter((row) => row.extraKeys.some((key) => key.startsWith("country.")))
      .map((row) => ({ locale: row.locale, keys: row.extraKeys.filter((key) => key.startsWith("country.")) })),
    otherExtraKeys: inventory.rows
      .filter((row) => row.extraKeys.some((key) => !key.startsWith("country.")))
      .map((row) => ({ locale: row.locale, keys: row.extraKeys.filter((key) => !key.startsWith("country.")) })),
    note: "CountrySelector reads lib/market/country-names.json. The remaining extra keys are country.* on en, tr and ar. They are not the selector source. errors.* now match the German source, and the 404 page reads those keys.",
  };
}

export function malteseReview() {
  const pack = humanPrepPackage("mt");
  return {
    locale: "mt",
    humanTranslator: "ABSENT" as const,
    humanApproved: 0,
    pending: pack?.pending || 0,
    ledgerWrite: false as const,
    note: "No authorized human translator is present. humanText stays empty. Machine candidates are not a human translation.",
    strings: (pack?.strings || []).map((item) => ({
      ...item,
      humanText: "",
      reviewStatus: "AWAITING_HUMAN_TRANSLATOR" as const,
    })),
  };
}

export function humanPrepPackage(locale: string) {
  const pack = approvalPackage(locale);
  if (!pack) return null;
  return {
    locale: pack.locale,
    purpose: pack.pending > 0 ? "AWAITING_HUMAN_TRANSLATION" : "NO_MACHINE_STRINGS",
    humanApproved: 0,
    pending: pack.pending,
    note: "humanText is empty. The machine candidate is not an approved translation.",
    strings: pack.strings.map((item) => ({
      key: item.key,
      german: item.german,
      machineCandidate: item.value,
      machineStatus: "NOT_APPROVED" as const,
      humanText: "",
      readyForHuman: true,
    })),
  };
}

export function approvalPackage(locale: string) {
  const inventory = localeInventory();
  const row = inventory.rows.find((item) => item.locale === locale);
  if (!row) return null;
  return {
    locale: row.locale,
    status: row.pending > 0 ? "PENDING_HUMAN" : "NO_MACHINE_STRINGS",
    humanReviewed: false,
    verified: 0,
    pending: row.pending,
    authored: row.authored,
    note: "Machine strings stay pending. This package is not a human approval.",
    strings: row.machine,
  };
}
