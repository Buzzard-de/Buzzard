import type { CartLineItem } from "@/lib/cart/types";

export function buildCatalogInquiryHref(items: CartLineItem[] = []): string {
  if (!items.length) return "/hilfe/#kontakt";
  const message = items
    .map((item) => `${item.qty}x ${item.name}${item.sku ? ` (${item.sku})` : ""}`)
    .join("\n");
  const params = new URLSearchParams({
    anfrage: "1",
    message: `Produktanfrage:\n${message}`,
  });
  return `/hilfe/?${params.toString()}#kontakt`;
}
