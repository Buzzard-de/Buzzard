"use client";

import Link from "next/link";
import { useLocale } from "@/lib/i18n/context";

export default function NotFound() {
  const { t } = useLocale();
  return (
    <section className="error-page">
      <h1>404</h1>
      <h2>{t("notFound.title")}</h2>
      <p>{t("notFound.text")}</p>
      <div className="error-page-btns">
        <Link href="/" className="btn-primary">
          {t("notFound.home")}
        </Link>
        <Link href="/products/" className="btn-secondary">
          {t("notFound.products")}
        </Link>
      </div>
    </section>
  );
}
