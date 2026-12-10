import type { Metadata } from "next";
import { Suspense } from "react";
import ProductsFilterSidebar from "@/components/ProductsFilterSidebar";
import ProductList from "@/components/ProductList";
import ProductsSeoGuard from "@/components/seo/ProductsSeoGuard";
import ProductsPageHero from "@/components/products/ProductsPageHero";
import { DEFAULT_LOCALE } from "@/lib/categories";
import { translate } from "@/lib/i18n/translations";

export const metadata: Metadata = {
  title: translate(DEFAULT_LOCALE, "productsPage.metaTitle"),
  description: translate(DEFAULT_LOCALE, "productsPage.metaDescription"),
  alternates: {
    canonical: "https://buzzard24.de/products/",
  },
};

export default function ProductsPage() {
  return (
    <>
      <ProductsPageHero />

      <section className="subpage-content products-page-layout">
        <Suspense fallback={null}>
          <ProductsSeoGuard />
        </Suspense>
        <Suspense fallback={<aside className="home-sidebar" />}>
          <ProductsFilterSidebar />
        </Suspense>
        <Suspense fallback={<div className="products-grid layout-tablet-safe" />}>
          <ProductList />
        </Suspense>
      </section>
    </>
  );
}
