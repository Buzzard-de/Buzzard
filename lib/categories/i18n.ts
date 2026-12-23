import type { BuzzardLocale } from "@/lib/i18n/types";
import { categoryLabelsDe } from "./translations/de.generated";
import { categoryLabelsEn } from "./translations/en.generated";
import { categoryLabelsTr } from "./translations/tr.generated";
import { categoryLabelsAr } from "./translations/ar.generated";

const categoryLabels: Partial<Record<BuzzardLocale, Record<string, string>>> = {
  de: categoryLabelsDe,
  en: categoryLabelsEn,
  tr: categoryLabelsTr,
  ar: categoryLabelsAr,
};

export function getCategoryLabel(
  category: { id: string; name: string },
  locale: BuzzardLocale = "de"
): string {
  return categoryLabels[locale]?.[category.id] ?? category.name ?? "";
}

export function getCategoryLabelStatus(
  category: { id: string; name: string },
  locale: BuzzardLocale = "de"
) {
  const translated = categoryLabels[locale]?.[category.id];
  const localized = Boolean(translated);
  return {
    label: translated ?? category.name ?? "",
    locale,
    localized,
    languageStatus: localized || locale === "de" ? locale : "UNKNOWN",
    fallbackUsed: !localized && locale !== "de",
  };
}

export function localeUpper(label: string, locale: BuzzardLocale): string {
  return label.toLocaleUpperCase(locale === "tr" ? "tr-TR" : locale);
}

export function formatMenuLabel(
  category: { id: string; menu_order: number; name: string },
  locale: BuzzardLocale = "de"
): string {
  const label = getCategoryLabel(category, locale);
  if (category.id.match(/^cat-\d{2}$/)) {
    return `${String(category.menu_order).padStart(2, "0")}. ${localeUpper(label, locale)}`;
  }
  return label;
}
