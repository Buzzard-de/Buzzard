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
import { getStockRecord } from "@/lib/inventory-engine";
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
    const record = getStockRecord("reifen-pilot-sport", TEST_SUPPLIER_ID, "TSA-TIRE-225-45-17");
    expect(record?.quantity).toBeGreaterThanOrEqual(0);

    const persisted = listG05Offers(TEST_SUPPLIER_ID);
    expect(persisted.length).toBeGreaterThan(0);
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
    process.env.BUZZARD_G05_HTTP_STORE_PATH = makeTempG05StorePath("g05-http-");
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
