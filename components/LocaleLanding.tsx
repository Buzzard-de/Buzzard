"use client";

import { useLayoutEffect } from "react";
import HomePageContent from "@/components/HomePageContent";
import { useLocale } from "@/lib/i18n/context";
import type { BuzzardLocale } from "@/lib/i18n/types";

export default function LocaleLanding({ locale }: { locale: BuzzardLocale }) {
  const { locale: active, setLocale } = useLocale();

  useLayoutEffect(() => {
    if (active !== locale) setLocale(locale, true);
  }, [active, locale, setLocale]);

  return <HomePageContent />;
}
