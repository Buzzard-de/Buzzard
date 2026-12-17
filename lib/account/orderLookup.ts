export type OrderLookup = "loading" | "ready" | "missing";

export function orderLookupView(
  orderNumber: string,
  lookup: OrderLookup,
  order: unknown
): "missing-number" | "loading" | "not-found" | "ready" {
  if (!orderNumber) return "missing-number";
  if (lookup === "loading") return "loading";
  if (lookup === "missing" || !order) return "not-found";
  return "ready";
}
