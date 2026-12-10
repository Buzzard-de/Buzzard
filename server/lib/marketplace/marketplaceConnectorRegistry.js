/**
 * Local marketplace sandbox. No OAuth call and no listing leaves this process.
 */
const { validateGtin } = require("../supplier/supplierIdentity");

const CHANNELS = Object.freeze([
  { id: "amazon", display: "Amazon", countries: ["DE"] },
  { id: "ebay", display: "eBay", countries: ["DE"] },
  { id: "kaufland", display: "Kaufland", countries: ["DE", "AT", "CZ", "SK", "PL"] },
  { id: "allegro", display: "Allegro", countries: ["PL"] },
  { id: "bol", display: "bol.com", countries: ["NL", "BE"] },
  { id: "cdiscount", display: "Cdiscount", countries: ["FR"] },
  { id: "otto", display: "OTTO", countries: ["DE"] },
  { id: "emag", display: "eMAG", countries: ["RO", "BG", "HU"] },
  { id: "skroutz", display: "Skroutz", countries: ["GR"] },
  { id: "google_shopping", display: "Google Shopping", countries: ["DE"] },
  { id: "trendyol", display: "Trendyol", countries: ["TR"] },
]);

const sandboxReplay = new Map();

function validateListing(listing) {
  if (!listing || typeof listing !== "object") return { ok: false, code: "LISTING_INVALID", live: false };
  if (!listing.sku || !listing.title) return { ok: false, code: "LISTING_INCOMPLETE", live: false, published: false };
  if (listing.gtin != null && String(listing.gtin).trim() !== "") {
    const gtin = validateGtin(listing.gtin);
    if (!gtin.ok) {
      return { ok: false, code: "LISTING_GTIN_INVALID", live: false, published: false, written: false };
    }
  }
  return { ok: true, live: false, published: false };
}

function sandboxCall(channel, action, payload, extra) {
  if (payload != null && typeof payload !== "object") {
    return { ok: false, code: "PAYLOAD_INVALID", channel: channel.id, live: false, sandbox: true };
  }
  const body = payload || {};
  const country = body.country ? String(body.country).toUpperCase() : "";
  if (country && !channel.countries.includes(country)) {
    return {
      ok: false,
      code: "COUNTRY_NOT_CONFIGURED",
      channel: channel.id,
      country,
      configuredCountries: channel.countries,
      live: false,
      sandbox: true,
      published: false,
    };
  }
  const key = body.idempotencyKey ? `${channel.id}:${action}:${body.idempotencyKey}` : "";
  if (key && sandboxReplay.has(key)) return { ...sandboxReplay.get(key), idempotent: true };
  const result = {
    ok: true,
    dryRun: true,
    live: false,
    sandbox: true,
    published: false,
    written: false,
    channel: channel.id,
    externalDependency: "EXTERNAL_DEPENDENCY",
    ...extra,
  };
  if (key) sandboxReplay.set(key, result);
  return result;
}

function decidePublish(channel, listing) {
  const valid = validateListing(listing);
  if (!valid.ok) return { ...valid, channel: channel.id, published: false };
  return {
    ok: false,
    code: "HUMAN_APPROVAL_REQUIRED",
    channel: channel.id,
    live: false,
    published: false,
    written: false,
  };
}

function createConnector(channelId) {
  const channel = CHANNELS.find((row) => row.id === channelId);
  if (!channel) return { ok: false, code: "CHANNEL_UNKNOWN", live: false };
  return {
    id: channel.id,
    display: channel.display,
    live: false,
    sandbox: true,
    publishDecision(listing) {
      return decidePublish(channel, listing);
    },
    syncStock(payload) {
      return sandboxCall(channel, "stock", payload, { updated: 0 });
    },
    syncPrice(payload) {
      return sandboxCall(channel, "price", payload, { updated: 0 });
    },
    importOrders(payload) {
      return sandboxCall(channel, "orders", payload, { orders: [] });
    },
  };
}

function snapshot() {
  return {
    channelCount: CHANNELS.length,
    channels: CHANNELS.map((row) => ({ id: row.id, display: row.display, live: false })),
    anyLive: false,
    publishBlocked: true,
    connectorsPresent: true,
    externalDependency: "EXTERNAL_DEPENDENCY",
    salesEnabled: false,
    productionReady: false,
  };
}

function probeLocal(channelId) {
  const connector = createConnector(channelId);
  if (connector.code) return { ...connector, connected: false, network: false };
  return {
    ok: true,
    channel: connector.id,
    connected: false,
    network: false,
    live: false,
    publishBlocked: true,
    externalDependency: "EXTERNAL_DEPENDENCY",
  };
}

module.exports = { CHANNELS, createConnector, snapshot, decidePublish, probeLocal };
