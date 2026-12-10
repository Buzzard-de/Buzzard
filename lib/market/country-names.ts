import type { BuzzardLocale } from "@/lib/i18n/types";

export function countryDisplayName(code: string, locale: BuzzardLocale): string {
  try {
    return new Intl.DisplayNames([locale], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}
