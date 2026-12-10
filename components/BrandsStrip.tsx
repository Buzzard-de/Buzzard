"use client";

import Link from "next/link";
import { brands } from "@/lib/categories";
import { useLocale } from "@/lib/i18n/context";

interface BrandsStripProps {
  variant?: "mega" | "promo";
}

export default function BrandsStrip({ variant = "mega" }: BrandsStripProps) {
  const { t } = useLocale();
  return (
    <section
      className={`brands-strip brands-strip--${variant}`}
      aria-label={t("megaMenu.topBrands")}
    >
      <h3 className="brands-strip-title">{t("megaMenu.topBrands")}</h3>
      <ul className="brands-strip-list">
        {brands.map((brand) => (
          <li key={brand.name}>
            <Link
              href={`/products/?q=${encodeURIComponent(brand.name)}`}
              className={`brand-pill ${brand.className}`}
            >
              <span className="brand-pill-name">{brand.name}</span>
              {brand.sub && <span className="brand-pill-sub">{brand.sub}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
