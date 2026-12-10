"use client";

import Link from "next/link";
import { useLocale } from "@/lib/i18n/context";

export default function StoreUnavailable() {
  const { t } = useLocale();
  return (
    <section className="error-page">
      <h1>{t("store.inactiveTitle")}</h1>
      <p>{t("store.inactiveBody")}</p>
      <Link href="/" className="btn-primary">
        {t("store.home")}
      </Link>
    </section>
  );
}
