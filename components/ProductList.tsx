"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import ProductCard from "@/components/ProductCard";
import { useCart } from "@/lib/cart";
import { useWishlist } from "@/lib/wishlist";
import { useShop } from "@/lib/shop";
import { useLocale } from "@/lib/i18n/context";
import {
  filterProducts,
  getAllProducts,
  getCategoryLabelForProduct,
  paginateProducts,
  sortProducts,
} from "@/lib/products";
import { localizePublicProduct } from "@/lib/products/i18n";
import { shouldUsePimPage } from "@/lib/products/pimPage";
import { findCategoryBySlugPath, getCategoryLabel } from "@/lib/categories";
import { isLiveCatalogEnabled, loadLiveCatalogProducts, mergeCatalogProducts } from "@/lib/catalogSeo/runtime";
import {
  isLiveLocalizationEnabled,
  loadLocalizedCatalogProducts,
  mergeLocalizedProducts,
} from "@/lib/localizationFeeds/runtime";
import { fetchCompatibleSkusForVehicle } from "@/lib/supplierHub/client";
import { isVehicleApiEnabled } from "@/lib/api/config";
import { useMarket } from "@/lib/market/context";
import { normalizeVin, sanitizeSearchQuery } from "@/lib/security";
import { showPrices } from "@/lib/shop/mode";
import {
  isPimStorefrontEnabled,
  loadPimStorefrontProducts,
  mergeStorefrontProducts,
} from "@/lib/storefront/runtime";
import type { PublicProduct } from "@/lib/products/types";

const PAGE_SIZE = 12;

interface ProductListProps {
  categorySlug?: string;
}

export default function ProductList({ categorySlug }: ProductListProps) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const { locale, t } = useLocale();
  const { countryCode, currency } = useMarket();
  const filter = searchParams.get("filter") || "alle";
  const sort = searchParams.get("sort") || "default";
  const query = sanitizeSearchQuery(searchParams.get("q"));
  const page = Math.max(1, Number(searchParams.get("page") || "1") || 1);
  const kategorieSlug = categorySlug || searchParams.get("kategorie");
  const kategorie = kategorieSlug ? findCategoryBySlugPath(kategorieSlug) : null;
  const rawVin = searchParams.get("vin");
  const vin = rawVin ? normalizeVin(rawVin) : null;
  const { vehicle } = useShop();
  const { add } = useCart();
  const { toggle, has } = useWishlist();
  const [addedId, setAddedId] = useState<string | null>(null);
  const [catalogProducts, setCatalogProducts] = useState<PublicProduct[]>([]);
  const [compatibleSkus, setCompatibleSkus] = useState<string[] | null>(null);
  const [catalogLoading, setCatalogLoading] = useState(
    isPimStorefrontEnabled() || isLiveLocalizationEnabled() || isLiveCatalogEnabled()
  );
  const [pimResult, setPimResult] = useState<{
    items: PublicProduct[];
    total: number;
    totalPages: number;
    catalogMode: boolean;
  } | null>(null);

  useEffect(() => {
    if (isPimStorefrontEnabled()) {
      let cancelled = false;
      setCatalogLoading(true);
      loadPimStorefrontProducts({
        q: query || undefined,
        category: kategorieSlug || undefined,
        page,
        sort: sort === "default" ? undefined : sort,
      })
        .then((data) => {
          if (!cancelled) setPimResult(data);
        })
        .catch(() => {
          if (!cancelled) setPimResult(null);
        })
        .finally(() => {
          if (!cancelled) setCatalogLoading(false);
        });
      return () => {
        cancelled = true;
      };
    }

    if (!isLiveLocalizationEnabled() && !isLiveCatalogEnabled()) {
      setCatalogProducts([]);
      setCatalogLoading(false);
      return;
    }

    let cancelled = false;
    setCatalogLoading(true);

    async function loadCatalog() {
      if (isLiveLocalizationEnabled()) {
        return loadLocalizedCatalogProducts({
          uiLocale: locale,
          countryCode,
          currency,
          q: query || undefined,
          category: kategorieSlug || undefined,
          vehicleId: vehicle?.vehicleId,
        });
      }
      return loadLiveCatalogProducts({
        q: query || undefined,
        category: kategorieSlug || undefined,
        vehicleId: vehicle?.vehicleId,
      });
    }

    loadCatalog()
      .then((items) => {
        if (!cancelled) setCatalogProducts(items);
      })
      .catch(() => {
        if (!cancelled) setCatalogProducts([]);
      })
      .finally(() => {
        if (!cancelled) setCatalogLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [query, kategorieSlug, vehicle?.vehicleId, locale, countryCode, currency, page, sort]);

  useEffect(() => {
    if (!vehicle?.vehicleId || !isVehicleApiEnabled()) {
      setCompatibleSkus(null);
      return;
    }

    let cancelled = false;
    fetchCompatibleSkusForVehicle(vehicle.vehicleId)
      .then((skus) => {
        if (!cancelled) setCompatibleSkus(skus);
      })
      .catch(() => {
        if (!cancelled) setCompatibleSkus(null);
      });

    return () => {
      cancelled = true;
    };
  }, [vehicle?.vehicleId]);

  const allProducts = useMemo(() => {
    const staticItems = getAllProducts();
    if (isPimStorefrontEnabled() && pimResult?.items.length) {
      return mergeStorefrontProducts(staticItems, pimResult.items);
    }
    if (isLiveLocalizationEnabled()) {
      return mergeLocalizedProducts(staticItems, catalogProducts);
    }
    if (isLiveCatalogEnabled()) {
      return mergeCatalogProducts(staticItems, catalogProducts);
    }
    return staticItems;
  }, [catalogProducts, pimResult]);

  const result = useMemo(() => {
    if (isPimStorefrontEnabled() && pimResult && shouldUsePimPage(pimResult)) {
      return {
        items: pimResult.items,
        total: pimResult.total,
        page,
        totalPages: pimResult.totalPages,
      };
    }

    let filtered = filterProducts(allProducts, filter, query, kategorie);

    if (vehicle?.vehicleId && compatibleSkus && compatibleSkus.length > 0) {
      const skuSet = new Set(compatibleSkus);
      filtered = filtered.filter((product) => skuSet.has(product.sku));
    }

    const sorted = sortProducts(filtered, sort);
    return paginateProducts(sorted, page, PAGE_SIZE);
  }, [allProducts, filter, sort, query, kategorie, page, vehicle?.vehicleId, compatibleSkus, pimResult]);

  function pageHref(nextPage: number) {
    const params = new URLSearchParams(searchParams.toString());
    if (nextPage <= 1) params.delete("page");
    else params.set("page", String(nextPage));
    const q = params.toString();
    return q ? `?${q}` : "?";
  }

  function handleAdd(id: string) {
    add({ productId: id });
    setAddedId(id);
    setTimeout(() => setAddedId(null), 1800);
  }

  return (
    <div className="products-main">
      {kategorie && (
        <div className="vehicle-filter-banner">
          <span>
            {t("category.label")}: <strong>{getCategoryLabel(kategorie, locale)}</strong>
          </span>
        </div>
      )}
      {(vehicle || vin) && (
        <div className="vehicle-filter-banner">
          {vehicle && (
            <span>
              {t("category.partsFor")}:{" "}
              <strong>
                {vehicle.brand} {vehicle.model} ({vehicle.year})
                {vehicle.engine ? ` · ${vehicle.engine}` : ""}
              </strong>
            </span>
          )}
          {vin && (
            <span>
              VIN: <strong>{vin}</strong>
            </span>
          )}
          {vehicle?.vehicleId && compatibleSkus && compatibleSkus.length > 0 && (
            <span>
              {t("category.tecdocFilter").replace("{count}", String(compatibleSkus.length))}
            </span>
          )}
        </div>
      )}

      {isPimStorefrontEnabled() && pimResult?.catalogMode && !catalogLoading && (
        <p className="admin-note catalog-mode-banner">{t("catalog.browseOnlyText")}</p>
      )}

      {(isLiveLocalizationEnabled() || isLiveCatalogEnabled()) && !isPimStorefrontEnabled() && !catalogLoading && catalogProducts.length > 0 && (
        <p className="admin-note">
          {(isLiveLocalizationEnabled()
            ? t("category.liveCatalogMarket")
            : t("category.liveCatalog")
          )
            .replace("{count}", String(catalogProducts.length))
            .replace("{country}", countryCode)
            .replace("{currency}", currency)}
        </p>
      )}

      <div className="products-toolbar">
        <p className="products-result-count">
          {catalogLoading
            ? t("category.loading")
            : t(result.total === 1 ? "category.resultOne" : "category.results").replace("{count}", String(result.total))}
        </p>
        <label className="products-sort">
          {t("category.sort")}
          <select
            value={sort}
            onChange={(e) => {
              const params = new URLSearchParams(searchParams.toString());
              if (e.target.value === "default") params.delete("sort");
              else params.set("sort", e.target.value);
              const qs = params.toString();
              router.push(qs ? `${pathname}?${qs}` : pathname);
            }}
          >
            <option value="default">{t("search.sortDefault")}</option>
            <option value="name-asc">{t("search.sortName")}</option>
            {showPrices() ? (
              <>
                <option value="price-asc">{t("search.sortPriceAsc")}</option>
                <option value="price-desc">{t("search.sortPriceDesc")}</option>
              </>
            ) : null}
            <option value="bestseller">{t("search.sortBestseller")}</option>
          </select>
        </label>
      </div>

      {!catalogLoading && result.items.length === 0 ? (
        <div className="products-empty">
          <p>{t("product.empty")}</p>
        </div>
      ) : (
        <>
          <div className="products-grid layout-tablet-safe">
            {result.items.map((product) => {
              const localized = localizePublicProduct(product, locale);
              return (
                <ProductCard
                  key={product.id}
                  product={localized}
                  localeName={localized.name}
                  categoryLabel={(() => {
                    const named = getCategoryLabelForProduct(localized, locale);
                    if (named !== product.categoryId) return named;
                    return String(product.attributes?.category || named);
                  })()}
                  addedId={addedId}
                  inWishlist={has(product.id)}
                  onAdd={handleAdd}
                  onToggleWishlist={toggle}
                  addLabel={t("product.addToCart")}
                  addedLabel={t("product.added")}
                  viewLabel={t("product.viewProduct")}
                />
              );
            })}
          </div>

          {result.totalPages > 1 && (
            <nav className="products-pagination" aria-label={t("category.pagination")}>
              {page > 1 && (
                <Link href={pageHref(page - 1)} className="products-page-btn">
                  ← {t("category.prev")}
                </Link>
              )}
              <span>
                {t("category.page")
                  .replace("{page}", String(result.page))
                  .replace("{pages}", String(result.totalPages))}
              </span>
              {page < result.totalPages && (
                <Link href={pageHref(page + 1)} className="products-page-btn">
                  {t("category.next")} →
                </Link>
              )}
            </nav>
          )}
        </>
      )}
    </div>
  );
}
