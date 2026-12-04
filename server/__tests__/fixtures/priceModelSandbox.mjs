/**
 * In-memory price and VAT model for Batch 18 tests.
 * Not imported by production code. Does not open a database.
 */

export const VAT_STATUS = Object.freeze({
  KNOWN: "KNOWN",
  UNKNOWN: "UNKNOWN",
  EXEMPT: "EXEMPT",
});

function clone(state) {
  return structuredClone(state);
}

export function createSandbox() {
  return { products: [], offers: [], markets: [], events: [], overrides: [] };
}

export function addProduct(state, product) {
  const next = clone(state);
  next.products.push({
    id: product.id,
    sku: product.sku,
    ean: product.ean || null,
    retailAmount: product.retailAmount ?? null,
    retailCurrency: product.retailCurrency || null,
  });
  return next;
}

function findProductByEan(state, ean) {
  if (!ean) return null;
  return state.products.find((product) => product.ean === ean) || null;
}

function findOffer(state, supplierId, supplierSku) {
  return state.offers.find((offer) => offer.supplierId === supplierId && offer.supplierSku === supplierSku) || null;
}

export function addOffer(state, offer) {
  const next = clone(state);
  const vatStatus = offer.vatStatus || VAT_STATUS.UNKNOWN;
  let vatRate = null;
  if (vatStatus === VAT_STATUS.KNOWN) vatRate = offer.vatRate;
  const row = {
    supplierId: offer.supplierId,
    supplierSku: offer.supplierSku,
    productId: offer.productId,
    purchaseAmount: offer.purchaseAmount ?? null,
    purchaseCurrency: offer.purchaseCurrency || null,
    priceBasis: offer.priceBasis || "UNKNOWN",
    recommendedAmount: offer.recommendedAmount ?? null,
    recommendedCurrency: offer.recommendedCurrency || null,
    vatStatus,
    vatRate,
  };
  const existing = findOffer(next, offer.supplierId, offer.supplierSku);
  if (existing) {
    existing.purchaseAmount = row.purchaseAmount;
    existing.purchaseCurrency = row.purchaseCurrency;
    existing.priceBasis = row.priceBasis;
    existing.vatStatus = row.vatStatus;
    existing.vatRate = row.vatRate;
    next.events.push({ type: "offer_updated", supplierSku: offer.supplierSku });
    return next;
  }
  next.offers.push(row);
  next.events.push({ type: "offer_added", supplierSku: offer.supplierSku });
  return next;
}

export function resolveMarketVat(marketRates, country) {
  if (country == null || String(country).trim() === "") {
    return { ok: false, code: "empty_country" };
  }
  const code = String(country).toUpperCase();
  if (!Object.prototype.hasOwnProperty.call(marketRates, code)) {
    return { ok: false, code: "unknown_country", country: code };
  }
  return {
    ok: true,
    country: code,
    vatStatus: VAT_STATUS.KNOWN,
    vatRate: marketRates[code] * 100,
    basis: "fraction_to_percent",
  };
}

export function setMarketPrice(state, row) {
  const next = clone(state);
  next.markets.push({
    productId: row.productId,
    country: row.country,
    retailAmount: row.retailAmount,
    retailCurrency: row.retailCurrency,
    vatStatus: row.vatStatus,
    vatRate: row.vatStatus === VAT_STATUS.KNOWN ? row.vatRate : null,
  });
  return next;
}

export function matchIncoming(state, incoming) {
  if (incoming.name && !incoming.ean && !incoming.supplierSku) {
    return { matched: false, reason: "name_is_not_an_identifier" };
  }
  if (!incoming.supplierSku && !incoming.ean) {
    return { matched: false, reason: "missing_identifier" };
  }
  const offer = incoming.supplierId && incoming.supplierSku
    ? findOffer(state, incoming.supplierId, incoming.supplierSku)
    : null;
  if (offer) return { matched: true, by: "supplier_sku", productId: offer.productId };
  const product = findProductByEan(state, incoming.ean);
  if (product) return { matched: true, by: "ean", productId: product.id };
  return { matched: false, reason: "unmatched" };
}

export function applyImport(state, record) {
  if (state.events.some((event) => event.key === record.key)) {
    return { ok: true, state, idempotent: true };
  }
  if (record.fail) return { ok: false, state, error: "import_failed" };
  const product = findProductByEan(state, record.ean);
  if (!product) return { ok: false, state, error: "unmatched_ean" };
  const retailBefore = product.retailAmount;
  const next = addOffer(state, record);
  const after = next.products.find((item) => item.id === product.id);
  if (after.retailAmount !== retailBefore) {
    throw new Error("purchase_overwrote_retail");
  }
  if (record.purchaseCurrency && after.retailCurrency && record.purchaseCurrency !== after.retailCurrency) {
    next.events.push({ type: "currency_mismatch", key: record.key });
  }
  next.events.push({ type: "import", key: record.key });
  return { ok: true, state: next, idempotent: false };
}

export function rollback(snapshot) {
  return clone(snapshot);
}

export function recordOverride(state, override) {
  if (!override.actorId || override.oldValue === undefined || override.newValue === undefined || !override.changedAt || !override.reason) {
    return { ok: false, state, error: "incomplete_override" };
  }
  const next = clone(state);
  next.overrides.push({ ...override });
  return { ok: true, state: next };
}
