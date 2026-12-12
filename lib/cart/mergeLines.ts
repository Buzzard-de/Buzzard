import type { CartLineItem } from "@/lib/cart/types";

/** Server lines stay authoritative. Local lines are catalog products the commerce API does not stock. */
export function mergeServerAndLocalLines(
  serverItems: CartLineItem[],
  localItems: CartLineItem[]
): CartLineItem[] {
  const serverIds = new Set(serverItems.map((item) => item.lineId));
  return [...serverItems, ...localItems.filter((item) => !serverIds.has(item.lineId))];
}
