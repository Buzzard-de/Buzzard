const SKU_PATTERN = /^[A-Z0-9][A-Z0-9._-]{1,63}$/i;
const PRODUCT_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

function normalizeSku(sku) {
  return String(sku ?? "").trim();
}

function normalizeEan(ean) {
  return String(ean ?? "").replace(/\s/g, "").trim();
}

function isValidSku(sku) {
  return SKU_PATTERN.test(normalizeSku(sku));
}

function isValidProductId(productId) {
  return PRODUCT_ID_PATTERN.test(String(productId ?? "").trim());
}

function isValidEanFormat(ean) {
  const value = normalizeEan(ean);
  if (!value) return false;
  return /^\d{8}$|^\d{12,14}$/.test(value);
}

function hasValidEanChecksum(ean) {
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

module.exports = {
  normalizeSku,
  normalizeEan,
  isValidSku,
  isValidProductId,
  isValidEanFormat,
  hasValidEanChecksum,
};
