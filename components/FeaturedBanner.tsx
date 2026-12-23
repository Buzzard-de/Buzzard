"use client";

import Link from "next/link";
import { useState } from "react";
import ProductSvg from "./ProductSvg";
import CategoryIcon from "./CategoryIcon";
import BrandsStrip from "./BrandsStrip";
import {
  categoryHref,
  formatMenuLabel,
  getCategoryById,
  getCategoryLabel,
  getChildren,
  localeUpper,
} from "@/lib/categories";
import { useCart } from "@/lib/cart";
import { useLocale } from "@/lib/i18n/context";
import { getProductById, getProductsForCategory } from "@/lib/products";
import PriceLabel from "@/components/shop/PriceLabel";
import { isSalesEnabled, showPrices } from "@/lib/shop/mode";
import type { BuzzardCategory } from "@/lib/categories/types";
import { smartMenuSignalHref } from "@/lib/smartMenu/bridge";
import { useSmartMenuSignals } from "@/lib/smartMenu/useSmartMenuSignals";

interface FeaturedBannerProps {
  mainCategory?: BuzzardCategory;
  activeSubId: string;
}

const catalogTrustItems = [
  { key: "service.wide", icon: "star" },
  { key: "service.info", icon: "box" },
  { key: "service.reach", icon: "phone" },
  { key: "service.advice", icon: "shield" },
] as const;

const salesTrustItems = [
  { key: "megaMenu.topBrands", icon: "star" },
  { key: "megaMenu.fastDelivery", icon: "truck" },
  { key: "megaMenu.freeShipping", icon: "box" },
  { key: "megaMenu.securePayment", icon: "shield" },
] as const;

export default function FeaturedBanner({ mainCategory, activeSubId }: FeaturedBannerProps) {
  const { add } = useCart();
  const { locale, t } = useLocale();
  const [addedId, setAddedId] = useState<string | null>(null);
  const trustItems = isSalesEnabled() ? salesTrustItems : catalogTrustItems;
  const activeSub = activeSubId ? getCategoryById(activeSubId) : undefined;
  const level3 = activeSub ? getChildren(activeSub.id) : [];
  const signals = useSmartMenuSignals(activeSubId);
  const signalPopular = signals?.popular ?? [];
  const signalBrands = signals?.brands ?? [];
  const promoSubs = mainCategory ? getChildren(mainCategory.id).slice(0, 2) : [];
  const categoryProducts = mainCategory ? getProductsForCategory(mainCategory, 3) : [];

  function handleAdd(productId: string) {
    const product = getProductById(productId);
    if (!product) return;
    add({ productId: productId });
    setAddedId(productId);
    setTimeout(() => setAddedId(null), 1800);
  }

  return (
    <aside className="home-promo" aria-label={t("megaMenu.ariaOffers")}>
      {mainCategory && (
        <div className="promo-section promo-section--context">
          <h2 className="promo-title">{t("megaMenu.selectedCategory")}</h2>
          <p className="promo-context">{formatMenuLabel(mainCategory, locale)}</p>
          {activeSub && (
            <Link href={categoryHref(activeSub)} className="promo-all-link">
              {t("megaMenu.discoverName").replaceAll("{name}", getCategoryLabel(activeSub, locale))}
            </Link>
          )}
          <Link href={categoryHref(mainCategory)} className="promo-all-link">
            {t("megaMenu.viewCategory")}
          </Link>
        </div>
      )}

      {level3.length > 0 && (
        <div className="promo-section promo-section--subsub">
          <h2 className="promo-title">{t("megaMenu.moreSubs")}</h2>
          <ul className="subsubcategory-list">
            {level3.slice(0, 6).map((child) => (
              <li key={child.id}>
                <Link href={categoryHref(child)} className="subsubcategory-link">
                  <span>{getCategoryLabel(child, locale)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      {signalPopular.length > 0 && (
        <div className="promo-section promo-section--signals">
          <h2 className="promo-title">{t("megaMenu.popularHere")}</h2>
          <ul className="subsubcategory-list">
            {signalPopular.map((item) => (
              <li key={item.id}>
                <Link href={smartMenuSignalHref(item.slug)} className="subsubcategory-link">
                  <span>{item.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      {signalBrands.length > 0 && (
        <div className="promo-section promo-section--brands">
          <h2 className="promo-title">{t("megaMenu.topBrands")}</h2>
          <div className="promo-brand-chips">
            {signalBrands.slice(0, 6).map((brand) => (
              <Link
                key={brand.name}
                href={`/products/?q=${encodeURIComponent(brand.name)}`}
                className="promo-brand-chip"
              >
                {brand.name}
              </Link>
            ))}
          </div>
        </div>
      )}

      {promoSubs.length > 0 && (
        <div className="promo-section">
          <h2 className="promo-title">{t("megaMenu.topOffers")}</h2>
          {promoSubs.map((sub, index) => (
            <div key={sub.id} className="promo-deal-card">
              <div className="promo-deal-image">
                <ProductSvg imageKey={index === 0 ? "tire" : "batterie"} />
              </div>
              <div className="promo-deal-body">
                <span className="promo-deal-tag">{localeUpper(getCategoryLabel(sub, locale), locale)}</span>
                <strong>{t("megaMenu.discoverNow")}</strong>
                <Link href={categoryHref(sub)} className="promo-deal-btn">
                  {t("megaMenu.view")}
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="promo-trust-list">
        {trustItems.map((badge) => (
          <div key={badge.key} className="promo-trust-item">
            <CategoryIcon name={badge.icon} size={20} />
            <span>{t(badge.key)}</span>
          </div>
        ))}
      </div>

      <BrandsStrip variant="promo" />

      {categoryProducts.length > 0 && (
        <div className="promo-section promo-section--products">
          <h2 className="promo-title">{t("megaMenu.popularProducts")}</h2>
          <ul className="popular-products">
            {categoryProducts.map((product) => (
              <li key={product.id} className="popular-product">
                <Link href={product.url} className="popular-product-img">
                  <ProductSvg imageKey={product.imageKey ?? "oel"} />
                </Link>
                <div className="popular-product-body">
                  <Link href={product.url} className="popular-product-name">
                    {product.name}
                  </Link>
                  {showPrices() ? (
                    <div className="popular-product-prices">
                      <PriceLabel amount={product.price} className="popular-product-price" />
                    </div>
                  ) : null}
                  <button
                    type="button"
                    className="popular-add-btn"
                    onClick={() => handleAdd(product.id)}
                  >
                    {addedId === product.id ? `✓ ${t("home.added")}` : t("home.addToCart")}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </aside>
  );
}
