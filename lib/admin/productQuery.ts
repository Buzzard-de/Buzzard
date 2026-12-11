import { foldSearchText } from "@/lib/search/fold.js";

export function adminProductMatchesQuery(product: { name: string; sku: string }, query: string): boolean {
  const needle = foldSearchText(query).trim();
  if (!needle) return true;
  return foldSearchText(product.name).includes(needle) || foldSearchText(product.sku).includes(needle);
}
