"use client";

import { usePathname, useRouter } from "next/navigation";
import { useLocale, LOCALE_LABELS, SUPPORTED_LOCALES } from "@/lib/i18n/context";
import { isRoutingLocale, localeLandingPath, stripLocalePrefix } from "@/lib/i18n/routing";
import { isRtlLocale, type BuzzardLocale } from "@/lib/i18n/types";

export default function LanguageSelector() {
  const { locale, setLocale, t } = useLocale();
  const pathname = usePathname() || "/";
  const router = useRouter();

  function selectLanguage(next: BuzzardLocale) {
    setLocale(next, true);
    if (isRoutingLocale(next)) {
      const target = next === "de" ? "/" : localeLandingPath(next);
      if (pathname !== target) router.push(target);
      return;
    }
    if (stripLocalePrefix(pathname).locale) router.push("/");
  }

  return (
    <label className="language-selector">
      <span className="sr-only">{t("language.srLabel")}</span>
      <select
        value={locale}
        onChange={(e) => selectLanguage(e.target.value as BuzzardLocale)}
        aria-label={t("language.label")}
        dir={isRtlLocale(locale) ? "rtl" : "ltr"}
      >
        {SUPPORTED_LOCALES.map((code) => (
          <option key={code} value={code} dir={isRtlLocale(code) ? "rtl" : "ltr"}>
            {LOCALE_LABELS[code]}
          </option>
        ))}
      </select>
    </label>
  );
}
