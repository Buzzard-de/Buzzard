import { resolveLinePricing } from "@/lib/checkout/totals";
import { getProductById } from "@/lib/products/service";
import { createCartLineId, type CartLineItem } from "@/lib/cart/types";

function stockFor(productId: string, variantIds: string[]): number {
  const product = getProductById(productId);
  if (!product) return 0;
  const selected = product.variants.filter((variant) => variantIds.includes(variant.id));
  const variantStock = selected.find((variant) => typeof variant.stock === "number")?.stock;
  return typeof variantStock === "number" ? variantStock : product.stock;
}

export function sanitizeLocalCart(items: CartLineItem[]): CartLineItem[] {
  const cleaned: CartLineItem[] = [];

  for (const item of items) {
    if (!item || typeof item.productId !== "string" || !item.productId) continue;
    const variantIds = Array.isArray(item.variantIds) ? item.variantIds.filter((id) => typeof id === "string") : [];
    const product = getProductById(item.productId);
    if (!product) continue;

    const stock = stockFor(item.productId, variantIds);
    if (!Number.isFinite(stock) || stock < 1) continue;

    const requested = Number.isInteger(item.qty) ? item.qty : 0;
    if (requested < 1) continue;
    const qty = Math.min(requested, stock, 99);
    const priced = resolveLinePricing(item.productId, variantIds, qty);
    if (!priced) continue;
    if (item.sku && item.sku !== priced.sku) continue;

    cleaned.push({
      lineId: createCartLineId(priced.productId, variantIds),
      productId: priced.productId,
      name: priced.name,
      sku: priced.sku,
      unitPrice: priced.unitPrice,
      qty: priced.qty,
      variantIds,
      variantLabel: priced.variantLabel,
      imageKey: priced.imageKey,
      vatRate: priced.vatRate,
    });
  }

  return cleaned;
}

export function cartLinesEqual(left: CartLineItem[], right: CartLineItem[]): boolean {
  if (left.length !== right.length) return false;
  return left.every((item, index) => {
    const other = right[index];
    return (
      item.lineId === other.lineId &&
      item.productId === other.productId &&
      item.sku === other.sku &&
      item.qty === other.qty &&
      item.unitPrice === other.unitPrice &&
      item.name === other.name
    );
  });
}
