/** P1 catalog platform core — order prep mock + platform status (P1-11). */

const orderManagement = require("./orderManagement");
const { isSalesEnabled } = require("./salesMode");
const productStore = require("./productStore");
const supplierAdapter = require("./adapters/supplierAdapter");
const priceStockQueue = require("./priceStockQueue");
const productAi = require("./productAi");

function isEnabled() {
  return process.env.BUZZARD_P1_CATALOG !== "0";
}

function getPlatformStatus() {
  const products = productStore.listProducts();
  return {
    enabled: isEnabled(),
    catalog_mode: !isSalesEnabled(),
    sales_enabled: isSalesEnabled(),
    product_count: products.length,
    active_products: products.filter((p) => p.status === "active").length,
    price_stock_queue: priceStockQueue.listQueue(null, 5).length,
    ai_review_pending: productAi.listReviews("pending", 100).length,
    adapters: supplierAdapter.listAdapters(),
    order_management: orderManagement.isEnabled(),
    message: isSalesEnabled()
      ? "Sales enabled — verify this is intentional."
      : "Catalog mode active — checkout and real supplier dispatch remain disabled.",
  };
}

function seedMockOrder(options = {}) {
  if (!isSalesEnabled()) {
    return {
      ok: false,
      error: "Fake orders are blocked while sales are disabled",
      code: "sales_disabled",
      status: 403,
      created: false,
    };
  }
  return { ok: false, error: "mock_orders_disabled_when_sales_enabled", status: 403 };
}

module.exports = {
  isEnabled,
  getPlatformStatus,
  seedMockOrder,
};
