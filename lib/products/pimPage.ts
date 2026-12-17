export function shouldUsePimPage(pimResult: { items?: unknown[]; total?: number } | null | undefined): boolean {
  if (!pimResult) return false;
  const count = Array.isArray(pimResult.items) ? pimResult.items.length : 0;
  return count > 0 || Number(pimResult.total) > 0;
}
