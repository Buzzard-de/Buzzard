/**
 * In-process sandbox HTTP gateway.
 * Dispatches channel-shaped requests locally. Never opens a socket.
 */

const { getChannelProfile, normalizeChannel } = module.require("./channels");
const { SANDBOX_HOST, assertSandboxHost } = module.require("./networkGuard");
const { fail, ok } = module.require("./errors");
const store = module.require("./store");

function parseSkuFromPath(pathname) {
  const parts = String(pathname || "")
    .split("/")
    .filter(Boolean);
  for (let i = parts.length - 1; i >= 0; i -= 1) {
    const part = decodeURIComponent(parts[i]);
    if (!["health", "price", "stock", "prices", "quantities", "orders", "order", "items", "units", "offers", "products", "product-offers", "inventory_item", "checkout-forms", "offer", "save", "read", "merchants"].includes(part)) {
      if (!part.startsWith("v") && part !== "listings" && part !== "2021-08-01" && part !== "sell" && part !== "inventory" && part !== "fulfillment" && part !== "sale" && part !== "retailer" && part !== "product_offer") {
        return part;
      }
    }
  }
  return "";
}

function dispatchSandboxHttp(request) {
  const channel = normalizeChannel(request.channel);
  if (!channel) {
    return fail("MARKETPLACE_NOT_FOUND", `Unknown marketplace channel: ${request.channel}`);
  }
  const profile = getChannelProfile(channel);
  const hostCheck = assertSandboxHost(request.host || SANDBOX_HOST);
  if (!hostCheck.ok) return hostCheck;

  const method = String(request.method || "GET").toUpperCase();
  const pathname = String(request.path || "/");
  const body = request.body && typeof request.body === "object" ? request.body : {};
  const sku = String(body.sku || parseSkuFromPath(pathname) || "").trim();

  store.logHttp({
    channel,
    mode: "sandbox",
    method,
    host: SANDBOX_HOST,
    path: pathname,
    status: 200,
    code: "SANDBOX_HTTP",
  });

  if (pathname.endsWith("/health") || pathname === `/${channel}/health`) {
    return ok({
      channel,
      healthy: true,
      transport: "in-process-sandbox-http",
      host: SANDBOX_HOST,
      live: false,
      published: false,
      networkCalls: false,
    }, "SANDBOX_HEALTHY");
  }

  if (
    pathname.includes("/orders") ||
    pathname.includes("/order/") ||
    pathname.endsWith("/order") ||
    pathname.includes("/checkout-forms") ||
    pathname.includes("/order/read")
  ) {
    if (method === "POST" && body.marketplaceOrderId) {
      const order = {
        marketplaceOrderId: String(body.marketplaceOrderId),
        sku: body.sku || null,
        quantity: Number(body.quantity || 1),
        status: body.status || "PAID",
        sandbox: true,
        live: false,
        published: false,
      };
      store.upsertOrder({
        channel,
        marketplace_order_id: order.marketplaceOrderId,
        payload_json: JSON.stringify(order),
        status: order.status,
      });
      return ok({ channel, order, live: false, published: false }, "SANDBOX_ORDER_SEEDED");
    }
    return ok({
      channel,
      orders: store.listOrders(channel),
      live: false,
      published: false,
    }, "SANDBOX_ORDERS");
  }

  if (!sku && method !== "GET") {
    return fail("VALIDATION_FAILED", "sku is required for sandbox product, price, and stock calls");
  }

  if (pathname.includes("/price") || pathname.endsWith("/prices")) {
    const price = Number(body.price);
    const currency = String(body.currency || profile.defaultCurrency);
    if (!Number.isFinite(price) || price <= 0) {
      return fail("VALIDATION_FAILED", "price must be a positive number");
    }
    store.upsertPrice({ channel, sku, price, currency });
    const existing = store.getProduct(channel, sku);
    if (existing) {
      store.upsertProduct({
        channel,
        sku,
        title: existing.title || sku,
        ean: existing.ean || null,
        payload_json: JSON.stringify({ ...existing, price, currency, live: false, published: false }),
      });
    }
    return ok({
      channel,
      sku,
      price,
      currency,
      chargeable: false,
      live: false,
      published: false,
      http: { method, host: SANDBOX_HOST, path: pathname },
    }, "SANDBOX_PRICE_SYNCED");
  }

  if (pathname.includes("/stock") || pathname.endsWith("/quantities")) {
    const quantity = Number(body.quantity ?? body.stock);
    if (!Number.isFinite(quantity) || quantity < 0) {
      return fail("VALIDATION_FAILED", "quantity must be zero or a positive number");
    }
    store.upsertStock({ channel, sku, quantity: Math.floor(quantity) });
    const existing = store.getProduct(channel, sku);
    if (existing) {
      store.upsertProduct({
        channel,
        sku,
        title: existing.title || sku,
        ean: existing.ean || null,
        payload_json: JSON.stringify({ ...existing, stock: Math.floor(quantity), live: false, published: false }),
      });
    }
    return ok({
      channel,
      sku,
      quantity: Math.floor(quantity),
      publishedQuantity: 0,
      live: false,
      published: false,
      http: { method, host: SANDBOX_HOST, path: pathname },
    }, "SANDBOX_STOCK_SYNCED");
  }

  if (method === "GET" && !sku) {
    return ok({
      channel,
      products: store.listProducts(channel),
      live: false,
      published: false,
    }, "SANDBOX_PRODUCTS");
  }

  const title = String(body.title || sku);
  const product = {
    channel,
    sku,
    title,
    description: body.description || `${sku} sandbox listing`,
    ean: body.ean || null,
    price: body.price != null ? Number(body.price) : null,
    currency: body.currency || profile.defaultCurrency,
    stock: body.stock != null ? Number(body.stock) : 0,
    marketId: body.marketId || profile.defaultMarket,
    status: "DRAFT",
    sandbox: true,
    live: false,
    published: false,
  };
  store.upsertProduct({
    channel,
    sku,
    title,
    ean: product.ean,
    payload_json: JSON.stringify(product),
  });
  if (product.price != null && Number.isFinite(product.price) && product.price > 0) {
    store.upsertPrice({ channel, sku, price: product.price, currency: product.currency });
  }
  if (Number.isFinite(product.stock) && product.stock >= 0) {
    store.upsertStock({ channel, sku, quantity: Math.floor(product.stock) });
  }
  return ok({
    channel,
    product,
    live: false,
    published: false,
    http: { method, host: SANDBOX_HOST, path: pathname },
  }, "SANDBOX_PRODUCT_SYNCED");
}

module.exports = {
  dispatchSandboxHttp,
  parseSkuFromPath,
};
