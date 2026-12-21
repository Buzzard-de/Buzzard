import { createRequire } from "module";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.BUZZARD_SUPPLIER_PERSISTENCE = "0";
  process.env.BUZZARD_SALES_ENABLED = "0";
  process.env.SUPPLIER_NETWORK_ENABLED = "0";
  process.env.SUPPLIER_ORDER_NETWORK_ENABLED = "0";
  process.env.STOCK_BUY = "BLOCKED";
});

import {
  applyPersistedSupplierCredit,
  bridgeSupplierIdentities,
  closeG05IsolatedStore,
  discoverFinalWaveSuppliers,
  getFinalWaveSupplierStatus,
  ingestFinalWaveCsv,
  ingestFinalWaveManual,
  ingestFinalWaveXml,
  listG05Offers,
  openG05IsolatedStore,
  openPersistedCreditAccount,
  parseSupplierXmlLocal,
  probeSupplierApiAccess,
  requestFinalWaveStockBuy,
  requestLiveSupplierCall,
  resetG05IsolatedStore,
  resetSupplierCreditLedger,
  resolveSupplierInventoryIdentity,
  resolveSupplierOrderIdentity,
  resolveSupplierProductIdentity,
  runFinalWaveApiAdapter,
  selectFinalWaveSupplier,
  selectFinalWaveSupplierFromOffers,
  syncSupplierPricesLocal,
  syncSupplierStockAndPriceLocal,
  syncSupplierStockLocalDryRun,
  TEST_SUPPLIER_ID,
} from "./index";
import { makeTempG05StorePath } from "./isolatedPersistence";
import { getProduct } from "@/lib/product-engine";
import { getStockRecord, listStockRecords } from "@/lib/inventory-engine";
import {
  buildSingleItemOrderInput,
  clearOrderRegistry,
  createOrder,
  seedOrderEngineFixtures,
} from "@/lib/order-engine";
import { getTestCsvFeed, getTestXmlFeed } from "./fixtures";

type FinalWaveRouteHandler = (req: unknown, res: unknown) => unknown;

const require = createRequire(import.meta.url);

function assertDryRunShape(result: { ok: boolean; live: false; dryRun: true }) {
  expect(result.live).toBe(false);
  expect(result.dryRun).toBe(true);
}

describe("G05 final wave — safety and access", () => {
  beforeEach(() => {
    process.env.BUZZARD_G05_STORE_PATH = makeTempG05StorePath();
    resetG05IsolatedStore(process.env.BUZZARD_G05_STORE_PATH);
  });
  afterEach(() => {
    closeG05IsolatedStore();
  });

  it("keeps live false and reports EXTERNAL ACCESS REQUIRED without credentials", async () => {
    const status = getFinalWaveSupplierStatus();
    assertDryRunShape(status);
    expect(status.data?.live).toBe(false);
    expect(status.data?.stockBuy).toBe("BLOCKED");
    expect(status.data?.accessStatus).toBe("EXTERNAL ACCESS REQUIRED");
    expect(status.data?.isolatedStore).toBe(true);

    const access = probeSupplierApiAccess(TEST_SUPPLIER_ID);
    expect(access.data?.credentialsConfigured).toBe(false);
    expect(access.data?.accessStatus).toBe("EXTERNAL ACCESS REQUIRED");
    expect(access.live).toBe(false);

    const live = await requestLiveSupplierCall({ supplierId: TEST_SUPPLIER_ID });
    expect(live.ok).toBe(false);
    expect(live.code).toBe("EXTERNAL ACCESS REQUIRED");
    expect(live.data?.liveCall).toBe(false);

    const buy = requestFinalWaveStockBuy({ supplierId: TEST_SUPPLIER_ID, sku: "TSA-TIRE-225-45-17", quantity: 1 });
    expect(buy.ok).toBe(false);
    expect(buy.code).toBe("STOCK_BUY_BLOCKED");
  });

  it("does not call fetch during local adapters and sync", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    await runFinalWaveApiAdapter(TEST_SUPPLIER_ID, "products");
    await ingestFinalWaveXml(TEST_SUPPLIER_ID);
    await ingestFinalWaveCsv(TEST_SUPPLIER_ID);
    await syncSupplierStockAndPriceLocal({ supplierId: TEST_SUPPLIER_ID, integrationType: "api" });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});

describe("G05 final wave — adapters, discovery, selection", () => {
  beforeEach(() => {
    process.env.BUZZARD_G05_STORE_PATH = makeTempG05StorePath();
    resetG05IsolatedStore(process.env.BUZZARD_G05_STORE_PATH);
  });
  afterEach(() => closeG05IsolatedStore());

  it("runs API/XML/CSV/manual adapters locally", async () => {
    const api = await runFinalWaveApiAdapter(TEST_SUPPLIER_ID, "products");
    expect(api.ok).toBe(true);
    expect(api.data?.records.length).toBe(4);
    expect(api.accessStatus).toBe("EXTERNAL ACCESS REQUIRED");

    const xml = await ingestFinalWaveXml(TEST_SUPPLIER_ID, getTestXmlFeed(TEST_SUPPLIER_ID));
    expect(xml.ok).toBe(true);
    expect(xml.data?.records).toHaveLength(4);

    const csv = await ingestFinalWaveCsv(TEST_SUPPLIER_ID, getTestCsvFeed(TEST_SUPPLIER_ID));
    expect(csv.ok).toBe(true);
    expect(csv.data?.source).toBe("csv");

    const manual = await ingestFinalWaveManual(TEST_SUPPLIER_ID, [
      { supplier_sku: "MAN-001", title: "Manual Product", stock: 5, price_net: 9.99 },
    ]);
    expect(manual.ok).toBe(true);
    expect(manual.data?.source).toBe("manual");
  });

  it("keeps XXE blocked", async () => {
    const xxe = parseSupplierXmlLocal(
      `<?xml version="1.0"?><!DOCTYPE foo [<!ENTITY xxe SYSTEM "file:///etc/passwd">]><catalog><product><title>&xxe;</title></product></catalog>`
    );
    expect(xxe.ok).toBe(false);
    expect(xxe.code).toBe("XXE_BLOCKED");

    const ingested = await ingestFinalWaveXml(
      TEST_SUPPLIER_ID,
      `<!DOCTYPE foo [<!ENTITY xxe SYSTEM "file:///etc/passwd">]><catalog><product><title>&xxe;</title></product></catalog>`
    );
    expect(ingested.ok).toBe(false);
    expect(ingested.code).toBe("XXE_BLOCKED");
  });

  it("discovers and selects local suppliers", () => {
    const discovered = discoverFinalWaveSuppliers({ query: "TEST_SUPPLIER" });
    expect(discovered.ok).toBe(true);
    expect(discovered.data?.suppliers.every((row) => row.live === false)).toBe(true);

    const product = getProduct("reifen-pilot-sport");
    const selected = selectFinalWaveSupplier({ product: product!, countryCode: "DE" });
    expect(selected.ok).toBe(true);

    const fromOffers = selectFinalWaveSupplierFromOffers([
      { supplierId: "B", sku: "SKU-1", cost: 12, stock: 4, source: "csv:dry-run" },
      { supplierId: "C", sku: "SKU-1", cost: 10, stock: 8, source: "api:dry-run" },
    ]);
    expect(fromOffers.data?.supplierId).toBe("C");
  });
});

describe("G05 final wave — price/stock sync, credit, bridges", () => {
  beforeEach(() => {
    process.env.BUZZARD_G05_STORE_PATH = makeTempG05StorePath();
    resetG05IsolatedStore(process.env.BUZZARD_G05_STORE_PATH);
    resetSupplierCreditLedger();
    seedOrderEngineFixtures();
  });
  afterEach(() => {
    resetSupplierCreditLedger();
    clearOrderRegistry();
    closeG05IsolatedStore();
  });

  it("syncs prices and stock locally without purchase", async () => {
    const prices = await syncSupplierPricesLocal({ supplierId: TEST_SUPPLIER_ID, integrationType: "api" });
    assertDryRunShape(prices);
    expect(prices.ok).toBe(true);
    expect(prices.data?.chargeable).toBe(false);
    expect(prices.data?.purchased).toBe(false);
    expect(prices.data?.offers.length).toBe(4);
    expect(prices.data?.offers[0].productId).toBe("reifen-pilot-sport");
    expect(prices.data?.offers[0].applied).toBe(true);

    const stock = await syncSupplierStockLocalDryRun({ supplierId: TEST_SUPPLIER_ID, integrationType: "xml" });
    expect(stock.ok).toBe(true);
    expect(stock.data?.stockBuy).toBe("BLOCKED");
    expect(stock.data?.purchased).toBe(false);
    expect(stock.data?.sellable).toBe(false);
    expect(stock.data?.snapshotKind).toBe("supplier");
    expect(stock.data?.offers.every((offer) => offer.applied === false && offer.sellable === false)).toBe(true);
    const record = getStockRecord("reifen-pilot-sport", TEST_SUPPLIER_ID, "TSA-TIRE-225-45-17");
    expect(record?.quantity).toBe(100);
    expect(listStockRecords({ supplierId: TEST_SUPPLIER_ID }).length).toBeGreaterThan(0);

    const persisted = listG05Offers(TEST_SUPPLIER_ID);
    expect(persisted.length).toBeGreaterThan(0);
    expect(persisted.some((row) => String(row.source || "").includes("supplier-snapshot"))).toBe(true);
  });

  it("bridges product, inventory, and order identities in process", async () => {
    const product = resolveSupplierProductIdentity({
      supplierId: TEST_SUPPLIER_ID,
      supplierSku: "TSA-TIRE-225-45-17",
      ean: "4006633001247",
    });
    expect(product.data?.found).toBe(true);
    expect(product.data?.productId).toBe("reifen-pilot-sport");

    await syncSupplierStockLocalDryRun({ supplierId: TEST_SUPPLIER_ID, integrationType: "api" });
    const inventory = resolveSupplierInventoryIdentity({
      supplierId: TEST_SUPPLIER_ID,
      supplierSku: "TSA-TIRE-225-45-17",
    });
    expect(inventory.data?.found).toBe(true);
    expect(inventory.data?.productId).toBe("reifen-pilot-sport");

    const created = await createOrder(buildSingleItemOrderInput("reifen-pilot-sport"));
    expect(created.ok).toBe(true);
    const order = resolveSupplierOrderIdentity({ orderId: created.order!.orderId });
    expect(order.data?.found).toBe(true);
    expect(order.data?.orderId).toBe(created.order!.orderId);

    const bridged = bridgeSupplierIdentities({
      supplierId: TEST_SUPPLIER_ID,
      sku: "TSA-TIRE-225-45-17",
      orderId: created.order!.orderId,
    });
    expect(bridged.data?.product?.found).toBe(true);
    expect(bridged.data?.order?.found).toBe(true);
  });

  it("persists local credit without money movement", () => {
    const opened = openPersistedCreditAccount(TEST_SUPPLIER_ID, { limit: 50, currency: "EUR" });
    expect(opened.ok).toBe(true);
    const applied = applyPersistedSupplierCredit({
      supplierId: TEST_SUPPLIER_ID,
      amount: 10,
      sku: "TSA-TIRE-225-45-17",
    });
    expect(applied.ok).toBe(true);
    expect(applied.data?.account.balance).toBe(10);
    expect(applied.live).toBe(false);
  });
});

describe("G05 final wave — HTTP plugin", () => {
  it("registers /api/final-wave/suppliers and keeps commercial locks closed", async () => {
    const httpStore = makeTempG05StorePath("g05-http-");
    process.env.BUZZARD_G05_STORE_PATH = httpStore;
    process.env.BUZZARD_G05_HTTP_STORE_PATH = httpStore;
    const plugin = require("../../server/plugins/finalWaveG05SupplierPlugin.js") as {
      register: (app: { get: (routePath: string, handler: FinalWaveRouteHandler) => void; post: (routePath: string, handler: FinalWaveRouteHandler) => void }) => void;
      parseXml: (xml: string) => { ok: boolean; code?: string };
    };

    const routes: Record<string, FinalWaveRouteHandler> = {};
    const app = {
      get(routePath: string, handler: FinalWaveRouteHandler) {
        routes[`GET ${routePath}`] = handler;
      },
      post(routePath: string, handler: FinalWaveRouteHandler) {
        routes[`POST ${routePath}`] = handler;
      },
    };
    plugin.register(app);

    function invoke(key: string, req: Record<string, unknown> = {}) {
      return new Promise<{ status: number; body: Record<string, unknown> }>((resolve) => {
        const res = {
          statusCode: 200,
          status(code: number) {
            this.statusCode = code;
            return this;
          },
          json(body: Record<string, unknown>) {
            resolve({ status: this.statusCode, body });
          },
        };
        routes[key]({ query: {}, params: {}, body: {}, ...req }, res);
      });
    }

    const health = await invoke("GET /api/final-wave/suppliers");
    expect(health.body.live).toBe(false);
    expect(health.body.dryRun).toBe(true);
    expect(health.body.stockBuy).toBe("BLOCKED");
    expect(health.body.accessStatus).toBe("EXTERNAL ACCESS REQUIRED");

    const xml = await invoke("POST /api/final-wave/suppliers/adapters/xml", {
      body: {
        xml: `<?xml version="1.0"?><!DOCTYPE foo [<!ENTITY xxe SYSTEM "file:///etc/passwd">]><catalog><product><title>&xxe;</title></product></catalog>`,
      },
    });
    expect(xml.body.ok).toBe(false);
    expect(xml.body.code).toBe("XXE_BLOCKED");
    expect(plugin.parseXml("<!DOCTYPE x [<!ENTITY y SYSTEM 'file:///etc/passwd'>]>").code).toBe("XXE_BLOCKED");

    const buy = await invoke("POST /api/final-wave/suppliers/stock-buy", { body: { sku: "X" } });
    expect(buy.body.code).toBe("STOCK_BUY_BLOCKED");
    expect(buy.body.live).toBe(false);

    const live = await invoke("POST /api/final-wave/suppliers/live", { body: { supplierId: TEST_SUPPLIER_ID } });
    expect(live.body.code).toBe("EXTERNAL ACCESS REQUIRED");

    const discovery = await invoke("GET /api/final-wave/suppliers/discovery", { query: { query: "TEST" } });
    expect(discovery.body.ok).toBe(true);
    expect(discovery.body.live).toBe(false);
  });
});

describe("G05 wave-3 — unified HTTP and TypeScript store", () => {
  it("writes HTTP feeds into the same isolated store the TypeScript engine reads", async () => {
    const storePath = makeTempG05StorePath("g05-unified-");
    process.env.BUZZARD_G05_STORE_PATH = storePath;
    process.env.BUZZARD_G05_HTTP_STORE_PATH = storePath;
    resetG05IsolatedStore(storePath);

    const plugin = require("../../server/plugins/finalWaveG05SupplierPlugin.js") as {
      register: (app: { get: (routePath: string, handler: FinalWaveRouteHandler) => void; post: (routePath: string, handler: FinalWaveRouteHandler) => void }) => void;
      closeStore: () => void;
    };
    const routes: Record<string, FinalWaveRouteHandler> = {};
    plugin.register({
      get(routePath: string, handler: FinalWaveRouteHandler) {
        routes[`GET ${routePath}`] = handler;
      },
      post(routePath: string, handler: FinalWaveRouteHandler) {
        routes[`POST ${routePath}`] = handler;
      },
    });

    const invoke = (key: string, req: Record<string, unknown> = {}) =>
      new Promise<{ status: number; body: Record<string, unknown> }>((resolve) => {
        const res = {
          statusCode: 200,
          status(code: number) {
            this.statusCode = code;
            return this;
          },
          json(body: Record<string, unknown>) {
            resolve({ status: this.statusCode, body });
          },
        };
        routes[key]({ query: {}, params: {}, body: {}, ...req }, res);
      });

    const api = await invoke("POST /api/final-wave/suppliers/adapters/api", {
      body: { supplierId: TEST_SUPPLIER_ID },
    });
    expect(api.body.ok).toBe(true);
    expect(api.body.live).toBe(false);

    const offers = listG05Offers(TEST_SUPPLIER_ID);
    expect(offers.length).toBeGreaterThan(0);
    expect(offers.some((row) => row.sku === "TSA-TIRE-225-45-17" && row.product_id === "reifen-pilot-sport")).toBe(true);

    const opened = await invoke("POST /api/final-wave/suppliers/credit/open", {
      body: { supplierId: TEST_SUPPLIER_ID, limit: 40 },
    });
    expect(opened.body.ok).toBe(true);
    const applied = await invoke("POST /api/final-wave/suppliers/credit/apply", {
      body: { supplierId: TEST_SUPPLIER_ID, amount: 5 },
    });
    expect(applied.body.ok).toBe(true);

    const tsCredit = openPersistedCreditAccount(TEST_SUPPLIER_ID, { limit: 40, currency: "EUR" });
    expect(tsCredit.ok).toBe(true);
    const httpCredit = await invoke("GET /api/final-wave/suppliers/credit/:supplierId", {
      params: { supplierId: TEST_SUPPLIER_ID },
    });
    expect(httpCredit.body.ok).toBe(true);
    expect((httpCredit.body.account as { supplierId: string }).supplierId).toBe(TEST_SUPPLIER_ID);

    const unified = require("./unifiedStore.js") as {
      compareOfferConsistency: (supplierId: string) => { ok: boolean; mismatches: unknown[] };
    };
    expect(unified.compareOfferConsistency(TEST_SUPPLIER_ID).ok).toBe(true);

    plugin.closeStore();
    closeG05IsolatedStore();
  });

  it("refuses conflicting HTTP and TypeScript store paths", () => {
    process.env.BUZZARD_G05_STORE_PATH = makeTempG05StorePath("g05-a-");
    process.env.BUZZARD_G05_HTTP_STORE_PATH = makeTempG05StorePath("g05-b-");
    const unified = require("./unifiedStore.js") as { resolveUnifiedStorePath: () => string };
    expect(() => unified.resolveUnifiedStorePath()).toThrow(/G05_STORE_PATH_CONFLICT/);
  });

  it("migrates legacy HTTP tables into the canonical store without deleting them", () => {
    const storePath = makeTempG05StorePath("g05-legacy-");
    process.env.BUZZARD_G05_STORE_PATH = storePath;
    delete process.env.BUZZARD_G05_HTTP_STORE_PATH;
    const { openIsolatedStore } = require("../../server/lib/finalWave/isolatedStore.js") as {
      openIsolatedStore: (filePath: string) => {
        exec: (sql: string) => unknown;
        prepare: (sql: string) => { run: (...args: unknown[]) => unknown };
        close: () => void;
      };
    };
    const legacy = openIsolatedStore(storePath);
    legacy.exec(`
      CREATE TABLE g05_http_feeds (
        feed_id TEXT PRIMARY KEY,
        supplier_id TEXT NOT NULL,
        format TEXT NOT NULL,
        record_count INTEGER NOT NULL,
        payload_json TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
    `);
    legacy
      .prepare(
        "INSERT INTO g05_http_feeds (feed_id, supplier_id, format, record_count, payload_json, created_at) VALUES (?, ?, ?, ?, ?, ?)"
      )
      .run(
        "legacy-1",
        TEST_SUPPLIER_ID,
        "api",
        1,
        JSON.stringify([{ sku: "TSA-TIRE-225-45-17", cost: 61, stock: 4 }]),
        new Date().toISOString()
      );
    legacy.close();

    closeG05IsolatedStore();
    openG05IsolatedStore(storePath);
    const offers = listG05Offers(TEST_SUPPLIER_ID);
    expect(offers.some((row) => row.sku === "TSA-TIRE-225-45-17")).toBe(true);
    const reopened = openIsolatedStore(storePath);
    const leftover = (reopened.prepare("SELECT feed_id FROM g05_http_feeds WHERE feed_id = ?") as unknown as { get: (id: string) => unknown }).get("legacy-1") as
      | { feed_id: string }
      | undefined;
    expect(leftover?.feed_id).toBe("legacy-1");
    reopened.close();
    closeG05IsolatedStore();
  });

  it("keeps explicit product ids for non-fixture SKUs and reports unresolved ids", () => {
    const storePath = makeTempG05StorePath("g05-sku-");
    process.env.BUZZARD_G05_STORE_PATH = storePath;
    delete process.env.BUZZARD_G05_HTTP_STORE_PATH;
    resetG05IsolatedStore(storePath);
    const unified = require("./unifiedStore.js") as {
      persistFeed: (input: Record<string, unknown>) => unknown;
      listOffers: (supplierId: string) => Array<{ sku: string; product_id: string | null }>;
      compareOfferConsistency: (supplierId: string) => {
        ok: boolean;
        unresolved: Array<{ sku: string; reason: string }>;
      };
    };

    unified.persistFeed({
      feedId: "wave5-non-fixture-1",
      supplierId: TEST_SUPPLIER_ID,
      format: "manual",
      source: "wave5-non-fixture",
      records: [
        { sku: "EXT-SKU-RESOLVED", productId: "catalog-ext-1", cost: 10, stock: 2 },
        { sku: "EXT-SKU-UNRESOLVED", cost: 11, stock: 3 },
      ],
    });

    const offers = unified.listOffers(TEST_SUPPLIER_ID);
    expect(offers.find((row) => row.sku === "EXT-SKU-RESOLVED")?.product_id).toBe("catalog-ext-1");
    expect(offers.find((row) => row.sku === "EXT-SKU-UNRESOLVED")?.product_id).toBeNull();
    const consistency = unified.compareOfferConsistency(TEST_SUPPLIER_ID);
    expect(consistency.ok).toBe(false);
    expect(consistency.unresolved.some((row) => row.sku === "EXT-SKU-UNRESOLVED" && row.reason === "PRODUCT_ID_UNRESOLVED")).toBe(
      true
    );
    closeG05IsolatedStore();
  });

  it("migrates legacy credit entries with the account currency and does not drop rows", () => {
    const storePath = makeTempG05StorePath("g05-legacy-credit-");
    process.env.BUZZARD_G05_STORE_PATH = storePath;
    delete process.env.BUZZARD_G05_HTTP_STORE_PATH;
    const { openIsolatedStore } = require("../../server/lib/finalWave/isolatedStore.js") as {
      openIsolatedStore: (filePath: string) => {
        exec: (sql: string) => unknown;
        prepare: (sql: string) => { run: (...args: unknown[]) => unknown; get: (...args: unknown[]) => unknown };
        close: () => void;
      };
    };
    const legacy = openIsolatedStore(storePath);
    legacy.exec(`
      CREATE TABLE g05_http_credit (
        supplier_id TEXT PRIMARY KEY,
        currency TEXT NOT NULL,
        credit_limit REAL NOT NULL,
        balance REAL NOT NULL,
        available REAL NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE g05_http_credit_entries (
        entry_id TEXT PRIMARY KEY,
        supplier_id TEXT NOT NULL,
        kind TEXT NOT NULL,
        amount REAL NOT NULL,
        created_at TEXT NOT NULL
      );
    `);
    legacy
      .prepare(
        "INSERT INTO g05_http_credit (supplier_id, currency, credit_limit, balance, available, updated_at) VALUES (?, ?, ?, ?, ?, ?)"
      )
      .run(TEST_SUPPLIER_ID, "CHF", 80, 5, 75, new Date().toISOString());
    legacy
      .prepare(
        "INSERT INTO g05_http_credit_entries (entry_id, supplier_id, kind, amount, created_at) VALUES (?, ?, ?, ?, ?)"
      )
      .run("legacy-credit-1", TEST_SUPPLIER_ID, "APPLY", 5, new Date().toISOString());
    legacy.close();

    closeG05IsolatedStore();
    openG05IsolatedStore(storePath);
    const reopened = openIsolatedStore(storePath);
    const entry = reopened
      .prepare("SELECT entry_id, currency, amount FROM g05_credit_entries WHERE entry_id = ?")
      .get("legacy-credit-1") as { entry_id: string; currency: string; amount: number } | undefined;
    const leftover = reopened.prepare("SELECT entry_id FROM g05_http_credit_entries WHERE entry_id = ?").get("legacy-credit-1") as
      | { entry_id: string }
      | undefined;
    expect(entry?.entry_id).toBe("legacy-credit-1");
    expect(entry?.currency).toBe("CHF");
    expect(entry?.amount).toBe(5);
    expect(leftover?.entry_id).toBe("legacy-credit-1");
    reopened.close();
    closeG05IsolatedStore();
  });
});
