import type { ProductEngineProduct } from "./types";
import { fromBuzzardProduct } from "./adapters/buzzardProduct";
import catalog from "@/data/buzzard_products.json";
import type { BuzzardProduct } from "@/lib/products/types";
import { normalizeEan, normalizeSku } from "./identifiers";

const products = new Map<string, ProductEngineProduct>();
const skuIndex = new Map<string, string>();
const eanIndex = new Map<string, string>();
let catalogLoaded = false;
let isolated = false;

function skuKey(sku: string): string {
  return normalizeSku(sku).toUpperCase();
}

function eanKey(ean: string): string {
  return normalizeEan(ean);
}

function unindexProduct(product: ProductEngineProduct): void {
  if (product.sku && skuIndex.get(skuKey(product.sku)) === product.productId) {
    skuIndex.delete(skuKey(product.sku));
  }
  const ean = product.ean || product.gtin;
  if (ean && eanIndex.get(eanKey(ean)) === product.productId) {
    eanIndex.delete(eanKey(ean));
  }
}

function indexProduct(product: ProductEngineProduct): void {
  products.set(product.productId, product);
  if (product.sku) {
    const key = skuKey(product.sku);
    const owner = skuIndex.get(key);
    if (!owner || owner === product.productId) {
      skuIndex.set(key, product.productId);
    }
  }
  const ean = product.ean || product.gtin;
  if (ean) {
    const key = eanKey(ean);
    const owner = eanIndex.get(key);
    if (!owner || owner === product.productId) {
      eanIndex.set(key, product.productId);
    }
  }
}

function ensureLoaded(): void {
  if (isolated || catalogLoaded) return;
  catalogLoaded = true;
  for (const raw of (catalog as { products: BuzzardProduct[] }).products) {
    indexProduct(fromBuzzardProduct(raw));
  }
}

export function getRegistryCount(): number {
  ensureLoaded();
  return products.size;
}

export function listRegistryProducts(): ProductEngineProduct[] {
  ensureLoaded();
  return [...products.values()];
}

export function getRegistryProduct(productId: string): ProductEngineProduct | undefined {
  ensureLoaded();
  return products.get(productId);
}

export function getRegistryProductBySku(sku: string): ProductEngineProduct | undefined {
  ensureLoaded();
  const id = skuIndex.get(skuKey(sku));
  return id ? products.get(id) : undefined;
}

export function getRegistryProductByEan(ean: string): ProductEngineProduct | undefined {
  ensureLoaded();
  const id = eanIndex.get(eanKey(ean));
  return id ? products.get(id) : undefined;
}

export function findSkuOwner(sku: string): string | undefined {
  ensureLoaded();
  return skuIndex.get(skuKey(sku));
}

export function findEanOwner(ean: string): string | undefined {
  ensureLoaded();
  return eanIndex.get(eanKey(ean));
}

export function upsertRegistryProduct(product: ProductEngineProduct): ProductEngineProduct {
  ensureLoaded();
  const previous = products.get(product.productId);
  if (previous) unindexProduct(previous);
  product.updatedAt = new Date().toISOString();
  indexProduct(product);
  return product;
}

export function removeRegistryProduct(productId: string): boolean {
  ensureLoaded();
  const existing = products.get(productId);
  if (!existing) return false;
  products.delete(productId);
  unindexProduct(existing);
  return true;
}

/** Test helper: empty in-memory registry and skip catalog JSON load. Does not open a database. */
export function isolateProductRegistryForTests(): void {
  products.clear();
  skuIndex.clear();
  eanIndex.clear();
  catalogLoaded = false;
  isolated = true;
}

export function resetProductRegistryForTests(): void {
  products.clear();
  skuIndex.clear();
  eanIndex.clear();
  catalogLoaded = false;
  isolated = false;
}
