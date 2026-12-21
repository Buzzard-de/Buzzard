/**
 * G06 marketplace HTTP service.
 * Sandbox sync only. Real-account calls return EXTERNAL ACCESS REQUIRED.
 */

const { REQUIRED_CHANNELS, getChannelProfile, listChannelProfiles, normalizeChannel } = module.require("./channels");
const { fail, ok, externalAccessRequired } = module.require("./errors");
const { refuseNetworkCall, isRealMarketplaceHost } = module.require("./networkGuard");
const store = module.require("./store");
const { getHttpAdapter, listHttpAdapters, resetRateLimits, resolveMode } = module.require("./adapters");

function channelStatus(channelInput) {
  const channel = normalizeChannel(channelInput);
  if (!channel) {
    return fail("MARKETPLACE_NOT_FOUND", `Unknown marketplace channel: ${channelInput}`);
  }
  const profile = getChannelProfile(channel);
  const mode = store.getChannelMode(channel);
  return ok({
    channel,
    displayName: profile.displayName,
    mode,
    sandbox: mode === "sandbox",
    realAccount: mode === "real-account",
    accessStatus: "EXTERNAL ACCESS REQUIRED",
    live: false,
    published: false,
    dryRun: true,
    oauth: false,
    listingPublish: false,
    credentialsPurchase: false,
    networkCalls: false,
    markets: [...profile.markets],
    currencies: [...profile.currencies],
    transport: "in-process-sandbox-http",
  }, "CHANNEL_STATUS");
}

function listMarketplaceHttpStatuses() {
  return ok({
    channels: REQUIRED_CHANNELS.map((channel) => channelStatus(channel).data),
    live: false,
    published: false,
    accessStatus: "EXTERNAL ACCESS REQUIRED",
  }, "MARKETPLACE_HTTP_LIST");
}

function setMarketplaceHttpMode(channelInput, modeInput) {
  const channel = normalizeChannel(channelInput);
  if (!channel) {
    return fail("MARKETPLACE_NOT_FOUND", `Unknown marketplace channel: ${channelInput}`);
  }
  const mode = String(modeInput || "").trim().toLowerCase();
  if (mode !== "sandbox" && mode !== "real-account" && mode !== "real_account") {
    return fail("INVALID_MODE", "mode must be sandbox or real-account");
  }
  const normalizedMode = mode === "sandbox" ? "sandbox" : "real-account";
  store.setChannelMode(channel, normalizedMode);
  if (normalizedMode === "real-account") {
    return {
      ...externalAccessRequired(channel, "set-mode"),
      data: {
        channel,
        mode: "real-account",
        accessStatus: "EXTERNAL ACCESS REQUIRED",
        live: false,
        published: false,
        networkCalls: false,
        note: "Real-account mode is recorded and every call stays blocked.",
      },
    };
  }
  return ok({
    channel,
    mode: "sandbox",
    live: false,
    published: false,
    accessStatus: "EXTERNAL ACCESS REQUIRED",
  }, "SANDBOX_MODE");
}

function requireSandboxAdapter(channelInput, mode) {
  const adapter = getHttpAdapter(channelInput);
  if (!adapter || adapter.ok === false) return adapter;
  const resolved = resolveMode(adapter.channel, mode);
  if (!resolved) {
    return fail("INVALID_MODE", "mode must be sandbox or real-account");
  }
  if (resolved === "real-account") {
    return externalAccessRequired(adapter.channel, "sandbox-operation");
  }
  return adapter;
}

function upsertSandboxProduct(channel, payload = {}, options = {}) {
  const adapter = requireSandboxAdapter(channel, options.mode);
  if (!adapter.upsertProduct) return adapter;
  if (!payload.sku) return fail("VALIDATION_FAILED", "sku is required");
  return adapter.upsertProduct(payload, options);
}

function updateSandboxPrice(channel, payload = {}, options = {}) {
  const adapter = requireSandboxAdapter(channel, options.mode);
  if (!adapter.updatePrice) return adapter;
  if (!payload.sku) return fail("VALIDATION_FAILED", "sku is required");
  return adapter.updatePrice(payload, options);
}

function updateSandboxStock(channel, payload = {}, options = {}) {
  const adapter = requireSandboxAdapter(channel, options.mode);
  if (!adapter.updateStock) return adapter;
  if (!payload.sku) return fail("VALIDATION_FAILED", "sku is required");
  return adapter.updateStock(payload, options);
}

function fetchSandboxOrders(channel, payload = {}, options = {}) {
  const adapter = requireSandboxAdapter(channel, options.mode);
  if (!adapter.fetchOrders) return adapter;
  return adapter.fetchOrders(payload, options);
}

function seedSandboxOrder(channel, payload = {}, options = {}) {
  const adapter = requireSandboxAdapter(channel, options.mode);
  if (!adapter.fetchOrders) return adapter;
  if (!payload.marketplaceOrderId) {
    return fail("VALIDATION_FAILED", "marketplaceOrderId is required");
  }
  return adapter.fetchOrders(payload, options);
}

function healthSandboxHttp(channel, options = {}) {
  const adapter = requireSandboxAdapter(channel, options.mode);
  if (!adapter.health) return adapter;
  return adapter.health(options);
}

function callRealAccountMarketplace(channel, action) {
  const normalized = normalizeChannel(channel);
  if (!normalized) {
    return fail("MARKETPLACE_NOT_FOUND", `Unknown marketplace channel: ${channel}`);
  }
  return externalAccessRequired(normalized, action || "real-account");
}

function publishMarketplaceHttp(channel, sku) {
  const normalized = normalizeChannel(channel);
  if (!normalized) {
    return fail("MARKETPLACE_NOT_FOUND", `Unknown marketplace channel: ${channel}`);
  }
  return fail("LISTING_PUBLISH_BLOCKED", "Listing publish is blocked; sandbox listings stay unpublished", {
    data: {
      channel: normalized,
      sku: sku || null,
      live: false,
      published: false,
    },
  });
}

function purchaseMarketplaceHttpCredentials(channel) {
  const normalized = normalizeChannel(channel);
  if (!normalized) {
    return fail("MARKETPLACE_NOT_FOUND", `Unknown marketplace channel: ${channel}`);
  }
  return fail("CREDENTIALS_PURCHASE_BLOCKED", "Credential purchase is blocked", {
    data: {
      channel: normalized,
      credentialsPurchase: false,
      live: false,
      published: false,
    },
  });
}

function guardMarketplaceNetwork(target) {
  if (isRealMarketplaceHost(target)) {
    return refuseNetworkCall(target);
  }
  return refuseNetworkCall(target);
}

function syncTypeToOperation(type) {
  const value = String(type || "PRODUCT_SYNC").toUpperCase();
  if (value === "PRICE_SYNC" || value === "PRICE") return "PRICE_SYNC";
  if (value === "STOCK_SYNC" || value === "STOCK") return "STOCK_SYNC";
  if (value === "ORDER_SYNC" || value === "ORDER" || value === "ORDERS") return "ORDER_SYNC";
  return "PRODUCT_SYNC";
}

function runSandboxSync(channelInput, typeInput, options = {}) {
  const channel = normalizeChannel(channelInput);
  if (!channel) {
    return fail("MARKETPLACE_NOT_FOUND", `Unknown marketplace channel: ${channelInput}`);
  }
  const mode = resolveMode(channel, options.mode);
  if (!mode) return fail("INVALID_MODE", "mode must be sandbox or real-account");
  if (mode === "real-account") {
    return externalAccessRequired(channel, typeInput || "sync");
  }

  const type = syncTypeToOperation(typeInput);
  const jobId = `g06sync_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const createdAt = new Date().toISOString();
  store.saveSyncJob({
    job_id: jobId,
    channel,
    sync_type: type,
    status: "RUNNING",
    items_processed: 0,
    error: null,
    created_at: createdAt,
    completed_at: null,
  });

  try {
    let items = [];
    if (type === "PRODUCT_SYNC") {
      const products = Array.isArray(options.products) ? options.products : store.listProducts(channel);
      if (options.product) products.push(options.product);
      for (const product of products) {
        const result = upsertSandboxProduct(channel, product, { mode: "sandbox" });
        if (!result.ok) throw Object.assign(new Error(result.error || "PRODUCT_SYNC_FAILED"), { code: result.code });
        items.push(result.data.product || result.data);
      }
      if (products.length === 0) {
        items = store.listProducts(channel);
      }
    } else if (type === "PRICE_SYNC") {
      const prices = Array.isArray(options.prices) ? options.prices : store.listPrices(channel);
      if (options.price) prices.push(options.price);
      for (const price of prices) {
        const result = updateSandboxPrice(channel, price, { mode: "sandbox" });
        if (!result.ok) throw Object.assign(new Error(result.error || "PRICE_SYNC_FAILED"), { code: result.code });
        items.push(result.data);
      }
    } else if (type === "STOCK_SYNC") {
      const stocks = Array.isArray(options.stocks) ? options.stocks : store.listStock(channel);
      if (options.stock) stocks.push(options.stock);
      for (const stock of stocks) {
        const result = updateSandboxStock(
          channel,
          { sku: stock.sku, quantity: stock.quantity ?? stock.stock },
          { mode: "sandbox" }
        );
        if (!result.ok) throw Object.assign(new Error(result.error || "STOCK_SYNC_FAILED"), { code: result.code });
        items.push(result.data);
      }
    } else {
      if (options.order) {
        const seeded = seedSandboxOrder(channel, options.order, { mode: "sandbox" });
        if (!seeded.ok) throw Object.assign(new Error(seeded.error || "ORDER_SYNC_FAILED"), { code: seeded.code });
      }
      const fetched = fetchSandboxOrders(channel, {}, { mode: "sandbox" });
      if (!fetched.ok) throw Object.assign(new Error(fetched.error || "ORDER_SYNC_FAILED"), { code: fetched.code });
      items = fetched.data.orders || [];
    }

    const completedAt = new Date().toISOString();
    store.saveSyncJob({
      job_id: jobId,
      channel,
      sync_type: type,
      status: "COMPLETED",
      items_processed: items.length,
      error: null,
      created_at: createdAt,
      completed_at: completedAt,
    });

    return ok({
      jobId,
      channel,
      type,
      status: "COMPLETED",
      itemsProcessed: items.length,
      items,
      live: false,
      published: false,
      mode: "sandbox",
    }, "SANDBOX_HTTP_SYNC_COMPLETED");
  } catch (error) {
    const code =
      type === "PRICE_SYNC"
        ? "PRICE_SYNC_FAILED"
        : type === "STOCK_SYNC"
          ? "STOCK_SYNC_FAILED"
          : type === "ORDER_SYNC"
            ? "ORDER_SYNC_FAILED"
            : "PRODUCT_SYNC_FAILED";
    store.saveSyncJob({
      job_id: jobId,
      channel,
      sync_type: type,
      status: "FAILED",
      items_processed: 0,
      error: error.message || code,
      created_at: createdAt,
      completed_at: new Date().toISOString(),
    });
    return fail(error.code || code, error.message || code, {
      data: { jobId, channel, type, live: false, published: false },
    });
  }
}

function runSandboxSyncAll(typeInput, options = {}) {
  const results = [];
  for (const channel of REQUIRED_CHANNELS) {
    const result = runSandboxSync(channel, typeInput, options);
    if (!result.ok) return result;
    results.push(result.data);
  }
  return ok({
    results,
    live: false,
    published: false,
  }, "SANDBOX_HTTP_SYNC_ALL_COMPLETED");
}

function getMarketplaceHttpOverview() {
  return ok({
    group: "G06",
    live: false,
    published: false,
    dryRun: true,
    salesEnabled: false,
    stockBuy: "BLOCKED",
    accessStatus: "EXTERNAL ACCESS REQUIRED",
    channels: listChannelProfiles().map((profile) => ({
      channel: profile.channel,
      displayName: profile.displayName,
      mode: store.getChannelMode(profile.channel),
      live: false,
      published: false,
      accessStatus: "EXTERNAL ACCESS REQUIRED",
    })),
    adapters: listHttpAdapters().length,
    products: store.listProducts().length,
    prices: store.listPrices().length,
    stock: store.listStock().length,
    orders: store.listOrders().length,
    networkCalls: false,
  }, "G06_MARKETPLACE_HTTP_OVERVIEW");
}

function resetSandboxHttpForTests(dbPath) {
  resetRateLimits();
  store.resetStoreForTests(dbPath);
}

module.exports = {
  channelStatus,
  listMarketplaceHttpStatuses,
  setMarketplaceHttpMode,
  upsertSandboxProduct,
  updateSandboxPrice,
  updateSandboxStock,
  fetchSandboxOrders,
  seedSandboxOrder,
  healthSandboxHttp,
  callRealAccountMarketplace,
  publishMarketplaceHttp,
  purchaseMarketplaceHttpCredentials,
  guardMarketplaceNetwork,
  runSandboxSync,
  runSandboxSyncAll,
  getMarketplaceHttpOverview,
  resetSandboxHttpForTests,
  listHttpLog: store.listHttpLog,
  listSyncJobs: store.listSyncJobs,
  listSandboxProducts: store.listProducts,
  listSandboxPrices: store.listPrices,
  listSandboxStock: store.listStock,
  listSandboxOrders: store.listOrders,
};
