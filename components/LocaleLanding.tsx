"use client";

import { useEffect } from "react";
import HomePageContent from "@/components/HomePageContent";
import { persistLocale } from "@/lib/i18n/detect";
import type { BuzzardLocale } from "@/lib/i18n/types";

export default function LocaleLanding({ locale }: { locale: BuzzardLocale }) {
  useEffect(() => {
    persistLocale(locale, true);
  }, [locale]);

  return <HomePageContent />;
}
