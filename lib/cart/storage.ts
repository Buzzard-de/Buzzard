import { migrateLegacyCart, type CartLineItem } from "@/lib/cart/types";
import { cartLinesEqual, sanitizeLocalCart } from "@/lib/cart/sanitize";

export const CART_STORAGE_KEY = "buzzard_cart";
export const COUPON_STORAGE_KEY = "buzzard_coupon";

export function readLocalCart(): CartLineItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = JSON.parse(localStorage.getItem(CART_STORAGE_KEY) || "[]") as unknown[];
    const migrated = migrateLegacyCart(Array.isArray(raw) ? raw : []);
    const cleaned = sanitizeLocalCart(migrated);
    if (!cartLinesEqual(migrated, cleaned)) {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cleaned));
    }
    return cleaned;
  } catch {
    localStorage.removeItem(CART_STORAGE_KEY);
    return [];
  }
}

export function writeLocalCart(items: CartLineItem[]): void {
  localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(sanitizeLocalCart(items)));
}

export function dispatchCartUpdated(): void {
  window.dispatchEvent(new Event("buzzard-cart-updated"));
}
