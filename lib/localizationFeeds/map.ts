import type { BuzzardLocale } from "@/lib/i18n/types";
import type { LocalizedCatalogProduct } from "./types";
import type { PublicProduct, StockStatus } from "@/lib/products/types";
import { getMarketTaxRate } from "@/lib/market/tax";

const LOCALE_BY_COUNTRY: Record<string, string> = {
  DE: "de-DE",
  GB: "en-GB",
  FR: "fr-FR",
  NL: "nl-NL",
  PL: "pl-PL",
  TR: "tr-TR",
  RS: "sr-RS",
  BA: "bs-BA",
  AL: "sq-AL",
  MK: "mk-MK",
  BG: "bg-BG",
  RO: "ro-RO",
  GR: "el-GR",
  HR: "hr-HR",
  HU: "hu-HU",
  CZ: "cs-CZ",
  SK: "sk-SK",
  SI: "sl-SI",
  IT: "it-IT",
  ES: "es-ES",
};

const LOCALE_BY_UI: Record<BuzzardLocale, string> = {
  de: "de-DE",
  en: "en-GB",
  tr: "tr-TR",
  ar: "ar-AE",
  bg: "bg-BG",
  bs: "bs-BA",
  cs: "cs-CZ",
  da: "da-DK",
  el: "el-GR",
  es: "es-ES",
  et: "et-EE",
  fi: "fi-FI",
  fr: "fr-FR",
  ga: "ga-IE",
  hr: "hr-HR",
  hu: "hu-HU",
  it: "it-IT",
  lb: "lb-LU",
  lt: "lt-LT",
  lv: "lv-LV",
  mk: "mk-MK",
  mt: "mt-MT",
  nl: "nl-NL",
  no: "nb-NO",
  pl: "pl-PL",
  pt: "pt-PT",
  ro: "ro-RO",
  sk: "sk-SK",
  sl: "sl-SI",
  sq: "sq-AL",
  sr: "sr-Latn-RS",
  sv: "sv-SE",
  uk: "uk-UA",
};

export function resolveApiLocale(uiLocale: BuzzardLocale, countryCode: string): string {
  return LOCALE_BY_COUNTRY[countryCode.toUpperCase()] || LOCALE_BY_UI[uiLocale] || "de-DE";
}

function stockStatus(stock: number): StockStatus {
  if (stock <= 0) return "out_of_stock";
  if (stock < 10) return "low_stock";
  return "in_stock";
}

export function mapLocalizedProductToPublic(product: LocalizedCatalogProduct): PublicProduct {
  const slug = product.slug.replace(/^\/+|\/+$/g, "");
  const images = [
    ...(product.image_url ? [product.image_url] : []),
    ...(product.images?.map((img) => img.url).filter(Boolean) ?? []),
  ];

  return {
    id: `localized-${product.id}`,
    sku: product.sku,
    eanGtin: "",
    brand: "Buzzard",
    name: product.name,
    shortDescription: (product.description || "").slice(0, 160),
    description: product.description || "",
    categoryId: product.category_slug || product.category || "localized",
    categoryIds: [product.category_slug || product.category || "localized"],
    images,
    documents: [],
    attributes: {
      source: "localization-api",
      locale: product.locale,
      country: product.country,
      currency: product.currency,
      category: product.category || "",
    },
    variants: [],
    price: product.price,
    vatRate: (() => {
      const rate = getMarketTaxRate(product.country || "DE");
      return rate == null ? 0 : Math.round(rate * 1000) / 10;
    })(),
    stock: product.stock,
    stockStatus: stockStatus(product.stock),
    shipping: {
      weight_kg: 1,
      length_cm: 20,
      width_cm: 20,
      height_cm: 10,
      class: "standard",
    },
    seo: {
      slug,
      title: product.seo_title || product.name,
      description: product.seo_description || product.description || product.name,
    },
    buyNowEnabled: false,
    url: `/produkt/${slug}/`,
  };
}
