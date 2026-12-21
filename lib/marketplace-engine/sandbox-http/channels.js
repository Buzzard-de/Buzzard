/**
 * Nine required marketplace channels and their sandbox HTTP shapes.
 * Hosts listed here are documentation of real APIs and are never contacted.
 */

const REQUIRED_CHANNELS = Object.freeze([
  "amazon",
  "ebay",
  "kaufland",
  "allegro",
  "bol",
  "cdiscount",
  "otto",
  "emag",
  "skroutz",
]);

const CHANNEL_ALIASES = Object.freeze({
  amazon: "amazon",
  ebay: "ebay",
  kaufland: "kaufland",
  allegro: "allegro",
  bol: "bol",
  "bol.com": "bol",
  cdiscount: "cdiscount",
  otto: "otto",
  emag: "emag",
  skroutz: "skroutz",
});

const CHANNEL_PROFILES = Object.freeze({
  amazon: {
    channel: "amazon",
    displayName: "Amazon",
    markets: ["DE", "FR", "PL", "CZ", "AT", "NL", "BE", "IT", "ES"],
    currencies: ["EUR", "PLN", "CZK"],
    defaultMarket: "DE",
    defaultCurrency: "EUR",
    realHosts: [
      "sellingpartnerapi-eu.amazon.com",
      "sellingpartnerapi-na.amazon.com",
      "sellingpartnerapi-fe.amazon.com",
      "sellingpartnerapi.amazon.com",
    ],
    sandboxPaths: {
      health: { method: "GET", path: "/amazon/health" },
      product: { method: "PUT", path: "/amazon/listings/2021-08-01/items/{sku}" },
      price: { method: "PATCH", path: "/amazon/listings/2021-08-01/items/{sku}/price" },
      stock: { method: "PATCH", path: "/amazon/listings/2021-08-01/items/{sku}/stock" },
      orders: { method: "GET", path: "/amazon/orders/v0/orders" },
    },
  },
  ebay: {
    channel: "ebay",
    displayName: "eBay",
    markets: ["DE", "FR", "PL", "CZ", "AT", "NL", "BE", "IT", "ES"],
    currencies: ["EUR", "PLN", "CZK"],
    defaultMarket: "DE",
    defaultCurrency: "EUR",
    realHosts: ["api.ebay.com", "api.sandbox.ebay.com"],
    sandboxPaths: {
      health: { method: "GET", path: "/ebay/health" },
      product: { method: "PUT", path: "/ebay/sell/inventory/v1/inventory_item/{sku}" },
      price: { method: "PUT", path: "/ebay/sell/inventory/v1/offer/{sku}/price" },
      stock: { method: "PUT", path: "/ebay/sell/inventory/v1/inventory_item/{sku}/stock" },
      orders: { method: "GET", path: "/ebay/sell/fulfillment/v1/orders" },
    },
  },
  kaufland: {
    channel: "kaufland",
    displayName: "Kaufland",
    markets: ["DE", "CZ", "SK", "PL", "AT"],
    currencies: ["EUR", "CZK", "PLN"],
    defaultMarket: "DE",
    defaultCurrency: "EUR",
    realHosts: ["sellerapi.kaufland.com"],
    sandboxPaths: {
      health: { method: "GET", path: "/kaufland/health" },
      product: { method: "PUT", path: "/kaufland/units/{sku}" },
      price: { method: "PATCH", path: "/kaufland/units/{sku}/price" },
      stock: { method: "PATCH", path: "/kaufland/units/{sku}/stock" },
      orders: { method: "GET", path: "/kaufland/orders" },
    },
  },
  allegro: {
    channel: "allegro",
    displayName: "Allegro",
    markets: ["PL", "CZ", "SK", "HU"],
    currencies: ["PLN", "CZK"],
    defaultMarket: "PL",
    defaultCurrency: "PLN",
    realHosts: ["api.allegro.pl", "api.allegro.pl.allegrosandbox.pl"],
    sandboxPaths: {
      health: { method: "GET", path: "/allegro/health" },
      product: { method: "PUT", path: "/allegro/sale/product-offers/{sku}" },
      price: { method: "PATCH", path: "/allegro/sale/product-offers/{sku}/price" },
      stock: { method: "PATCH", path: "/allegro/sale/product-offers/{sku}/stock" },
      orders: { method: "GET", path: "/allegro/order/checkout-forms" },
    },
  },
  bol: {
    channel: "bol",
    displayName: "bol.com",
    markets: ["NL", "BE"],
    currencies: ["EUR"],
    defaultMarket: "NL",
    defaultCurrency: "EUR",
    realHosts: ["api.bol.com", "login.bol.com"],
    sandboxPaths: {
      health: { method: "GET", path: "/bol/health" },
      product: { method: "POST", path: "/bol/retailer/offers" },
      price: { method: "PUT", path: "/bol/retailer/offers/{sku}/price" },
      stock: { method: "PUT", path: "/bol/retailer/offers/{sku}/stock" },
      orders: { method: "GET", path: "/bol/retailer/orders" },
    },
  },
  cdiscount: {
    channel: "cdiscount",
    displayName: "Cdiscount",
    markets: ["FR"],
    currencies: ["EUR"],
    defaultMarket: "FR",
    defaultCurrency: "EUR",
    realHosts: ["api.cdiscount.com", "wsvc.cdiscount.com"],
    sandboxPaths: {
      health: { method: "GET", path: "/cdiscount/health" },
      product: { method: "POST", path: "/cdiscount/offer/{sku}" },
      price: { method: "PUT", path: "/cdiscount/offer/{sku}/price" },
      stock: { method: "PUT", path: "/cdiscount/offer/{sku}/stock" },
      orders: { method: "GET", path: "/cdiscount/orders" },
    },
  },
  otto: {
    channel: "otto",
    displayName: "OTTO",
    markets: ["DE"],
    currencies: ["EUR"],
    defaultMarket: "DE",
    defaultCurrency: "EUR",
    realHosts: ["api.otto.market", "api.otto.de"],
    sandboxPaths: {
      health: { method: "GET", path: "/otto/health" },
      product: { method: "POST", path: "/otto/v4/products/{sku}" },
      price: { method: "POST", path: "/otto/v4/products/{sku}/prices" },
      stock: { method: "POST", path: "/otto/v4/products/{sku}/quantities" },
      orders: { method: "GET", path: "/otto/v4/orders" },
    },
  },
  emag: {
    channel: "emag",
    displayName: "eMAG",
    markets: ["RO", "HU", "BG"],
    currencies: ["RON", "HUF", "BGN", "EUR"],
    defaultMarket: "RO",
    defaultCurrency: "RON",
    realHosts: ["marketplace-api.emag.ro", "marketplace-api.emag.hu", "marketplace-api.emag.bg"],
    sandboxPaths: {
      health: { method: "GET", path: "/emag/health" },
      product: { method: "POST", path: "/emag/product_offer/save/{sku}" },
      price: { method: "POST", path: "/emag/product_offer/save/{sku}/price" },
      stock: { method: "POST", path: "/emag/product_offer/save/{sku}/stock" },
      orders: { method: "POST", path: "/emag/order/read" },
    },
  },
  skroutz: {
    channel: "skroutz",
    displayName: "Skroutz",
    markets: ["GR"],
    currencies: ["EUR"],
    defaultMarket: "GR",
    defaultCurrency: "EUR",
    realHosts: ["api.skroutz.gr", "merchants.skroutz.gr"],
    sandboxPaths: {
      health: { method: "GET", path: "/skroutz/health" },
      product: { method: "POST", path: "/skroutz/merchants/products/{sku}" },
      price: { method: "PUT", path: "/skroutz/merchants/products/{sku}/price" },
      stock: { method: "PUT", path: "/skroutz/merchants/products/{sku}/stock" },
      orders: { method: "GET", path: "/skroutz/merchants/orders" },
    },
  },
});

const REAL_MARKETPLACE_HOSTS = Object.freeze(
  [...new Set(Object.values(CHANNEL_PROFILES).flatMap((profile) => profile.realHosts))]
);

function normalizeChannel(channel) {
  return CHANNEL_ALIASES[String(channel || "").trim().toLowerCase()] || null;
}

function getChannelProfile(channel) {
  const normalized = normalizeChannel(channel);
  return normalized ? CHANNEL_PROFILES[normalized] : null;
}

function listChannelProfiles() {
  return REQUIRED_CHANNELS.map((channel) => CHANNEL_PROFILES[channel]);
}

function interpolatePath(template, sku) {
  return String(template || "").replace("{sku}", encodeURIComponent(String(sku || "")));
}

module.exports = {
  REQUIRED_CHANNELS,
  CHANNEL_ALIASES,
  CHANNEL_PROFILES,
  REAL_MARKETPLACE_HOSTS,
  normalizeChannel,
  getChannelProfile,
  listChannelProfiles,
  interpolatePath,
};
