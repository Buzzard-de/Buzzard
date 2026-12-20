/**
 * In-process inventory availability bridge.
 * Uses the isolated product record and local supplier offer stock.
 * Does not open WMS/buzzard.db and never purchases stock.
 */
const { ok, fail } = require("./finalWaveEnvelope");

function saleableFromProduct(product) {
  if (!product) return 0;
  if (product.status === "ARCHIVED" || product.status === "DISCONTINUED" || product.status === "PAUSED") {
    return 0;
  }
  const offerStock = (product.supplierOffers || []).reduce((sum, offer) => sum + Math.max(0, offer.stock || 0), 0);
  const recordStock = Math.max(0, product.stock?.quantity || 0);
  return Math.max(recordStock, offerStock);
}

function getProductAvailability(product, query = {}) {
  if (!product) return fail("PRODUCT_NOT_FOUND", "Product is required");
  const requestedQuantity = query.quantity == null ? 1 : Number(query.quantity);
  if (!Number.isInteger(requestedQuantity) || requestedQuantity <= 0) {
    return fail("INVALID_QUANTITY", "Availability quantity must be a positive integer.");
  }

  const offers = (product.supplierOffers || []).map((offer) => {
    const quantity = Math.max(0, offer.stock || 0);
    const saleable = quantity > 0 && product.status !== "PAUSED" && product.status !== "ARCHIVED" && product.status !== "DISCONTINUED";
    return {
      productId: product.productId,
      supplierId: offer.supplierId,
      supplierOfferId: `${offer.supplierId}:${offer.supplierSku}`,
      supplierSku: offer.supplierSku,
      quantity,
      availableQuantity: quantity,
      saleableQuantity: saleable ? quantity : 0,
      reservedQuantity: 0,
      stockStatus: quantity <= 0 ? "OUT_OF_STOCK" : quantity <= 5 ? "LOW_STOCK" : "IN_STOCK",
      isStale: false,
      saleable,
      reason: saleable ? undefined : "NO_SALEABLE_STOCK",
    };
  });

  const saleableQuantity = saleableFromProduct(product);
  const available = saleableQuantity >= requestedQuantity && product.status !== "ARCHIVED" && product.status !== "DISCONTINUED";

  return ok(
    {
      productId: product.productId,
      sku: product.sku,
      ean: product.ean || product.gtin,
      requestedQuantity,
      saleableQuantity: available ? saleableQuantity : 0,
      available,
      offers,
      source: "isolated-product-store",
      wmsOpened: false,
      purchased: false,
      stockBuy: "BLOCKED",
    },
    available ? "AVAILABLE" : "UNAVAILABLE"
  );
}

module.exports = {
  saleableFromProduct,
  getProductAvailability,
};
