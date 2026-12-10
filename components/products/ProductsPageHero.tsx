"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useLocale } from "@/lib/i18n/context";

export default function ProductsPageHero() {
  const { t } = useLocale();

  useEffect(() => {
    const apply = () => {
      document.title = t("productsPage.metaTitle");
      const meta = document.head.querySelector('meta[name="description"]');
      if (meta) meta.setAttribute("content", t("productsPage.metaDescription"));
    };
    apply();
    const timer = window.setTimeout(apply, 0);
    return () => window.clearTimeout(timer);
  }, [t]);

  return (
    <section className="page-hero">
      <div className="page-hero-inner">
        <nav className="page-hero-breadcrumb" aria-label={t("category.breadcrumb")}>
          <Link href="/">{t("category.home")}</Link> <span>/</span> <span>{t("product.products")}</span>
        </nav>
        <h1>{t("productsPage.title")}</h1>
        <p>{t("productsPage.text")}</p>
      </div>
    </section>
  );
}
