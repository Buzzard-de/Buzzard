"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useLocale, LOCALE_LABELS, SUPPORTED_LOCALES } from "@/lib/i18n/context";
import { localizePath, stripLocalePrefix } from "@/lib/i18n/routing";
import type { BuzzardLocale } from "@/lib/i18n/types";

export default function LanguageSelector() {
  const { locale, setLocale, t } = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);

  return (
    <label className="language-selector">
      <span className="sr-only">{t("language.srLabel")}</span>
      <select
        value={locale}
        data-hydrated={hydrated ? "1" : "0"}
        onChange={(e) => {
          const next = e.target.value as BuzzardLocale;
          setLocale(next, true);
          const current = stripLocalePrefix(pathname || "/");
          const search = typeof window !== "undefined" ? window.location.search : "";
          const hash = typeof window !== "undefined" ? window.location.hash : "";
          router.push(`${localizePath(current.path, next)}${search}${hash}`);
        }}
        aria-label={t("language.label")}
      >
        {SUPPORTED_LOCALES.map((code) => (
          <option key={code} value={code}>
            {LOCALE_LABELS[code]}
          </option>
        ))}
      </select>
    </label>
  );
}
