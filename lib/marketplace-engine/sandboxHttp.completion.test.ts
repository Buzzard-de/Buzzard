import { createRequire } from "module";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  REQUIRED_MARKETPLACE_CHANNELS,
  callRealAccountMarketplace,
  getMarketplaceHttpOverview,
  guardMarketplaceNetwork,
  listMarketplaceHttpAdapters,
  publishMarketplaceHttp,
  purchaseMarketplaceHttpCredentials,
  resetSandboxHttpForTests,
  runSandboxHttpSync,
  runSandboxHttpSyncAll,
  setMarketplaceHttpMode,
  upsertSandboxHttpProduct,
  updateSandboxHttpPrice,
  updateSandboxHttpStock,
  seedSandboxHttpOrder,
  fetchSandboxHttpOrders,
} from "./index";

const require = createRequire(import.meta.url);
const plugin = require("../../server/plugins/finalWaveG06MarketplacePlugin.js") as {
  register: (app: FakeApp) => void;
};

type Handler = (req: Record<string, unknown>, res: FakeRes) => unknown;

interface FakeApp {
  routes: Array<{ method: string; path: string; handler: Handler }>;
  get: (path: string, handler: Handler) => void;
  post: (path: string, handler: Handler) => void;
}

interface FakeRes {
  statusCode: number;
  body: Record<string, unknown> | null;
  status: (code: number) => FakeRes;
  json: (body: Record<string, unknown>) => Record<string, unknown>;
}

const originalFetch = globalThis.fetch;

function assertSandboxFlags(result: Record<string, unknown>) {
  expect(result.live).toBe(false);
  expect(result.dryRun).toBe(true);
  expect(result.published).toBe(false);
}

function createFakeApp(): FakeApp {
  const routes: FakeApp["routes"] = [];
  return {
    routes,
    get(path, handler) {
      routes.push({ method: "GET", path, handler });
    },
    post(path, handler) {
      routes.push({ method: "POST", path, handler });
    },
  };
}

function matchRoute(app: FakeApp, method: string, pathname: string) {
  const requestSegments = pathname.split("/").filter(Boolean);
  for (const route of app.routes) {
    if (route.method !== method) continue;
    const routeSegments = route.path.split("/").filter(Boolean);
    if (routeSegments.length !== requestSegments.length) continue;
    const params: Record<string, string> = {};
    let matched = true;
    for (let i = 0; i < routeSegments.length; i += 1) {
      if (routeSegments[i].startsWith(":")) {
        params[routeSegments[i].slice(1)] = requestSegments[i];
      } else if (routeSegments[i] !== requestSegments[i]) {
        matched = false;
        break;
      }
    }
    if (matched) return { handler: route.handler, params };
  }
  return null;
}

async function invoke(
  app: FakeApp,
  method: string,
  pathname: string,
  body: Record<string, unknown> = {},
  query: Record<string, string> = {}
) {
  const matched = matchRoute(app, method, pathname);
  if (!matched) throw new Error(`NO_ROUTE:${method} ${pathname}`);
  const res: FakeRes = {
    statusCode: 200,
    body: null,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: Record<string, unknown>) {
      this.body = payload;
      return payload;
    },
  };
  await matched.handler({ params: matched.params, body, query }, res);
  return res;
}

describe("G06 sandbox HTTP marketplace adapters", () => {
  beforeEach(() => {
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      throw new Error(`NETWORK_FORBIDDEN:${String(input)}`);
    }) as typeof fetch;
    resetSandboxHttpForTests();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("exposes nine sandbox HTTP adapters with live and published false", () => {
    const adapters = listMarketplaceHttpAdapters() as Array<{
      channel: string;
      live: false;
      published: false;
      transport: string;
    }>;
    expect(adapters).toHaveLength(9);
    expect(adapters.map((adapter) => adapter.channel)).toEqual([...REQUIRED_MARKETPLACE_CHANNELS]);
    for (const adapter of adapters) {
      expect(adapter.live).toBe(false);
      expect(adapter.published).toBe(false);
      expect(adapter.transport).toBe("in-process-sandbox-http");
    }
    const overview = getMarketplaceHttpOverview();
    assertSandboxFlags(overview);
    expect(overview.ok).toBe(true);
  });

  it("synchronizes product, price, stock, and orders in sandbox only", () => {
    for (const channel of REQUIRED_MARKETPLACE_CHANNELS) {
      const product = upsertSandboxHttpProduct(channel, {
        sku: `SKU-${channel}`,
        title: `${channel} sandbox product`,
        ean: "4006381333931",
        price: 19.9,
        stock: 4,
      });
      assertSandboxFlags(product);
      expect(product.ok).toBe(true);
      expect((product.data as { product: { published: boolean; status: string } }).product.published).toBe(false);
      expect((product.data as { product: { status: string } }).product.status).toBe("DRAFT");

      const price = updateSandboxHttpPrice(channel, {
        sku: `SKU-${channel}`,
        price: 21.5,
        currency: channel === "emag" ? "RON" : channel === "allegro" ? "PLN" : "EUR",
      });
      assertSandboxFlags(price);
      expect(price.ok).toBe(true);
      expect((price.data as { chargeable: boolean }).chargeable).toBe(false);

      const stock = updateSandboxHttpStock(channel, { sku: `SKU-${channel}`, quantity: 7 });
      assertSandboxFlags(stock);
      expect(stock.ok).toBe(true);
      expect((stock.data as { publishedQuantity: number }).publishedQuantity).toBe(0);

      const seeded = seedSandboxHttpOrder(channel, {
        marketplaceOrderId: `ORD-${channel}`,
        sku: `SKU-${channel}`,
        quantity: 1,
      });
      assertSandboxFlags(seeded);
      expect(seeded.ok).toBe(true);

      const orders = fetchSandboxHttpOrders(channel);
      assertSandboxFlags(orders);
      expect(orders.ok).toBe(true);
      expect(Array.isArray((orders.data as { orders?: unknown[] }).orders)).toBe(true);
      expect(((orders.data as { orders: unknown[] }).orders).length).toBeGreaterThanOrEqual(1);

      const productSync = runSandboxHttpSync(channel, "PRODUCT_SYNC");
      const priceSync = runSandboxHttpSync(channel, "PRICE_SYNC");
      const stockSync = runSandboxHttpSync(channel, "STOCK_SYNC");
      const orderSync = runSandboxHttpSync(channel, "ORDER_SYNC");
      for (const sync of [productSync, priceSync, stockSync, orderSync]) {
        assertSandboxFlags(sync);
        expect(sync.ok).toBe(true);
        expect((sync.data as { status: string }).status).toBe("COMPLETED");
      }
    }

    const all = runSandboxHttpSyncAll("STOCK_SYNC");
    assertSandboxFlags(all);
    expect(all.ok).toBe(true);
    expect((all.data as { results: unknown[] }).results).toHaveLength(9);
  });

  it("returns EXTERNAL ACCESS REQUIRED for real-account mode and never publishes", () => {
    for (const channel of REQUIRED_MARKETPLACE_CHANNELS) {
      const mode = setMarketplaceHttpMode(channel, "real-account");
      assertSandboxFlags(mode);
      expect(mode.ok).toBe(false);
      expect(mode.code).toBe("EXTERNAL_ACCESS_REQUIRED");
      expect(mode.error).toBe("EXTERNAL ACCESS REQUIRED");

      const realCall = callRealAccountMarketplace(channel, "publish");
      assertSandboxFlags(realCall);
      expect(realCall.ok).toBe(false);
      expect(realCall.error).toBe("EXTERNAL ACCESS REQUIRED");

      const blockedProduct = upsertSandboxHttpProduct(
        channel,
        { sku: "REAL-1", title: "blocked" },
        { mode: "real-account" }
      );
      expect(blockedProduct.ok).toBe(false);
      expect(blockedProduct.code).toBe("EXTERNAL_ACCESS_REQUIRED");

      const publish = publishMarketplaceHttp(channel, "REAL-1");
      expect(publish.ok).toBe(false);
      expect(publish.code).toBe("LISTING_PUBLISH_BLOCKED");
      expect(publish.published).toBe(false);

      const creds = purchaseMarketplaceHttpCredentials(channel);
      expect(creds.ok).toBe(false);
      expect(creds.code).toBe("CREDENTIALS_PURCHASE_BLOCKED");
    }
  });

  it("refuses real marketplace network targets with structured codes", async () => {
    const blocked = guardMarketplaceNetwork("https://sellingpartnerapi-eu.amazon.com/orders/v0/orders");
    assertSandboxFlags(blocked);
    expect(blocked.ok).toBe(false);
    expect(blocked.code).toBe("NETWORK_FORBIDDEN");

    await expect(globalThis.fetch("https://api.ebay.com/sell/inventory/v1")).rejects.toThrow("NETWORK_FORBIDDEN");
    await expect(globalThis.fetch("https://api.bol.com/retailer/offers")).rejects.toThrow("NETWORK_FORBIDDEN");
  });

  it("returns structured validation errors", () => {
    const missingSku = upsertSandboxHttpProduct("amazon", { title: "no sku" });
    expect(missingSku.ok).toBe(false);
    expect(missingSku.code).toBe("VALIDATION_FAILED");
    expect(missingSku.live).toBe(false);

    const unknown = upsertSandboxHttpProduct("not-a-market", { sku: "X" });
    expect(unknown.ok).toBe(false);
    expect(unknown.code).toBe("MARKETPLACE_NOT_FOUND");

    const badMode = setMarketplaceHttpMode("amazon", "production");
    expect(badMode.ok).toBe(false);
    expect(badMode.code).toBe("INVALID_MODE");
  });

  it("serves /api/final-wave/marketplaces through the G06 plugin", async () => {
    const app = createFakeApp();
    plugin.register(app);

    const overview = await invoke(app, "GET", "/api/final-wave/marketplaces");
    expect(overview.statusCode).toBe(200);
    assertSandboxFlags(overview.body!);
    expect(overview.body?.ok).toBe(true);

    const created = await invoke(app, "POST", "/api/final-wave/marketplaces/otto/products", {
      sku: "OTTO-1",
      title: "OTTO sandbox",
      price: 12,
      stock: 3,
    });
    expect(created.statusCode).toBe(201);
    expect(created.body?.ok).toBe(true);
    expect(created.body?.published).toBe(false);

    const priced = await invoke(app, "POST", "/api/final-wave/marketplaces/otto/prices", {
      sku: "OTTO-1",
      price: 13.5,
      currency: "EUR",
    });
    expect(priced.body?.ok).toBe(true);

    const stocked = await invoke(app, "POST", "/api/final-wave/marketplaces/otto/stock", {
      sku: "OTTO-1",
      quantity: 9,
    });
    expect(stocked.body?.ok).toBe(true);

    const ordered = await invoke(app, "POST", "/api/final-wave/marketplaces/otto/orders", {
      marketplaceOrderId: "OTTO-ORD-1",
      sku: "OTTO-1",
    });
    expect(ordered.body?.ok).toBe(true);

    const synced = await invoke(app, "POST", "/api/final-wave/marketplaces/otto/sync", {
      type: "ORDER_SYNC",
    });
    expect(synced.body?.ok).toBe(true);
    expect(synced.body?.live).toBe(false);

    const realAccount = await invoke(app, "POST", "/api/final-wave/marketplaces/amazon/real-account", {
      action: "list",
    });
    expect(realAccount.statusCode).toBe(403);
    expect(realAccount.body?.ok).toBe(false);
    expect(realAccount.body?.error).toBe("EXTERNAL ACCESS REQUIRED");
    expect(realAccount.body?.published).toBe(false);

    const publish = await invoke(app, "POST", "/api/final-wave/marketplaces/ebay/publish", { sku: "X" });
    expect(publish.statusCode).toBe(403);
    expect(publish.body?.code).toBe("LISTING_PUBLISH_BLOCKED");

    const unknown = await invoke(app, "GET", "/api/final-wave/marketplaces/unknown-shop");
    expect(unknown.statusCode).toBe(404);
    expect(unknown.body?.code).toBe("MARKETPLACE_NOT_FOUND");
  });
});
