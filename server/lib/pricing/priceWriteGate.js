/**
 * T-5.2 controlled price write.
 * Uses the existing commercial quote and the marketplace sandbox adapter.
 * Dry-run is the default. No customer price is changed and no live host is called.
 */
const crypto = require("crypto");
const { quoteCommercialPrice } = require("../commerce/commercialCore");
const { MIN_NET_PROFIT_EUR } = require("../commerce/pricingPolicy");
const { PRODUCTION_SAFETY_LOCK } = require("../commerce/productionSafetyLock");
const { checkProductionSafety } = require("../pim/productionSafetyGate");
const { AB27 } = require("../commerce/ab27Tax");
const { VALID_CURRENCIES } = require("../pim/priceStockSafety");
const { CHANNELS, createConnector } = require("../marketplace/marketplaceConnectorRegistry");
const { evaluateEgress } = require("../security/egressPolicy");

const ARM_FLAG = "BUZZARD_PRICE_WRITE_ARMED";
const PRODUCT_FLAG = "BUZZARD_PRICE_WRITE_PRODUCTS";
const EXTERNAL_PRICE_URL = "https://pricing.marketplace.invalid/v1/prices";
const SECRET_KEYS = /api.?key|authorization|secret|token|password|email|customer|iban|card/i;

const completed = new Map();
const auditLog = [];

function scrub(value, secret) {
  if (!secret) return value;
  const encoded = JSON.stringify(value);
  if (!encoded.includes(secret)) return value;
  return JSON.parse(encoded.split(secret).join("[REDACTED]"));
}

function publicCopy(entry) {
  const copy = {};
  for (const [key, value] of Object.entries(entry || {})) {
    if (SECRET_KEYS.test(key)) continue;
    copy[key] = value;
  }
  return copy;
}

function recordAudit(entry, secret) {
  const safe = scrub(publicCopy(entry), secret);
  auditLog.push(safe);
  if (auditLog.length > 200) auditLog.shift();
  return safe;
}

function productAllowlist(payload) {
  if (Array.isArray(payload.productAllowlist)) {
    return payload.productAllowlist.map((item) => String(item || "").trim().toUpperCase()).filter(Boolean);
  }
  return String(process.env[PRODUCT_FLAG] || "")
    .split(",")
    .map((item) => item.trim().toUpperCase())
    .filter(Boolean);
}

function priceWriteArmed(payload) {
  if (payload.priceWriteArmed !== undefined) return payload.priceWriteArmed === true;
  return process.env[ARM_FLAG] === "1";
}

function dryRunRequested(payload) {
  if (payload.dryRun !== undefined) return payload.dryRun !== false;
  return process.env.BUZZARD_PRICE_WRITE_DRY_RUN !== "0";
}

function operationKey(payload, mode) {
  const body = {
    mode,
    sku: payload.sku || null,
    productId: payload.productId || null,
    market: payload.market || null,
    currency: payload.currency || null,
    marketplace: payload.marketplace || null,
    supplierCost: payload.supplierCost,
    shippingCost: payload.shippingCost,
    marketplaceFee: payload.marketplaceFee,
    paymentFee: payload.paymentFee,
    returnReserve: payload.returnReserve,
    otherCost: payload.otherCost,
    comparableMarketPrice: payload.comparableMarketPrice,
  };
  const digest = crypto.createHash("sha256").update(JSON.stringify(body)).digest("hex").slice(0, 24);
  return `price_${digest}`;
}

function evaluatePriceWriteSafety(lock = PRODUCTION_SAFETY_LOCK) {
  if (lock !== true) return { ok: false, code: "production_safety_lock" };
  const safety = checkProductionSafety();
  if (!safety.ok) {
    const sales = safety.issues.some((issue) => String(issue).includes("BUZZARD_SALES_ENABLED"));
    return { ok: false, code: sales ? "sales_locked" : "production_safety_blocked" };
  }
  if (process.env.REAL_SUPPLIER_LIVE_IMPORT === "1") {
    return { ok: false, code: "supplier_live_import_locked" };
  }
  return { ok: true, productionSafetyLock: true };
}

function blocked(payload, code, extra = {}) {
  const secret = payload.apiKey || payload.secret || payload.token || "";
  const result = scrub({
    ok: false,
    written: false,
    dryRun: dryRunRequested(payload),
    live: false,
    liveVerified: false,
    customerPriceChanged: false,
    purchased: false,
    published: false,
    salesEnabled: process.env.BUZZARD_SALES_ENABLED === "1",
    productionSafetyLock: PRODUCTION_SAFETY_LOCK === true,
    code,
    externalWriteAttempted: false,
    duplicateOperation: false,
    records: [],
    ...extra,
  }, secret);
  recordAudit({
    operationId: result.operationId || null,
    sku: payload.sku || null,
    marketplace: payload.marketplace || null,
    market: payload.market || null,
    currency: payload.currency || null,
    code,
    written: false,
    dryRun: result.dryRun,
    externalWriteAttempted: false,
  }, secret);
  return result;
}

function validateIdentifiers(payload) {
  const market = String(payload.market || payload.country || "").trim().toUpperCase();
  const currency = String(payload.currency || "").trim().toUpperCase();
  const marketplace = String(payload.marketplace || "").trim().toLowerCase();
  const sku = String(payload.sku || "").trim();
  const productId = String(payload.productId || "").trim();
  if (!market || !AB27.includes(market === "GR" ? "EL" : market)) {
    return { ok: false, code: "unknown_market" };
  }
  if (!currency || !VALID_CURRENCIES.has(currency)) {
    return { ok: false, code: "unknown_currency" };
  }
  if (currency !== "EUR") return { ok: false, code: "currency_not_applicable" };
  const channel = CHANNELS.find((row) => row.id === marketplace);
  if (!channel) return { ok: false, code: "unknown_marketplace" };
  if (!channel.countries.includes(market)) return { ok: false, code: "marketplace_market_mismatch" };
  if (!sku || !productId) return { ok: false, code: "unknown_product" };
  const allowlist = productAllowlist(payload);
  if (!allowlist.includes(sku.toUpperCase()) || !allowlist.includes(productId.toUpperCase())) {
    return { ok: false, code: "unknown_product" };
  }
  return { ok: true, market, currency, marketplace, sku, productId };
}

function moneyRejected(payload) {
  const names = ["supplierCost", "shippingCost", "marketplaceFee", "paymentFee", "returnReserve", "otherCost", "comparableMarketPrice"];
  for (const name of names) {
    if (payload[name] == null || payload[name] === "") return "incomplete_price";
    const amount = Number(payload[name]);
    if (!Number.isFinite(amount) || amount < 0) return "invalid_price";
  }
  if (!(Number(payload.supplierCost) > 0)) return "invalid_price";
  if (!(Number(payload.comparableMarketPrice) > 0)) return "invalid_price";
  if (payload.amount != null && payload.amount !== "") {
    const requested = Number(payload.amount);
    if (!Number.isFinite(requested) || requested <= 0) return "invalid_price";
  }
  return null;
}

async function executeControlledPriceWrite(payload = {}, options = {}) {
  const secret = payload.apiKey || payload.secret || payload.token || "";
  const identity = validateIdentifiers(payload);
  if (!identity.ok) return blocked(payload, identity.code);

  const invalid = moneyRejected(payload);
  if (invalid) return blocked(payload, invalid);

  const quote = quoteCommercialPrice({
    supplierCost: payload.supplierCost,
    shippingCost: payload.shippingCost,
    marketplaceFee: payload.marketplaceFee,
    paymentFee: payload.paymentFee,
    returnReserve: payload.returnReserve,
    otherCost: payload.otherCost,
    comparableMarketPrice: payload.comparableMarketPrice,
    country: identity.market,
    category: payload.category || {},
  });
  if (!quote.ok || quote.finalRecommendedPrice == null) {
    const code = quote.code === "SUPPLIER_DATA_INCOMPLETE" ? "incomplete_price" : "price_not_viable";
    return blocked(payload, code, { quote: publicCopy(quote) });
  }
  if (!(Number(quote.netProfit) + 1e-9 >= MIN_NET_PROFIT_EUR)) {
    return blocked(payload, "min_net_profit", { quote: publicCopy(quote) });
  }
  const marginRate = Number(quote.profitMargin) / 100;
  if (!(marginRate + 1e-9 >= Number(quote.targetMargin))) {
    return blocked(payload, "margin_below_minimum", { quote: publicCopy(quote) });
  }
  const finalPrice = Number(quote.finalRecommendedPrice);
  if (!Number.isFinite(finalPrice) || finalPrice <= 0) {
    return blocked(payload, "invalid_price", { quote: publicCopy(quote) });
  }
  if (payload.amount != null && payload.amount !== "" && Math.abs(Number(payload.amount) - finalPrice) > 0.001) {
    return blocked(payload, "price_mismatch", { quote: publicCopy(quote) });
  }

  const safety = evaluatePriceWriteSafety();
  if (!safety.ok) return blocked(payload, safety.code, { quote: publicCopy(quote) });
  if (quote.chargeable !== true || quote.vatRateVerified !== true) {
    return blocked(payload, "RATE_WAITING", {
      quote: publicCopy(quote),
      finalPrice: null,
      estimatePrice: Number(quote.finalRecommendedPrice),
      netProfit: quote.netProfit,
      targetMargin: quote.targetMargin,
      chargeable: false,
    });
  }

  const armed = priceWriteArmed(payload);
  const dryRun = dryRunRequested(payload);
  const mode = !armed || dryRun ? "dry" : "external";
  const operationId = operationKey(payload, mode);
  if (completed.has(operationId)) {
    return { ...completed.get(operationId), duplicateOperation: true, externalWriteAttempted: false };
  }

  if (!armed) {
    const result = blocked(payload, "price_write_not_armed", { operationId, quote: publicCopy(quote), dryRun });
    completed.set(operationId, result);
    return result;
  }

  if (dryRun) {
    const adapter = options.adapter || createConnector(identity.marketplace);
    if (!adapter || typeof adapter.syncPrice !== "function") {
      return blocked(payload, "price_adapter_unavailable", { operationId, quote: publicCopy(quote) });
    }
    const sandbox = await adapter.syncPrice({
      idempotencyKey: operationId,
      country: identity.market,
      currency: identity.currency,
      sku: identity.sku,
      amount: finalPrice,
    });
    if (sandbox?.live === true || sandbox?.dryRun === false) {
      return blocked(payload, "live_price_write_refused", { operationId, quote: publicCopy(quote) });
    }
    const result = scrub({
      ok: true,
      written: false,
      dryRun: true,
      live: false,
      liveVerified: false,
      customerPriceChanged: false,
      purchased: false,
      published: false,
      salesEnabled: false,
      productionSafetyLock: true,
      code: "dry_run",
      operationId,
      externalWriteAttempted: false,
      duplicateOperation: false,
      sandbox: sandbox?.sandbox === true,
      finalPrice,
      currency: identity.currency,
      market: identity.market,
      marketplace: identity.marketplace,
      sku: identity.sku,
      netProfit: quote.netProfit,
      targetMargin: quote.targetMargin,
      quote: publicCopy(quote),
    }, secret);
    recordAudit({
      operationId,
      sku: identity.sku,
      marketplace: identity.marketplace,
      market: identity.market,
      currency: identity.currency,
      code: "dry_run",
      finalPrice,
      written: false,
      dryRun: true,
      externalWriteAttempted: false,
    }, secret);
    completed.set(operationId, result);
    return result;
  }

  const destination = options.destination || EXTERNAL_PRICE_URL;
  const decision = evaluateEgress({ destinationUrl: destination, payload: { classification: "public" } });
  if (!decision.allowed) {
    const result = blocked(payload, "egress_denied", {
      operationId,
      quote: publicCopy(quote),
      dryRun: false,
      egressCode: decision.code,
    });
    completed.set(operationId, result);
    return result;
  }

  const refused = blocked(payload, "live_price_write_not_verified", {
    operationId,
    quote: publicCopy(quote),
    dryRun: false,
  });
  completed.set(operationId, refused);
  return refused;
}

function getPriceWriteAudit() {
  return auditLog.map((entry) => ({ ...entry }));
}

function clearPriceWriteState() {
  completed.clear();
  auditLog.length = 0;
}

module.exports = {
  ARM_FLAG,
  PRODUCT_FLAG,
  executeControlledPriceWrite,
  evaluatePriceWriteSafety,
  getPriceWriteAudit,
  clearPriceWriteState,
};
