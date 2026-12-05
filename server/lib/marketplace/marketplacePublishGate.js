/**
 * T-10.3 marketplace publish readiness.
 * Uses the sandbox channel list, the commercial quote, and the stock check.
 * Dry-run is the default. No listing is created and no marketplace host is called.
 */
const crypto = require("crypto");
const { CHANNELS, createConnector } = require("./marketplaceConnectorRegistry");
const { LANGUAGE } = require("./europe/categoryInventory");
const { validateGtin, validateMpn } = require("../supplier/supplierIdentity");
const { quoteCommercialPrice, evaluateCommercialStock } = require("../commerce/commercialCore");
const { PRODUCTION_SAFETY_LOCK } = require("../commerce/productionSafetyLock");
const { checkProductionSafety } = require("../pim/productionSafetyGate");
const { evaluateEgress } = require("../security/egressPolicy");

const ARM_FLAG = "BUZZARD_MARKETPLACE_PUBLISH_ARMED";
const HOST_FLAG = "BUZZARD_MARKETPLACE_PUBLISH_HOST";
const SECRET_KEYS = /api.?key|authorization|secret|token|password|oauth|email|name|address|phone|customer/i;

const terminal = new Map();
const pending = new Map();
const auditLog = [];

function scrub(value, secret) {
  if (!secret || value == null) return value;
  const encoded = JSON.stringify(value);
  if (!encoded.includes(secret)) return value;
  return JSON.parse(encoded.split(secret).join("[REDACTED]"));
}

function publicCopy(entry) {
  const copy = {};
  for (const [key, field] of Object.entries(entry || {})) {
    if (SECRET_KEYS.test(key)) continue;
    copy[key] = field;
  }
  return copy;
}

function recordAudit(entry, secret) {
  auditLog.push(scrub(publicCopy(entry), secret));
  if (auditLog.length > 200) auditLog.shift();
}

function armed(request) {
  if (request.marketplacePublishArmed !== undefined) return request.marketplacePublishArmed === true;
  return process.env[ARM_FLAG] === "1";
}

function dryRunRequested(request) {
  if (request.dryRun !== undefined) return request.dryRun !== false;
  return process.env.BUZZARD_MARKETPLACE_PUBLISH_DRY_RUN !== "0";
}

function secretOf(request) {
  return request.oauthToken || request.apiKey || request.secret || "";
}

function evaluatePublishSafety(lock = PRODUCTION_SAFETY_LOCK) {
  if (lock !== true) return { ok: false, code: "production_safety_lock" };
  const safety = checkProductionSafety();
  if (!safety.ok) {
    if (safety.issues.some((issue) => String(issue).includes("SALES_ENABLED"))) return { ok: false, code: "sales_locked" };
    return { ok: false, code: "production_safety_blocked" };
  }
  if (process.env.REAL_SUPPLIER_LIVE_IMPORT === "1") return { ok: false, code: "supplier_live_import_locked" };
  return { ok: true };
}

function listSandboxCoverage() {
  return CHANNELS.map((channel) => ({
    id: channel.id,
    display: channel.display,
    countries: [...channel.countries],
    countryCount: channel.countries.length,
    allEu27: false,
    live: false,
  }));
}

function channelOf(channelId) {
  return CHANNELS.find((channel) => channel.id === channelId) || null;
}

function operationKey(product, channelId, country) {
  const body = [product.id, product.sku, channelId, country, product.price, product.stock].join("|");
  return `mkt_${crypto.createHash("sha256").update(body).digest("hex").slice(0, 24)}`;
}

function pendingKey(product, channelId, country) {
  return `${channelId}:${country}:${product.id}`;
}

function baseResult(request, code, extra = {}) {
  return {
    ok: false,
    code,
    channel: request.channel || null,
    country: request.country ? String(request.country).toUpperCase() : null,
    productId: request.product?.id || null,
    sku: request.product?.sku || null,
    live: false,
    liveVerified: false,
    listingCreated: false,
    listingModified: false,
    listingDeleted: false,
    priceChanged: false,
    stockReserved: false,
    purchased: false,
    orderCreated: false,
    duplicateOperation: false,
    retryAllowed: false,
    networkAttempted: false,
    uncertain: false,
    idempotencyKey: extra.idempotencyKey || null,
    ...extra,
    live: false,
    liveVerified: false,
    listingCreated: false,
    listingModified: false,
    listingDeleted: false,
    priceChanged: false,
    stockReserved: false,
    purchased: false,
    orderCreated: false,
    networkAttempted: false,
  };
}

function block(request, code, extra = {}) {
  const secret = secretOf(request);
  const result = scrub(baseResult(request, code, extra), secret);
  recordAudit({
    code,
    channel: result.channel,
    country: result.country,
    productId: result.productId,
    listingCreated: false,
  }, secret);
  return result;
}

function remember(request, key, scope, result) {
  const secret = secretOf(request);
  const safe = scrub(result, secret);
  terminal.set(key, safe);
  if (safe.uncertain === true) pending.set(scope, safe);
  recordAudit({
    code: safe.code,
    channel: safe.channel,
    country: safe.country,
    productId: safe.productId,
    listingCreated: false,
    uncertain: safe.uncertain === true,
  }, secret);
  return safe;
}

function validateProduct(product) {
  if (!product || product.persisted !== true || typeof product.id !== "string" || !product.id.startsWith("pim_")) {
    return "missing_product";
  }
  const sku = String(product.sku || "").trim();
  if (sku.length < 2 || sku.length > 64) return "invalid_sku";
  if (!product.title || String(product.title).trim().length < 3) return "invalid_title";
  if (!product.description || String(product.description).trim().length < 10) return "invalid_description";
  const images = Array.isArray(product.images) ? product.images : [];
  if (images.length === 0 || images.some((image) => typeof image !== "string" || !image.startsWith("https://"))) {
    return "invalid_images";
  }
  if (!product.categoryId || !product.category) return "invalid_category";
  if (!product.brand || String(product.brand).trim().length < 2) return "missing_brand";
  const gtin = validateGtin(product.gtin);
  if (!gtin.ok) return gtin.code === "missing_gtin" ? "missing_gtin" : "invalid_gtin";
  const mpn = validateMpn(product.mpn);
  if (!mpn.ok) return "invalid_mpn";
  if (!product.attributes || typeof product.attributes !== "object" || Array.isArray(product.attributes)) {
    return "invalid_attributes";
  }
  if (product.currency !== "EUR") return "invalid_currency";
  if (!Number.isFinite(Number(product.price)) || Number(product.price) <= 0) return "invalid_price";
  if (!Number.isInteger(product.stock) || product.stock < 0) return "invalid_stock";
  return null;
}

function validateMapping(product, channel, country, request) {
  const mapping = product.categoryMappings?.[channel.id];
  if (!mapping || mapping.categoryId == null || mapping.categoryId === "") return "unmapped_category";
  if (request.marketplaceCategoryId !== mapping.categoryId) return "category_mismatch";
  if (mapping.country && mapping.country !== country) return "category_mismatch";
  const allowed = new Set(mapping.allowedAttributes || []);
  const required = mapping.requiredAttributes || [];
  for (const name of Object.keys(product.attributes)) {
    if (!allowed.has(name)) return "unsupported_attribute";
  }
  for (const name of required) {
    if (product.attributes[name] == null || product.attributes[name] === "") return "invalid_attributes";
  }
  const language = (LANGUAGE[country] || [])[0];
  const copy = language ? product.localized?.[language] : null;
  if (!language || !copy || String(copy.title || "").trim().length < 3 || String(copy.description || "").trim().length < 10) {
    return "invalid_localized_content";
  }
  return null;
}

function validateCommercial(product, country) {
  const quote = quoteCommercialPrice({
    supplierCost: product.supplierCost,
    shippingCost: product.shippingCost,
    marketplaceFee: product.marketplaceFee,
    paymentFee: product.paymentFee,
    returnReserve: product.returnReserve,
    otherCost: product.otherCost,
    comparableMarketPrice: product.comparableMarketPrice,
    category: product.category,
    country,
  });
  if (!quote.ok || quote.finalRecommendedPrice == null) return { code: "price_not_viable", quote };
  if (Number(product.price) !== Number(quote.finalRecommendedPrice)) return { code: "stale_price", quote };
  const stock = evaluateCommercialStock({
    supplierStock: product.inventory?.supplierStock,
    reservedStock: product.inventory?.reservedStock,
    updatedAt: product.inventory?.updatedAt,
  });
  if (!stock.fresh || stock.stale) return { code: "stale_stock", quote, stock };
  if (!stock.sellable || stock.availableStock !== product.stock) return { code: "inconsistent_stock", quote, stock };
  return { code: null, quote, stock };
}

async function previewMarketplacePublication(request = {}, options = {}) {
  const safety = evaluatePublishSafety();
  if (!safety.ok) return block(request, safety.code);
  const country = String(request.country || "").toUpperCase();
  const channel = channelOf(request.channel);
  if (!channel) return block(request, "channel_unknown");
  if (!country || !channel.countries.includes(country)) return block(request, "country_not_supported");
  const invalid = validateProduct(request.product);
  if (invalid) return block(request, invalid);
  const mapping = validateMapping(request.product, channel, country, request);
  if (mapping) return block(request, mapping);
  const commercial = validateCommercial(request.product, country);
  if (commercial.code) return block(request, commercial.code);

  const key = operationKey(request.product, channel.id, country);
  const scope = pendingKey(request.product, channel.id, country);
  if (pending.has(scope)) {
    return { ...pending.get(scope), duplicateOperation: true, retryAllowed: false, networkAttempted: false };
  }
  if (!dryRunRequested(request) && !armed(request)) return block(request, "marketplace_publish_not_armed", { idempotencyKey: key });
  if (terminal.has(key)) {
    return { ...terminal.get(key), duplicateOperation: true, retryAllowed: false, networkAttempted: false };
  }

  if (!dryRunRequested(request)) {
    const host = String(request.approvedHost || process.env[HOST_FLAG] || "").trim().toLowerCase();
    if (!host) return block(request, "marketplace_host_not_approved", { idempotencyKey: key });
    const decision = evaluateEgress({
      destinationUrl: `https://${host}/v1/listings`,
      payload: { classification: "public" },
    });
    if (!decision.allowed) {
      return remember(request, key, scope, baseResult(request, "egress_denied", {
        idempotencyKey: key,
        egressCode: decision.code,
        status: "blocked",
      }));
    }
    return remember(request, key, scope, baseResult(request, "live_publish_not_verified", {
      idempotencyKey: key,
      status: "blocked",
    }));
  }

  if (typeof options.transport === "function") {
    let response;
    try {
      response = await options.transport({ idempotencyKey: key, channel: channel.id, country });
    } catch (error) {
      const uncertain = error?.name === "AbortError" || error?.code === "timeout" || error?.uncertain === true;
      return remember(request, key, scope, baseResult(request, uncertain ? "pending_reconciliation" : "marketplace_unavailable", {
        idempotencyKey: key,
        uncertain,
        status: uncertain ? "pending_reconciliation" : "failed",
      }));
    }
    if (response?.uncertain === true || response?.status === 202) {
      return remember(request, key, scope, baseResult(request, "pending_reconciliation", {
        idempotencyKey: key,
        uncertain: true,
        status: "pending_reconciliation",
      }));
    }
    if (response?.rejected === true || Number(response?.status) >= 400) {
      return remember(request, key, scope, baseResult(request, "marketplace_rejected", {
        idempotencyKey: key,
        status: "rejected",
      }));
    }
  }

  const connector = createConnector(channel.id);
  const decision = await connector.publishListing({
    sku: request.product.sku,
    title: request.product.localized[(LANGUAGE[country] || [])[0]].title,
    gtin: request.product.gtin,
    mpn: request.product.mpn,
    image_link: request.product.images[0],
    country,
  });
  return remember(request, key, scope, baseResult(request, "dry_run", {
    ok: decision.live !== true && decision.code !== "HUMAN_APPROVAL_REQUIRED",
    idempotencyKey: key,
    connectorCode: decision.code,
    status: "preview",
    quote: commercial.quote.finalRecommendedPrice,
    availableStock: commercial.stock.availableStock,
  }));
}

function getMarketplacePublishAudit() {
  return auditLog.map((entry) => ({ ...entry }));
}

function clearMarketplacePublishState() {
  terminal.clear();
  pending.clear();
  auditLog.length = 0;
}

module.exports = {
  ARM_FLAG,
  HOST_FLAG,
  previewMarketplacePublication,
  listSandboxCoverage,
  evaluatePublishSafety,
  getMarketplacePublishAudit,
  clearMarketplacePublishState,
};
