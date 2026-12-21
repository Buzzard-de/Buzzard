/**
 * Blocks any attempt to contact real marketplace hosts.
 * Sandbox HTTP stays in-process. No sockets are opened.
 */

const { REAL_MARKETPLACE_HOSTS } = module.require("./channels");
const { fail } = module.require("./errors");

const SANDBOX_HOST = "sandbox.buzzard.local";

function hostnameOf(urlOrHost) {
  const raw = String(urlOrHost || "").trim();
  if (!raw) return "";
  try {
    if (raw.includes("://")) {
      return new URL(raw).hostname.toLowerCase();
    }
  } catch {
    return raw.toLowerCase();
  }
  return raw.replace(/:\d+$/, "").toLowerCase();
}

function isRealMarketplaceHost(urlOrHost) {
  const host = hostnameOf(urlOrHost);
  if (!host) return false;
  return REAL_MARKETPLACE_HOSTS.some(
    (blocked) => host === blocked || host.endsWith(`.${blocked}`)
  );
}

function assertSandboxHost(urlOrHost) {
  const host = hostnameOf(urlOrHost);
  if (!host || host === SANDBOX_HOST || host === "localhost" || host === "127.0.0.1") {
    if (isRealMarketplaceHost(host)) {
      return fail("NETWORK_FORBIDDEN", "Real marketplace hosts are never contacted", {
        data: { host, live: false, published: false, networkCalls: false },
      });
    }
    return { ok: true, host: host || SANDBOX_HOST, live: false, dryRun: true, published: false };
  }
  if (isRealMarketplaceHost(host)) {
    return fail("NETWORK_FORBIDDEN", "Real marketplace hosts are never contacted", {
      data: { host, live: false, published: false, networkCalls: false },
    });
  }
  return fail("NETWORK_FORBIDDEN", "Only in-process sandbox HTTP is allowed", {
    data: { host, live: false, published: false, networkCalls: false },
  });
}

function refuseNetworkCall(target) {
  return fail("NETWORK_FORBIDDEN", "Marketplace network calls are disabled in this wave", {
    data: {
      target: String(target || ""),
      live: false,
      published: false,
      networkCalls: false,
    },
  });
}

module.exports = {
  SANDBOX_HOST,
  hostnameOf,
  isRealMarketplaceHost,
  assertSandboxHost,
  refuseNetworkCall,
};
