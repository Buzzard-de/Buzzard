/**
 * Marketplace product payload export. Sandbox draft only.
 * published and live stay false. No live marketplace API.
 */
const { ok, fail } = module.require("./finalWaveEnvelope");

const CHANNELS = new Set([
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

function germanTranslation(product) {
  return (product.translations || []).find((t) => String(t.locale || "").startsWith("de")) || product.translations?.[0];
}

function exportMarketplaceProductPayload(product, options = {}) {
  if (!product) return fail("PRODUCT_NOT_FOUND", "Product is required");
  const channel = String(options.channel || "amazon").toLowerCase();
  if (!CHANNELS.has(channel)) {
    return fail("MARKETPLACE_NOT_FOUND", `Marketplace not found: ${channel}`);
  }

  const de = germanTranslation(product);
  const marketId = options.marketId || "DE";
  const payload = {
    marketplaceId: channel,
    marketId,
    productId: product.productId,
    title: de?.name || product.sku,
    description: de?.description || de?.shortDescription || `${product.sku} sandbox listing`,
    price: product.pricing?.customerPrice ?? 0,
    currency: product.pricing?.currency || "EUR",
    stock: product.stock?.quantity ?? 0,
    ean: product.ean || product.gtin,
    marketplaceSku: `${channel}-${product.sku}`,
    categoryId: product.categoryId,
    attributes: Object.fromEntries(
      Object.entries(product.technicalData || {}).map(([key, value]) => [key, value == null ? "" : String(value)])
    ),
    language: options.language || "de",
    dryRun: true,
  };

  return ok(
    {
      payload,
      channel,
      published: false,
      live: false,
      dryRun: true,
      listingPublish: false,
      oauth: false,
      networkCalls: false,
      reasons: ["SANDBOX_DRAFT_ONLY", "LISTING_PUBLISH_BLOCKED", "EXTERNAL_ACCESS_REQUIRED"],
    },
    "MARKETPLACE_PAYLOAD_DRY_RUN",
    { published: false }
  );
}

module.exports = { exportMarketplaceProductPayload, CHANNELS };
