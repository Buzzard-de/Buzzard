/**
 * Phase 10.2 identity decision.
 * Applies the Phase 9 precedence to rows the caller already holds in memory.
 * It does not insert, merge, or modify a product.
 */
const boundary = require("./isolatedProductIntelligence");
const { validateEan } = require("../productValidator");

const OUTCOMES = Object.freeze([
  "same_product",
  "second_offer",
  "candidate_review",
  "unmatched",
  "ambiguous",
]);

function text(value) {
  if (value == null) return "";
  return String(value).trim();
}

function validCode(value) {
  const checked = validateEan(value);
  if (!checked.ok || !checked.value) return "";
  return checked.value;
}

function codesOn(product) {
  return [validCode(product.ean), validCode(product.gtin)].filter(Boolean);
}

function productsWithCode(products, code) {
  if (!code) return [];
  return products.filter((product) => codesOn(product).includes(code));
}

function uniqueProducts(rows) {
  const seen = new Set();
  const unique = [];
  for (const product of rows) {
    if (seen.has(product.id)) continue;
    seen.add(product.id);
    unique.push(product);
  }
  return unique;
}

function brandOf(product) {
  return text(product.brand || product.manufacturer);
}

function productsWithBrandMpn(products, brand, mpn) {
  if (!brand || !mpn) return [];
  return products.filter((product) => brandOf(product) === brand && text(product.mpn) === mpn);
}

function decision(outcome, reason, products) {
  const ids = products.map((product) => product.id);
  return Object.freeze({
    outcome,
    reason,
    productId: ids.length === 1 ? ids[0] : null,
    productIds: Object.freeze(ids),
    isolated: boundary.describeBoundary().isolated,
  });
}

function decideIdentity(input, catalog) {
  const row = input || {};
  const products = Array.isArray(catalog?.products) ? catalog.products : [];
  const offers = Array.isArray(catalog?.offers) ? catalog.offers : [];
  const supplierId = text(row.supplierId);
  const supplierSku = text(row.supplierSku);
  const ean = validCode(row.ean);
  const gtin = validCode(row.gtin);
  const brand = text(row.brand);
  const mpn = text(row.mpn);

  const matchedOffers = supplierId && supplierSku
    ? offers.filter((offer) => text(offer.supplierId) === supplierId && text(offer.supplierSku) === supplierSku)
    : [];
  if (matchedOffers.length > 1) return decision("ambiguous", "duplicate_supplier_sku", []);

  const eanProducts = productsWithCode(products, ean);
  const gtinProducts = productsWithCode(products, gtin);
  if (eanProducts.length > 1 || gtinProducts.length > 1) {
    return decision("ambiguous", "multiple_code_matches", uniqueProducts([...eanProducts, ...gtinProducts]));
  }
  const codeProducts = uniqueProducts([...eanProducts, ...gtinProducts]);
  if (codeProducts.length > 1) return decision("ambiguous", "ean_gtin_conflict", codeProducts);
  const codeProduct = codeProducts[0] || null;

  const brandMpnProducts = productsWithBrandMpn(products, brand, mpn);
  if (codeProduct && brandMpnProducts.length > 0) {
    const agrees = brandMpnProducts.every((product) => product.id === codeProduct.id);
    if (!agrees) return decision("ambiguous", "ean_mpn_conflict", uniqueProducts([codeProduct, ...brandMpnProducts]));
  }

  const offer = matchedOffers[0] || null;
  if (offer && codeProduct && offer.productId !== codeProduct.id) {
    return decision("ambiguous", "offer_code_conflict", [codeProduct]);
  }
  if (offer && brandMpnProducts.length > 0 && brandMpnProducts.some((product) => product.id !== offer.productId)) {
    return decision("ambiguous", "offer_mpn_conflict", brandMpnProducts);
  }
  if (offer) return decision("same_product", "supplier_sku", products.filter((product) => product.id === offer.productId));

  if (codeProduct) return decision("second_offer", ean ? "valid_ean" : "valid_gtin", [codeProduct]);

  if (brand && mpn) {
    if (brandMpnProducts.length === 1) return decision("candidate_review", "brand_mpn", brandMpnProducts);
    if (brandMpnProducts.length > 1) return decision("ambiguous", "multiple_brand_mpn", brandMpnProducts);
    return decision("unmatched", "brand_mpn_absent", []);
  }

  if (mpn && !brand) return decision("unmatched", "mpn_without_brand", []);
  if (!supplierSku && !ean && !gtin && !brand && !mpn) return decision("unmatched", "missing_identifier", []);
  return decision("unmatched", "no_identifier_match", []);
}

module.exports = {
  OUTCOMES,
  decideIdentity,
};
