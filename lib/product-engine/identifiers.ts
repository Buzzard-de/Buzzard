const SKU_PATTERN = /^[A-Z0-9][A-Z0-9._-]{1,63}$/i;
const PRODUCT_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

export function normalizeSku(sku?: string | null): string {
  return String(sku ?? "").trim();
}

export function normalizeEan(ean?: string | null): string {
  return String(ean ?? "").replace(/\s/g, "").trim();
}

export function isValidSku(sku?: string | null): boolean {
  const value = normalizeSku(sku);
  return SKU_PATTERN.test(value);
}

export function isValidProductId(productId?: string | null): boolean {
  const value = String(productId ?? "").trim();
  return PRODUCT_ID_PATTERN.test(value);
}

export function isValidEanFormat(ean?: string | null): boolean {
  const value = normalizeEan(ean);
  if (!value) return false;
  return /^\d{8}$|^\d{12,14}$/.test(value);
}

/** GS1 check digit. Catalog fixtures often fail this, so callers should treat mismatch as a warning. */
export function hasValidEanChecksum(ean?: string | null): boolean {
  const value = normalizeEan(ean);
  if (!isValidEanFormat(value)) return false;
  const digits = value.split("").map((d) => Number(d));
  const check = digits.pop();
  if (check == null) return false;
  let total = 0;
  for (let i = 0; i < digits.length; i += 1) {
    const fromRight = digits.length - 1 - i;
    total += digits[i] * (fromRight % 2 === 0 ? 3 : 1);
  }
  return (10 - (total % 10)) % 10 === check;
}
