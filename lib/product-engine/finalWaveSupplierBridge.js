/**
 * In-process supplier offer bridge. Reads local product offers only.
 * Live supplier calls and stock buy stay blocked.
 */
const { ok, fail } = module.require("./finalWaveEnvelope");

function listSupplierOffers(product) {
  if (!product) return fail("PRODUCT_NOT_FOUND", "Product is required");
  const offers = Array.isArray(product.supplierOffers) ? product.supplierOffers : [];
  return ok(
    {
      productId: product.productId,
      sku: product.sku,
      offers,
      count: offers.length,
      source: "product-record",
      liveSupplierCall: false,
    },
    "SUPPLIER_OFFERS_LOCAL"
  );
}

function selectBestSupplierOffer(product, market) {
  if (!product) return fail("PRODUCT_NOT_FOUND", "Product is required");
  const offers = (product.supplierOffers || []).filter((o) => o.stock > 0);
  if (!offers.length) return fail("NO_SELECTABLE_SUPPLIER", "No in-stock supplier offer");

  const maxStock = Math.max(...offers.map((o) => o.stock), 1);
  const minPrice = Math.min(...offers.map((o) => o.supplierPrice).filter((p) => p > 0), Infinity);
  const preferredRegions = market?.supplierRegions || [];

  let best = null;
  for (const offer of offers) {
    const reasons = [];
    let score = 0;
    const stockScore = offer.stock / maxStock;
    score += stockScore * 0.25;
    reasons.push(`stock:${stockScore.toFixed(2)}`);
    const priceScore = offer.supplierPrice > 0 && minPrice < Infinity ? minPrice / offer.supplierPrice : 0.5;
    score += priceScore * 0.3;
    reasons.push(`price:${priceScore.toFixed(2)}`);
    const leadDays = offer.leadTimeDays ?? 7;
    const leadScore = Math.max(0, 1 - leadDays / 30);
    score += leadScore * 0.15;
    reasons.push(`leadTime:${leadScore.toFixed(2)}`);
    const reliabilityScore = offer.reliabilityScore ?? 0.5;
    score += reliabilityScore * 0.2;
    reasons.push(`reliability:${reliabilityScore.toFixed(2)}`);
    const margin =
      product.pricing?.customerPrice > 0
        ? (product.pricing.customerPrice - offer.supplierPrice) / product.pricing.customerPrice
        : 0;
    const marginScore = Math.max(0, Math.min(1, margin));
    score += marginScore * 0.1;
    reasons.push(`margin:${marginScore.toFixed(2)}`);
    if (preferredRegions.length && offer.shippingRegions?.some((r) => preferredRegions.includes(r))) {
      score += 0.1;
      reasons.push("region:preferred");
    }
    if (!best || score > best.score) best = { offer, score, reasons };
  }

  return ok(
    {
      productId: product.productId,
      supplierId: best.offer.supplierId,
      sku: best.offer.supplierSku || product.sku,
      cost: best.offer.supplierPrice,
      stock: best.offer.stock,
      score: best.score,
      reasons: best.reasons,
      source: "selection:dry-run",
      purchased: false,
    },
    "SUPPLIER_SELECTED_DRY_RUN"
  );
}

function requestSupplierStockBuy() {
  return fail("STOCK_BUY_BLOCKED", "STOCK_BUY remains BLOCKED", {
    data: { purchased: false, stockBuy: "BLOCKED" },
    purchased: false,
  });
}

function purchaseFromSupplier() {
  return fail("REAL_PURCHASE_BLOCKED", "No real supplier purchase in this wave", {
    data: { purchased: false, realMoneyMovement: false },
    purchased: false,
  });
}

module.exports = {
  listSupplierOffers,
  selectBestSupplierOffer,
  requestSupplierStockBuy,
  purchaseFromSupplier,
};
