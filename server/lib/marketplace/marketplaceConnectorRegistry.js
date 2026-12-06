/**
 * Marketplace connector sandbox. Live OAuth/publish stays BLOCKED_EXTERNAL.
 */
const { validateMarketplaceListing } = require("../storefront/merchantFeedService");

const CHANNELS = Object.freeze([
  { id: "amazon", display: "Amazon", countries: ["DE"], oauthEnv: "AMAZON_SP_API_CLIENT_ID", publishEnv: "AMAZON_PUBLISH_ALLOWED" },
  { id: "ebay", display: "eBay", countries: ["DE"], oauthEnv: "EBAY_OAUTH_TOKEN", publishEnv: "EBAY_PUBLISH_ALLOWED" },
  { id: "kaufland", display: "Kaufland", countries: ["DE", "AT", "CZ", "SK", "PL"], oauthEnv: "KAUFLAND_API_KEY", publishEnv: "KAUFLAND_PUBLISH_ALLOWED" },
  { id: "allegro", display: "Allegro", countries: ["PL"], oauthEnv: "ALLEGRO_CLIENT_ID", publishEnv: "ALLEGRO_PUBLISH_ALLOWED" },
  { id: "bol", display: "bol.com", countries: ["NL", "BE"], oauthEnv: "BOL_CLIENT_ID", publishEnv: "BOL_PUBLISH_ALLOWED" },
  { id: "cdiscount", display: "Cdiscount", countries: ["FR"], oauthEnv: "CDISCOUNT_API_KEY", publishEnv: "CDISCOUNT_PUBLISH_ALLOWED" },
  { id: "otto", display: "OTTO", countries: ["DE"], oauthEnv: "OTTO_API_KEY", publishEnv: "OTTO_PUBLISH_ALLOWED" },
  { id: "emag", display: "eMAG", countries: ["RO", "BG", "HU"], oauthEnv: "EMAG_API_KEY", publishEnv: "EMAG_PUBLISH_ALLOWED" },
  { id: "skroutz", display: "Skroutz", countries: ["GR"], oauthEnv: "SKROUTZ_API_KEY", publishEnv: "SKROUTZ_PUBLISH_ALLOWED" },
  { id: "google_shopping", display: "Google Shopping", countries: ["DE"], oauthEnv: "GOOGLE_MERCHANT_CENTER_ID", publishEnv: "GOOGLE_SHOPPING_PUBLISH_ALLOWED" },
  { id: "trendyol", display: "Trendyol", countries: ["TR"], oauthEnv: "TRENDYOL_API_KEY", publishEnv: "TRENDYOL_PUBLISH_ALLOWED" },
]);

const sandboxReplay = new Map();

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
    };
  }
  const key = body.idempotencyKey ? `${channel.id}:${action}:${body.idempotencyKey}` : "";
  if (key && sandboxReplay.has(key)) return { ...sandboxReplay.get(key), idempotent: true };
  const result = {
    ok: true,
    dryRun: true,
    live: false,
    sandbox: true,
    channel: channel.id,
    externalDependency: "EXTERNAL_DEPENDENCY",
    retry: { attempted: false, maxAttempts: 0, reason: "sandbox_no_live_retry" },
    ...extra,
  };
  if (key) sandboxReplay.set(key, result);
  return result;
}

function credentialsConfigured(channel) {
  if (channel.id === "trendyol") return require("./trendyol/config").readConfig().configured === true;
  const key = process.env[channel.oauthEnv];
  return Boolean(key && String(key).trim().length > 8);
}

function publishAllowed(channel) {
  return process.env[channel.publishEnv] === "1" && credentialsConfigured(channel);
}

function decidePublish(channel, listing) {
  const valid = validateMarketplaceListing(listing);
  if (!valid.ok) return { ...valid, channel: channel.id, live: false };
  if (!publishAllowed(channel)) {
    return {
      ok: false,
      code: "LIVE_CONNECTION_BLOCKED",
      channel: channel.id,
      live: false,
      oauth: credentialsConfigured(channel),
      note: "Explicit publish flag and credentials required.",
    };
  }
  return { ok: false, code: "HUMAN_APPROVAL_REQUIRED", channel: channel.id, live: false };
}

function createConnector(channelId) {
  const channel = CHANNELS.find((row) => row.id === channelId);
  if (!channel) return { ok: false, code: "CHANNEL_UNKNOWN" };

  const connector = {
    id: channel.id,
    display: channel.display,
    live: false,
    sandbox: true,
    credentialsConfigured: credentialsConfigured(channel),
    publishAllowed: publishAllowed(channel),
    publishDecision(listing) {
      return decidePublish(channel, listing);
    },
    async publishListing(listing) {
      return decidePublish(channel, listing);
    },
    async syncStock(payload) {
      return sandboxCall(channel, "stock", payload, { updated: 0 });
    },
    async syncPrice(payload) {
      return sandboxCall(channel, "price", payload, { updated: 0 });
    },
    async importOrders(payload) {
      return sandboxCall(channel, "orders", payload, { orders: [] });
    },
    async syncReturns(payload) {
      return sandboxCall(channel, "returns", payload, { returns: [] });
    },
    feeEstimate({ gross = 0 } = {}) {
      const rate = channel.id === "amazon" ? 0.15 : 0.12;
      return { ok: true, fee: Math.round(gross * rate * 100) / 100, currency: "EUR", live: false };
    },
  };
  if (channel.id === "trendyol") {
    connector.adapter = require("./trendyol/adapter").createTrendyolAdapter();
    connector.health = () => connector.adapter.health();
    connector.market = "international";
    connector.storeFrontCode = "DE";
  }
  return connector;
}

function listConnectors() {
  return CHANNELS.map((channel) => {
    const connector = createConnector(channel.id);
    return {
      id: channel.id,
      display: channel.display,
      credentialsConfigured: connector.credentialsConfigured,
      publishAllowed: connector.publishAllowed,
      live: false,
    };
  });
}

function snapshot() {
  const connectors = listConnectors();
  return {
    channelCount: connectors.length,
    channels: connectors.length,
    connectors,
    anyLive: false,
    allBlocked: connectors.every((row) => !row.publishAllowed),
    salesEnabled: false,
    productionReady: false,
  };
}

module.exports = { CHANNELS, createConnector, listConnectors, snapshot, decidePublish };