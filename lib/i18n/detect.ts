import { SUPPORTED_LOCALES, type BuzzardLocale } from "./types";

export const STORAGE_KEY = "buzzard_locale";
export const MANUAL_OVERRIDE_KEY = "buzzard_locale_manual";

export function languageCodeFromTag(tag: string): string {
  const code = tag.toLowerCase().split("-")[0];
  if (code === "nb" || code === "nn") return "no";
  return code;
}

export function detectBrowserLocale(): BuzzardLocale {
  if (typeof navigator === "undefined") return "de";

  const languages = navigator.languages?.length ? navigator.languages : [navigator.language];
  for (const tag of languages) {
    const code = languageCodeFromTag(tag);
    if (SUPPORTED_LOCALES.includes(code as BuzzardLocale)) {
      return code as BuzzardLocale;
    }
  }

  return "de";
}

export function readStoredLocale(): BuzzardLocale | null {
  if (typeof window === "undefined") return null;
  try {
    const stored = localStorage.getItem(STORAGE_KEY) as BuzzardLocale | null;
    if (stored && SUPPORTED_LOCALES.includes(stored)) return stored;
  } catch {
    /* ignore */
  }
  return null;
}

export function hasManualLocaleOverride(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(MANUAL_OVERRIDE_KEY) === "1";
  } catch {
    return false;
  }
}

export function detectLocale(): BuzzardLocale {
  if (hasManualLocaleOverride()) {
    return readStoredLocale() ?? "de";
  }
  return readStoredLocale() ?? detectBrowserLocale();
}

export function persistLocale(locale: BuzzardLocale, manual?: boolean): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, locale);
    if (manual !== undefined) {
      localStorage.setItem(MANUAL_OVERRIDE_KEY, manual ? "1" : "0");
    }
    document.cookie = `${STORAGE_KEY}=${locale}; Path=/; Max-Age=31536000; SameSite=Lax`;
  } catch {
    /* ignore */
  }
}

export function localeFromPrefix(prefix: string | undefined): BuzzardLocale | null {
  if (!prefix) return null;
  return SUPPORTED_LOCALES.includes(prefix as BuzzardLocale) ? (prefix as BuzzardLocale) : null;
}
