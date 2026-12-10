import type { BuzzardLocale } from "@/lib/i18n/types";
import type { BuzzardProduct, PublicProduct } from "./types";
import translations from "@/data/buzzard_product_translations.json";

type ProductTranslation = {
  name?: string;
  short_description?: string;
  description?: string;
  seo?: { title?: string; description?: string };
};

const catalog = translations as Record<string, Partial<Record<BuzzardLocale, ProductTranslation>>>;

function getTranslation(productId: string, locale: BuzzardLocale): ProductTranslation | undefined {
  if (locale === "de") return undefined;
  return catalog[productId]?.[locale];
}

function ownText(value: string | undefined, fallbackId: string): string {
  return value && value.trim() ? value : fallbackId;
}

export function localizeProduct(product: BuzzardProduct, locale: BuzzardLocale): BuzzardProduct {
  if (locale === "de") return product;
  const entry = getTranslation(product.id, locale);
  const id = product.sku || product.id;
  if (!entry?.name) {
    return {
      ...product,
      name: id,
      short_description: "",
      description: "",
      seo: { ...product.seo, title: id, description: "" },
    };
  }
  return {
    ...product,
    name: entry.name,
    short_description: entry.short_description ?? "",
    description: entry.description ?? "",
    seo: {
      ...product.seo,
      title: ownText(entry.seo?.title, entry.name),
      description: entry.seo?.description ?? entry.short_description ?? "",
    },
  };
}

export function productSearchText(product: { id: string; name: string }): string {
  const parts = [product.name];
  const rows = catalog[product.id];
  if (rows) {
    for (const entry of Object.values(rows)) {
      if (entry?.name) parts.push(entry.name);
      if (entry?.short_description) parts.push(entry.short_description);
    }
  }
  return parts.join(" ");
}

export function localizePublicProduct(product: PublicProduct, locale: BuzzardLocale): PublicProduct {
  if (locale === "de") return product;
  const entry = getTranslation(product.id, locale);
  const id = product.sku || product.id;
  if (!entry?.name) {
    return {
      ...product,
      name: id,
      shortDescription: "",
      description: "",
      seo: { ...product.seo, title: id, description: "" },
    };
  }
  return {
    ...product,
    name: entry.name,
    shortDescription: entry.short_description ?? "",
    description: entry.description ?? "",
    seo: {
      ...product.seo,
      title: ownText(entry.seo?.title, entry.name),
      description: entry.seo?.description ?? entry.short_description ?? "",
    },
  };
}
