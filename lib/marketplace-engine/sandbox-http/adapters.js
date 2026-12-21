/**
 * Per-channel sandbox HTTP adapters.
 * Each adapter builds a channel-shaped request and executes it in-process.
 */

const {
  REQUIRED_CHANNELS,
  getChannelProfile,
  interpolatePath,
  normalizeChannel,
} = module.require("./channels");
const { SANDBOX_HOST } = module.require("./networkGuard");
const { dispatchSandboxHttp } = module.require("./gateway");
const { fail, externalAccessRequired } = module.require("./errors");
const store = module.require("./store");

const RATE_WINDOW_MS = 60 * 1000;
const RATE_MAX = 180;
const rateBuckets = new Map();

function checkRateLimit(channel) {
  const now = Date.now();
  const bucket = rateBuckets.get(channel) || { start: now, count: 0 };
  if (now - bucket.start > RATE_WINDOW_MS) {
    bucket.start = now;
    bucket.count = 0;
  }
  bucket.count += 1;
  rateBuckets.set(channel, bucket);
  if (bucket.count > RATE_MAX) {
    return fail("RATE_LIMITED", `Sandbox HTTP rate limit exceeded for ${channel}`, {
      data: { channel, live: false, published: false },
    });
  }
  return null;
}

function resetRateLimits() {
  rateBuckets.clear();
}

function resolveMode(channel, requestedMode) {
  if (requestedMode) {
    const mode = String(requestedMode).trim().toLowerCase();
    if (mode === "sandbox" || mode === "real-account" || mode === "real_account" || mode === "live") {
      return mode === "sandbox" ? "sandbox" : "real-account";
    }
    return null;
  }
  return store.getChannelMode(channel);
}

function buildSandboxRequest(channel, operation, payload = {}) {
  const profile = getChannelProfile(channel);
  const spec = profile.sandboxPaths[operation];
  const sku = payload.sku || "";
  return {
    channel,
    mode: "sandbox",
    method: spec.method,
    host: SANDBOX_HOST,
    path: interpolatePath(spec.path, sku),
    headers: {
      "content-type": "application/json",
      "x-buzzard-mode": "sandbox",
      "x-buzzard-live": "false",
    },
    body: payload,
  };
}

function executeChannelOperation(channelInput, operation, payload = {}, options = {}) {
  const channel = normalizeChannel(channelInput);
  if (!channel) {
    return fail("MARKETPLACE_NOT_FOUND", `Unknown marketplace channel: ${channelInput}`);
  }

  const mode = resolveMode(channel, options.mode);
  if (!mode) {
    return fail("INVALID_MODE", "mode must be sandbox or real-account", {
      data: { channel, live: false, published: false },
    });
  }

  if (mode === "real-account") {
    store.logHttp({
      channel,
      mode: "real-account",
      method: "BLOCKED",
      host: "real-account",
      path: `/${channel}/${operation}`,
      status: 403,
      code: "EXTERNAL_ACCESS_REQUIRED",
    });
    return externalAccessRequired(channel, operation);
  }

  const limited = checkRateLimit(channel);
  if (limited) return limited;

  const request = buildSandboxRequest(channel, operation, payload);
  if (operation === "orders" && payload && payload.marketplaceOrderId) {
    request.method = "POST";
  }
  const result = dispatchSandboxHttp(request);
  return {
    ...result,
    data: result.data
      ? {
          ...result.data,
          request: {
            method: request.method,
            host: request.host,
            path: request.path,
            mode: "sandbox",
          },
          mode: "sandbox",
          live: false,
          published: false,
        }
      : result.data,
  };
}

function createChannelAdapter(channel) {
  return {
    channel,
    live: false,
    published: false,
    transport: "in-process-sandbox-http",
    getProfile() {
      const profile = getChannelProfile(channel);
      return {
        ...profile,
        live: false,
        published: false,
        accessStatus: "EXTERNAL ACCESS REQUIRED",
        mode: store.getChannelMode(channel),
      };
    },
    health(options) {
      return executeChannelOperation(channel, "health", {}, options);
    },
    upsertProduct(payload, options) {
      return executeChannelOperation(channel, "product", payload, options);
    },
    updatePrice(payload, options) {
      return executeChannelOperation(channel, "price", payload, options);
    },
    updateStock(payload, options) {
      return executeChannelOperation(channel, "stock", payload, options);
    },
    fetchOrders(payload, options) {
      return executeChannelOperation(channel, "orders", payload || {}, options);
    },
    callRealAccount(action) {
      return externalAccessRequired(channel, action || "real-account");
    },
  };
}

const adapters = new Map(REQUIRED_CHANNELS.map((channel) => [channel, createChannelAdapter(channel)]));

function getHttpAdapter(channelInput) {
  const channel = normalizeChannel(channelInput);
  if (!channel) {
    return fail("MARKETPLACE_NOT_FOUND", `Unknown marketplace channel: ${channelInput}`);
  }
  return adapters.get(channel);
}

function listHttpAdapters() {
  return REQUIRED_CHANNELS.map((channel) => adapters.get(channel));
}

module.exports = {
  executeChannelOperation,
  getHttpAdapter,
  listHttpAdapters,
  buildSandboxRequest,
  resetRateLimits,
  resolveMode,
};
