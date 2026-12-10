"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { getCategoryLabel, getChildren } from "@/lib/categories";
import { useLocale } from "@/lib/i18n/context";
import { isAllowedFilter } from "@/lib/security";

export default function ProductsFilterSidebar() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { locale, t } = useLocale();
  const allOptions = useMemo(
    () => [
      { id: "alle", label: t("category.all") },
      ...getChildren("cat-05").map((cat) => ({
        id: cat.id,
        label: getCategoryLabel(cat, locale),
      })),
    ],
    [locale, t]
  );
  const activeFilter = isAllowedFilter(searchParams.get("filter") || "alle", allOptions)
    ? searchParams.get("filter") || "alle"
    : "alle";

  function setFilter(filter: string) {
    if (!isAllowedFilter(filter, allOptions)) return;
    const params = new URLSearchParams(searchParams.toString());
    if (filter === "alle") params.delete("filter");
    else params.set("filter", filter);
    const q = params.toString();
    router.push(q ? `/products/?${q}` : "/products/");
  }

  return (
    <aside className="home-sidebar products-filter-sidebar" aria-label={t("category.filterAria")}>
      <h2 className="category-sidebar-title">{t("category.automotive")}</h2>
      <ul className="home-sidebar-list">
        {allOptions.map((opt) => (
          <li key={opt.id}>
            <button
              type="button"
              className={`home-sidebar-item${activeFilter === opt.id ? " active" : ""}`}
              onClick={() => setFilter(opt.id)}
            >
              <span>{opt.label}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="category-sidebar-links">
        <Link href="/kategorie/automotive/">→ {t("category.allAutomotive")}</Link>
        <Link href="/">← {t("category.home")}</Link>
      </div>
    </aside>
  );
}
