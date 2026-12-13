function catalogTokens(value: string): string[] {
  return value
    .toLowerCase()
    .split(/[^a-z0-9äöüß]+/i)
    .filter((token) => token.length > 1);
}

/**
 * Match an existing catalog string.
 * A German query such as "bremse" also matches the token "bremsscheibe"
 * already stored on the product. It does not add products.
 */
export function textMatchesQuery(haystack: string, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  const hay = haystack.toLowerCase();
  if (hay.includes(needle)) return true;
  const stem = needle.length >= 5 && needle.endsWith("e") ? needle.slice(0, -1) : "";
  if (stem.length < 4) return false;
  return catalogTokens(hay).some((token) => token.startsWith(stem));
}
