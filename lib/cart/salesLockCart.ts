import type { CartLineItem } from "@/lib/cart/types";

const LOCAL_FALLBACK_ERRORS = new Set(["product_not_found", "not_visible", "commerce.addFailed"]);

/** Server rows stay authoritative. Catalog rows the commerce API does not know are kept. */
export function mergeServerAndLocalLines(
  serverItems: CartLineItem[],
  localItems: CartLineItem[]
): CartLineItem[] {
  const serverIds = new Set(serverItems.map((item) => item.lineId));
  return [...serverItems, ...localItems.filter((item) => !serverIds.has(item.lineId))];
}

export function catalogLineSurvivesCommerceFailure(salesEnabled: boolean, errorKey?: string): boolean {
  if (salesEnabled) return false;
  return LOCAL_FALLBACK_ERRORS.has(errorKey || "");
}

export function cartFallbackCreatesOrder(): boolean {
  return false;
}
