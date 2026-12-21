/**
 * Inventory availability bridge.
 * Prefers the G03 persistent inventory store when that isolated store has the product.
 * Falls back to the isolated product record only when no persistent stock row exists.
 * Does not open WMS/buzzard.db and never purchases stock.
 */
const { ok, fail } = module.require("./finalWaveEnvelope");
const persistentBridge = module.require("../inventory-engine/persistentBridge");

function saleableFromProduct(product) {
  if (!product) return 0;
  if (product.status === "ARCHIVED" || product.status === "DISCONTINUED" || product.status === "PAUSED") {
    return 0;
  }
  const offerStock = (product.supplierOffers || []).reduce((sum, offer) => sum + Math.max(0, offer.stock || 0), 0);
  const recordStock = Math.max(0, product.stock?.quantity || 0);
  return Math.max(recordStock, offerStock);
}

function blockedProduct(product) {
  return product.status === "ARCHIVED" || product.status === "DISCONTINUED" || product.status === "PAUSED";
}

function fromPersistentStore(product, requestedQuantity) {
  const persistent = persistentBridge.readPersistentAvailability({
    productId: product.productId,
    sku: product.sku,
    ean: product.ean || product.gtin,
    quantity: requestedQuantity,
  });
  if (!persistent || persistent.ok !== true || !persistent.data) return null;

  const blocked = blockedProduct(product);
  const saleableQuantity = blocked ? 0 : Math.max(0, Number(persistent.data.saleableQuantity) || 0);
  const available = !blocked && saleableQuantity >= requestedQuantity;
  return ok(
    {
      productId: product.productId,
      sku: product.sku,
      ean: product.ean || product.gtin,
      requestedQuantity,
      saleableQuantity: available ? saleableQuantity : 0,
      available,
      offers: persistent.data.offers || [],
      source: "g03-persistent-inventory",
      persistent: true,
      fallback: false,
      liveStock: false,
      wmsOpened: false,
      purchased: false,
      stockBuy: "BLOCKED",
    },
    available ? "AVAILABLE" : "UNAVAILABLE"
  );
}

function getProductAvailability(product, query = {}) {
  if (!product) return fail("PRODUCT_NOT_FOUND", "Product is required");
  const requestedQuantity = query.quantity == null ? 1 : Number(query.quantity);
  if (!Number.isInteger(requestedQuantity) || requestedQuantity <= 0) {
    return fail("INVALID_QUANTITY", "Availability quantity must be a positive integer.");
  }

  const persistent = fromPersistentStore(product, requestedQuantity);
  if (persistent) return persistent;

  const offers = (product.supplierOffers || []).map((offer) => {
    const quantity = Math.max(0, offer.stock || 0);
    const saleable = quantity > 0 && !blockedProduct(product);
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
      persistent: false,
      fallback: true,
      liveStock: false,
      stockKind: "isolated-product-snapshot",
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
