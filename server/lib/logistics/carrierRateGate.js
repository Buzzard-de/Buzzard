/**
 * T-8.2 controlled carrier-rate readiness.
 * Uses the existing carrier adapters and shipping connector.
 * Dry-run is the default. No label, shipment, pickup, or carrier payment is created.
 */
const crypto = require("crypto");
const { AB27 } = require("../commerce/ab27Tax");
const { adapterStatus } = require("../commerce/carrierAdapters");
const { POSTCODE, getAdapter } = require("./carrierContract");
const { createShippingConnector } = require("./shippingConnectorRegistry");
const { PRODUCTION_SAFETY_LOCK } = require("../commerce/productionSafetyLock");
const { checkProductionSafety } = require("../pim/productionSafetyGate");
const { evaluateEgress } = require("../security/egressPolicy");

const ARM_FLAG = "BUZZARD_CARRIER_RATES_ARMED";
const HOST_FLAG = "BUZZARD_CARRIER_RATE_HOSTS";
const CARRIERS = Object.freeze([
  { id: "DHL", network: "DHL" },
  { id: "DPD", network: "DPD" },
  { id: "GLS", network: "GLS" },
  { id: "Hermes", network: "HERMES" },
  { id: "UPS", network: "UPS" },
]);
const SERVICES = Object.freeze({
  standard: { minDays: 2, maxDays: 4, base: 6.9 },
  express: { minDays: 1, maxDays: 2, base: 12.9 },
});
const SECRET_KEYS = /api.?key|authorization|secret|token|password|email|name|street|address|phone|iban|card|customer/i;

const terminal = new Map();
const auditLog = [];

function countryCode(value) {
  const code = String(value || "").trim().toUpperCase();
  return code === "GR" ? "EL" : code;
}

function canonicalCarrier(value) {
  const text = String(value || "").trim().toUpperCase();
  if (text === "HERMES") return "Hermes";
  return CARRIERS.some((carrier) => carrier.id === text) ? text : null;
}

function cents(amount) {
  const value = Number(amount);
  if (!Number.isFinite(value)) return null;
  const scaled = Math.round(value * 100);
  if (Math.abs(value * 100 - scaled) > 0.001) return null;
  return scaled;
}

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
  if (request.carrierRatesArmed !== undefined) return request.carrierRatesArmed === true;
  return process.env[ARM_FLAG] === "1";
}

function dryRunRequested(request) {
  if (request.dryRun !== undefined) return request.dryRun !== false;
  return process.env.BUZZARD_CARRIER_RATES_DRY_RUN !== "0";
}

function requestKey(request, carrierIds) {
  const body = JSON.stringify({
    origin: countryCode(request.origin?.country),
    originPostal: String(request.origin?.postalCode || ""),
    destination: countryCode(request.destination?.country),
    destinationPostal: String(request.destination?.postalCode || ""),
    weightKg: request.weightKg,
    dimensions: request.dimensions || null,
    serviceLevel: request.serviceLevel,
    currency: request.currency,
    carriers: carrierIds,
    dryRun: dryRunRequested(request),
  });
  return `rate_${crypto.createHash("sha256").update(body).digest("hex").slice(0, 24)}`;
}

function secretOf(request) {
  return request.apiKey || request.secret || process.env.CARRIER_DHL_API_KEY || "";
}

function evaluateCarrierRateSafety(lock = PRODUCTION_SAFETY_LOCK) {
  if (lock !== true) return { ok: false, code: "production_safety_lock" };
  const safety = checkProductionSafety();
  if (!safety.ok) {
    if (safety.issues.some((issue) => String(issue).includes("SALES_ENABLED"))) return { ok: false, code: "sales_locked" };
    return { ok: false, code: "production_safety_blocked" };
  }
  if (process.env.REAL_SUPPLIER_LIVE_IMPORT === "1") return { ok: false, code: "supplier_live_import_locked" };
  return { ok: true };
}

function postalOk(country, postalCode) {
  const pattern = POSTCODE[country];
  if (!pattern) return false;
  return pattern.test(String(postalCode || "").trim());
}

function validateRequest(request) {
  const origin = countryCode(request.origin?.country);
  const destination = countryCode(request.destination?.country);
  if (!origin || !destination) return "missing_route";
  if (!AB27.includes(origin) || !AB27.includes(destination)) return "unsupported_country";
  if (!postalOk(origin, request.origin?.postalCode) || !postalOk(destination, request.destination?.postalCode)) {
    return "invalid_postal_code";
  }
  const weight = Number(request.weightKg);
  if (!Number.isFinite(weight) || weight <= 0 || weight > 70) return "invalid_weight";
  const dimensions = request.dimensions || {};
  const sides = [dimensions.lengthCm, dimensions.widthCm, dimensions.heightCm].map(Number);
  if (sides.some((side) => !Number.isFinite(side) || side <= 0 || side > 200)) return "invalid_dimensions";
  if (!SERVICES[request.serviceLevel]) return "unsupported_service";
  if (request.currency !== "EUR") return "invalid_currency";
  return null;
}

function selectedCarriers(request) {
  if (!Array.isArray(request.carriers) || request.carriers.length === 0) return CARRIERS.map((carrier) => carrier.id);
  const ids = request.carriers.map(canonicalCarrier);
  if (ids.some((id) => !id)) return null;
  return ids;
}

function approvedHosts(request) {
  if (request.approvedHosts && typeof request.approvedHosts === "object") return request.approvedHosts;
  const hosts = {};
  for (const part of String(process.env[HOST_FLAG] || "").split(",")) {
    const [carrier, host] = part.split("=").map((item) => String(item || "").trim());
    const id = canonicalCarrier(carrier);
    if (id && host) hosts[id] = host.toLowerCase();
  }
  return hosts;
}

function fixtureQuote(carrierId, request) {
  const service = SERVICES[request.serviceLevel];
  const price = Math.round((service.base + Number(request.weightKg) * 0.1) * 100) / 100;
  return {
    carrier: carrierId,
    service: request.serviceLevel,
    price,
    currency: "EUR",
    minDays: service.minDays,
    maxDays: service.maxDays,
  };
}

function normalizeQuote(carrierId, response, source) {
  const adapter = getAdapter(carrierId);
  const service = String(response?.service || "");
  const priceCents = cents(response?.price);
  const currency = response?.currency;
  const minDays = Number(response?.minDays);
  const maxDays = Number(response?.maxDays);
  if (!adapter) return { ok: false, carrier: carrierId, code: "carrier_unavailable" };
  if (!SERVICES[service]) return { ok: false, carrier: carrierId, code: "invalid_service", protocol: adapter.protocol };
  if (priceCents == null || priceCents <= 0) return { ok: false, carrier: carrierId, code: "invalid_price", protocol: adapter.protocol };
  if (currency !== "EUR") return { ok: false, carrier: carrierId, code: "invalid_currency", protocol: adapter.protocol };
  if (!Number.isInteger(minDays) || !Number.isInteger(maxDays) || minDays <= 0 || maxDays < minDays) {
    return { ok: false, carrier: carrierId, code: "invalid_delivery_estimate", protocol: adapter.protocol };
  }
  const connector = createShippingConnector(carrierId);
  const connectorQuote = connector.quoteShipment?.({ currency: "EUR", service }) || { live: false };
  if (connectorQuote.live === true || connectorQuote.liveShipment === true) {
    return { ok: false, carrier: carrierId, code: "live_quote_refused", protocol: adapter.protocol };
  }
  return {
    ok: true,
    carrier: carrierId,
    protocol: adapter.protocol,
    methodId: service,
    currency: "EUR",
    shipping: priceCents / 100,
    price: priceCents / 100,
    etaDays: `${minDays}-${maxDays}`,
    estimatedDelivery: { minDays, maxDays },
    dryRun: true,
    liveCarrier: false,
    liveRate: false,
    contracted: false,
    priceInvented: source !== "mock",
    source,
    shipmentCreated: false,
    labelPurchased: false,
    pickupBooked: false,
    customerPriceChanged: false,
    appliedToCheckout: false,
  };
}

function classifyFailure(error) {
  if (error?.name === "AbortError" || error?.code === "timeout" || error?.uncertain === true) return "timeout";
  if (error?.code === "unavailable") return "carrier_unavailable";
  return "carrier_temporary_failure";
}

async function quoteOne(carrierId, request, options) {
  const network = CARRIERS.find((carrier) => carrier.id === carrierId)?.network;
  const destination = countryCode(request.destination.country);
  const status = adapterStatus(destination, network);
  if (!status.capable) {
    return { ok: false, carrier: carrierId, code: "carrier_unavailable", shipmentCreated: false, labelPurchased: false };
  }
  let response;
  try {
    response = typeof options.transport === "function"
      ? await options.transport({ carrier: carrierId, service: request.serviceLevel })
      : fixtureQuote(carrierId, request);
  } catch (error) {
    return {
      ok: false,
      carrier: carrierId,
      code: classifyFailure(error),
      uncertain: classifyFailure(error) === "timeout",
      retryAllowed: false,
      shipmentCreated: false,
      labelPurchased: false,
    };
  }
  if (response?.unavailable === true) {
    return { ok: false, carrier: carrierId, code: "carrier_unavailable", shipmentCreated: false, labelPurchased: false };
  }
  if (response?.temporary === true) {
    return { ok: false, carrier: carrierId, code: "carrier_temporary_failure", shipmentCreated: false, labelPurchased: false };
  }
  return normalizeQuote(carrierId, response, typeof options.transport === "function" ? "mock" : "dry_run");
}

function liveBlocked(request, carrierIds, key) {
  if (!armed(request)) {
    return {
      ok: false,
      code: "carrier_rates_not_armed",
      idempotencyKey: key,
      liveRate: false,
      networkAttempted: false,
      shipmentCreated: false,
      labelPurchased: false,
      customerPriceChanged: false,
      rates: [],
    };
  }
  const hosts = approvedHosts(request);
  for (const carrierId of carrierIds) {
    const host = String(hosts[carrierId] || "").trim().toLowerCase();
    if (!host) {
      return {
        ok: false,
        code: "carrier_host_not_approved",
        carrier: carrierId,
        idempotencyKey: key,
        liveRate: false,
        networkAttempted: false,
        shipmentCreated: false,
        labelPurchased: false,
        customerPriceChanged: false,
        rates: [],
      };
    }
    const decision = evaluateEgress({
      destinationUrl: `https://${host}/v1/rates`,
      payload: { classification: "public" },
    });
    if (!decision.allowed) {
      return {
        ok: false,
        code: "egress_denied",
        carrier: carrierId,
        egressCode: decision.code,
        idempotencyKey: key,
        liveRate: false,
        networkAttempted: false,
        shipmentCreated: false,
        labelPurchased: false,
        customerPriceChanged: false,
        rates: [],
      };
    }
  }
  return {
    ok: false,
    code: "live_rates_not_verified",
    idempotencyKey: key,
    liveRate: false,
    networkAttempted: false,
    shipmentCreated: false,
    labelPurchased: false,
    customerPriceChanged: false,
    rates: [],
  };
}

function finish(request, result) {
  const secret = secretOf(request);
  const safe = scrub(result, secret);
  recordAudit({
    code: safe.code,
    originCountry: countryCode(request.origin?.country),
    destinationCountry: countryCode(request.destination?.country),
    carriers: (safe.rates || []).map((rate) => ({ carrier: rate.carrier, code: rate.code || "ok" })),
    shipmentCreated: false,
    labelPurchased: false,
    customerPriceChanged: false,
  }, secret);
  return safe;
}

async function quoteCarrierRates(request = {}, options = {}) {
  const invalid = validateRequest(request);
  if (invalid) return finish(request, { ok: false, code: invalid, liveRate: false, shipmentCreated: false, labelPurchased: false, customerPriceChanged: false, rates: [] });
  const safety = evaluateCarrierRateSafety();
  if (!safety.ok) return finish(request, { ok: false, code: safety.code, liveRate: false, shipmentCreated: false, labelPurchased: false, customerPriceChanged: false, rates: [] });
  const carrierIds = selectedCarriers(request);
  if (!carrierIds) return finish(request, { ok: false, code: "unsupported_carrier", liveRate: false, shipmentCreated: false, labelPurchased: false, customerPriceChanged: false, rates: [] });
  const key = requestKey(request, carrierIds);
  if (!dryRunRequested(request) && !armed(request)) {
    return finish(request, liveBlocked(request, carrierIds, key));
  }
  if (terminal.has(key)) {
    return { ...terminal.get(key), duplicateOperation: true, networkAttempted: false };
  }
  if (!dryRunRequested(request)) {
    const blocked = liveBlocked(request, carrierIds, key);
    if (blocked.code === "egress_denied" || blocked.code === "live_rates_not_verified") terminal.set(key, blocked);
    return finish(request, blocked);
  }
  const rates = [];
  for (const carrierId of carrierIds) {
    rates.push(await quoteOne(carrierId, request, options));
  }
  const available = rates.filter((rate) => rate.ok);
  const failed = rates.filter((rate) => !rate.ok);
  const result = {
    ok: available.length > 0,
    code: available.length > 0 ? "dry_run" : "no_carrier_rate",
    idempotencyKey: key,
    serviceLevel: request.serviceLevel,
    currency: "EUR",
    rates,
    fallback: failed.length > 0 && available.length > 0 ? {
      carrier: available[0].carrier,
      autoTransfer: false,
      appliedToCheckout: false,
    } : null,
    liveRate: false,
    liveVerified: false,
    networkAttempted: false,
    shipmentCreated: false,
    labelPurchased: false,
    pickupBooked: false,
    customerPriceChanged: false,
    appliedToCheckout: false,
    retryAllowed: false,
  };
  terminal.set(key, result);
  return finish(request, result);
}

function getCarrierRateAudit() {
  return auditLog.map((entry) => ({ ...entry }));
}

function clearCarrierRateState() {
  terminal.clear();
  auditLog.length = 0;
}

module.exports = {
  ARM_FLAG,
  HOST_FLAG,
  CARRIERS,
  quoteCarrierRates,
  evaluateCarrierRateSafety,
  getCarrierRateAudit,
  clearCarrierRateState,
};
