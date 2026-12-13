"use client";

import Link from "next/link";
import CategoryIcon from "@/components/CategoryIcon";
import {
  categoryHref,
  getCategoryLabel,
  getMainCategoryIcon,
} from "@/lib/categories";
import { getHomeCategoryList } from "@/lib/home/homepageContent";
import { getCategoryCoverImage, getMobileCoverStyle } from "@/lib/mobile/visuals";
import { useLocale } from "@/lib/i18n/context";

export default function MobileCategoryGrid() {
  const { locale, t } = useLocale();
  const categories = getHomeCategoryList();

  return (
    <section aria-labelledby="buzzard-mobile-categories-title">
      <div className="buzzard-mobile-section-head">
        <h2 id="buzzard-mobile-categories-title" className="buzzard-mobile-section-title">
          {t("megaMenu.mainCategories")}
        </h2>
        <Link href="/products/" className="buzzard-mobile-section-link">
          {t("hero.secondary")}
        </Link>
      </div>
      <div className="buzzard-mobile-category-grid">
        {categories.map((cat) => (
          <Link key={cat.id} href={categoryHref(cat)} className="buzzard-mobile-category-card">
            <span
              className="buzzard-mobile-category-card-visual"
              style={getMobileCoverStyle(cat.id, getCategoryCoverImage(cat))}
            >
              <CategoryIcon name={getMainCategoryIcon(cat.id)} size={28} />
            </span>
            <span className="buzzard-mobile-category-card-label">{getCategoryLabel(cat, locale)}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
