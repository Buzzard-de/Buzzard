import type { BuzzardLocale } from "@/lib/i18n/types";
import { kfzLabels } from "./kfz-labels.generated";

const TURKISH_SOURCE = /[ğĞşŞıİçÇ]/;

export function kfzLabel(name: string | null | undefined, locale: BuzzardLocale): string {
  if (!name) return "";
  const row = kfzLabels[name];
  if (!row?.complete) return "";
  if (locale === "tr" && TURKISH_SOURCE.test(name)) return name;
  return row[locale] || "";
}
