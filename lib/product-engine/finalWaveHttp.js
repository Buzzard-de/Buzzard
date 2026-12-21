/**
 * HTTP dispatcher for /api/final-wave/products.
 * Usable from the plugin and from tests without mounting server.js.
 */
const runtime = module.require("./finalWaveRuntime");
const { fail } = module.require("./finalWaveEnvelope");

const PREFIX = "/api/final-wave/products";

function statusFor(result) {
  if (result.ok) {
    if (result.code === "PRODUCT_CREATED") return 201;
    return 200;
  }
  if (result.code === "PRODUCT_NOT_FOUND") return 404;
  if (result.code === "PRODUCT_EXISTS" || result.code === "DUPLICATE_SKU" || result.code === "DUPLICATE_EAN") return 409;
  if (
    result.code === "PROTECTED_PATH_REFUSED" ||
    result.code === "COMMERCIAL_ACTION_BLOCKED" ||
    result.code === "STOCK_BUY_BLOCKED" ||
    result.code === "REAL_PURCHASE_BLOCKED"
  ) {
    return 403;
  }
  if (result.code === "ISOLATED_PATH_REQUIRED") return 403;
  return 400;
}

function parsePath(pathname) {
  const path = String(pathname || "").split("?")[0];
  if (path === PREFIX || path === `${PREFIX}/`) return { kind: "collection" };
  if (!path.startsWith(`${PREFIX}/`)) return { kind: "unknown" };
  const rest = path.slice(PREFIX.length + 1).split("/").filter(Boolean);
  if (rest[0] === "validate" && rest.length === 1) return { kind: "validate" };
  if (rest[0] === "status" && rest.length === 1) return { kind: "status" };
  if (rest.length === 1) return { kind: "item", id: decodeURIComponent(rest[0]) };
  if (rest.length === 2) return { kind: rest[1], id: decodeURIComponent(rest[0]) };
  return { kind: "unknown" };
}

function dispatchFinalWaveProductRequest(input = {}) {
  const method = String(input.method || "GET").toUpperCase();
  const parsed = parsePath(input.path || input.pathname || "");
  const body = input.body && typeof input.body === "object" ? input.body : {};
  const query = input.query && typeof input.query === "object" ? input.query : {};

  if (parsed.kind === "unknown") {
    const result = fail("NOT_FOUND", "Unknown final-wave product route");
    return { status: 404, body: result };
  }

  if (parsed.kind === "status" && method === "GET") {
    const result = runtime.safetyStatus();
    return { status: 200, body: result };
  }

  if (parsed.kind === "collection" && method === "GET") {
    const result = runtime.listProducts();
    return { status: statusFor(result), body: result };
  }

  if (parsed.kind === "collection" && method === "POST") {
    if (body.action) {
      const result = runtime.refuseCommercialAction(body.action);
      return { status: statusFor(result), body: result };
    }
    const result = runtime.createProduct(body.product || body);
    return { status: statusFor(result), body: result };
  }

  if (parsed.kind === "validate" && !parsed.id && (method === "POST" || method === "GET")) {
    const result = runtime.validateStoredOrPayload(body.productId || query.productId, body.product || body);
    return { status: statusFor(result), body: result };
  }

  if (parsed.kind === "validate" && parsed.id && (method === "POST" || method === "GET")) {
    const result = runtime.validateStoredOrPayload(parsed.id);
    return { status: statusFor(result), body: result };
  }

  if (parsed.kind === "item" && method === "GET") {
    const result = runtime.getProduct(parsed.id);
    return { status: statusFor(result), body: result };
  }

  if (parsed.kind === "item" && (method === "PATCH" || method === "PUT" || method === "POST")) {
    if (body.action) {
      const result = runtime.refuseCommercialAction(body.action);
      return { status: statusFor(result), body: result };
    }
    const result = runtime.updateProduct(parsed.id, body.product || body, false);
    return { status: statusFor(result), body: result };
  }

  if (parsed.kind === "lifecycle" && method === "POST") {
    const result = runtime.setLifecycle(parsed.id, body.status);
    return { status: statusFor(result), body: result };
  }

  if (parsed.kind === "category" && method === "POST") {
    const result = runtime.setCategory(parsed.id, body.categoryId, body.subcategoryId);
    return { status: statusFor(result), body: result };
  }

  if (parsed.kind === "attributes" && method === "GET") {
    const result = runtime.readAttributes(parsed.id);
    return { status: statusFor(result), body: result };
  }

  if (parsed.kind === "attributes" && (method === "POST" || method === "PATCH" || method === "PUT")) {
    const result = runtime.setAttributes(parsed.id, body.attributes || body);
    return { status: statusFor(result), body: result };
  }

  if (parsed.kind === "pim" && method === "GET") {
    const result = runtime.mapPim(parsed.id);
    return { status: statusFor(result), body: result };
  }

  if ((parsed.kind === "offers" || parsed.kind === "supplier-offers") && method === "GET") {
    const result = runtime.listOffers(parsed.id);
    return { status: statusFor(result), body: result };
  }

  if (parsed.kind === "availability" && method === "GET") {
    const result = runtime.readAvailability(parsed.id, { quantity: query.quantity ? Number(query.quantity) : 1 });
    return { status: statusFor(result), body: result };
  }

  if ((parsed.kind === "marketplace" || parsed.kind === "marketplace-export") && method === "GET") {
    const result = runtime.exportMarketplace(parsed.id, { channel: query.channel, marketId: query.marketId });
    return { status: statusFor(result), body: result };
  }

  if (parsed.id && ["purchase", "buy", "order", "pay", "payment", "label", "publish"].includes(parsed.kind)) {
    const result = runtime.refuseCommercialAction(parsed.kind);
    return { status: statusFor(result), body: result };
  }

  const result = fail("METHOD_NOT_ALLOWED", `${method} is not allowed on this product route`);
  return { status: 405, body: result };
}

function send(res, status, body) {
  if (typeof res.status === "function" && typeof res.json === "function") {
    return res.status(status).json(body);
  }
  res.statusCode = status;
  res.setHeader?.("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(body));
}

function handlePluginRequest(req, res) {
  const dispatched = dispatchFinalWaveProductRequest({
    method: req.method,
    path: req.path || req.url,
    body: req.body,
    query: req.query,
  });
  return send(res, dispatched.status, dispatched.body);
}

module.exports = {
  PREFIX,
  dispatchFinalWaveProductRequest,
  handlePluginRequest,
  parsePath,
  statusFor,
};
