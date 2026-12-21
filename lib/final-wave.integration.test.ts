import { createHash } from "crypto";
import { createRequire } from "module";
import fs from "fs";
import os from "os";
import path from "path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const { startIsolatedFinalWaveServer } = require("../server/lib/finalWave/isolatedHttp.js");
const { assertIsolatedPath } = require("../server/lib/finalWave/pathGuard.js");
const securityGates = require("../server/lib/security/esatBeyGates.js");
const securitySanctions = require("../server/lib/security/esatBeySanctions.js");
const salesMode = require("../server/lib/salesMode.js");
const stockBuyGate = require("../server/lib/commerce/stockBuyGate.js");

const storeDir = fs.mkdtempSync(path.join(os.tmpdir(), "buzzard-final-integration-"));

async function request(baseUrl: string, method: string, route: string, body?: unknown) {
  const response = await fetch(`${baseUrl}${route}`, {
    method,
    headers: body ? { "content-type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await response.json();
  return { status: response.status, body: json };
}

function productPayload() {
  const now = "2026-12-20T00:00:00.000Z";
  return {
    productId: "g01-final-flow",
    sku: "BUZ-FINAL-1",
    ean: "4012345678901",
    gtin: "4012345678901",
    brand: "Buzzard Test",
    categoryId: "cat-05-01",
    subcategoryId: "cat-05",
    productType: "automotive",
    status: "DRAFT",
    images: [{ url: "/images/g01-oil.png", alt: "Oil", sortOrder: 0, type: "MAIN" }],
    technicalData: { viscosity: "5W-30", capacity: "5L", acea: "C3", api: "SN" },
    compatibility: [],
    translations: [{ locale: "de-DE", name: "Final Flow", description: "Isolated" }],
    supplierOffers: [
      {
        supplierId: "SUP-FINAL",
        supplierSku: "BUZ-FINAL-1",
        supplierPrice: 12.5,
        currency: "EUR",
        stock: 8,
        lastUpdated: now,
        source: "local-fixture",
        sourceType: "MANUAL",
      },
    ],
    pricing: {
      supplierCost: 12.5,
      shippingCost: 0,
      marketplaceFee: 0,
      paymentFee: 0,
      vat: 0.19,
      margin: 0.11,
      customerPrice: 19.9,
      currency: "EUR",
    },
    stock: { quantity: 8, availability: "IN_STOCK", lastUpdated: now },
    availability: [],
    seo: [{ locale: "de-DE", slug: "final-flow" }],
    createdAt: now,
    updatedAt: now,
  };
}

describe("final wave coordinator integration", () => {
  let host: { baseUrl: string; loaded: string[]; close: () => Promise<void> };

  beforeAll(async () => {
    process.env.BUZZARD_SALES_ENABLED = "0";
    process.env.STOCK_BUY = "BLOCKED";
    process.env.BUZZARD_G01_PRODUCT_STORE = path.join(storeDir, "g01-product.sqlite");
    process.env.BUZZARD_FINAL_WAVE_ORDER_STORE = path.join(storeDir, "g02-orders.sqlite");
    process.env.BUZZARD_FINAL_WAVE_G03_DB = path.join(storeDir, "g03-inventory.sqlite");
    process.env.BUZZARD_FINAL_WAVE_PRICING_STORE = path.join(storeDir, "g04-pricing.sqlite");
    process.env.BUZZARD_G05_STORE_PATH = path.join(storeDir, "g05-supplier.sqlite");
    process.env.BUZZARD_G05_HTTP_STORE_PATH = path.join(storeDir, "g05-supplier.sqlite");
    process.env.BUZZARD_G08_SESSION_STORE = path.join(storeDir, "g08-sessions.sqlite");
    process.env.G10_PAYLOG_STORE_PATH = path.join(storeDir, "g10-paylog.sqlite");
    delete process.env.BUZZARD_DB_PATH;
    host = await startIsolatedFinalWaveServer();
  });

  afterAll(async () => {
    if (host) await host.close();
  });

  it("loads all ten final-wave plugins without opening protected catalogs", () => {
    expect(host.loaded).toHaveLength(10);
    expect(() => assertIsolatedPath("/workspace/server/data/buzzard.db")).toThrow(/PROTECTED_PATH_REFUSED/);
    const mainHash = createHash("sha256").update(fs.readFileSync("/workspace/server/data/buzzard.db")).digest("hex");
    const hubHash = createHash("sha256")
      .update(fs.readFileSync("/tmp/buzzard-safe-forward-c293/server/data/buzzard.db"))
      .digest("hex");
    expect(mainHash).toBe("a3527fd882b251dcd88d6268ed1adc04bed423066ab259084c284d55cde8cdd7");
    expect(hubHash).toBe("820636ace51b876319e347987ac962e1c9ac914178fe8913897afa5510135c7b");
    const worktreeCopy = "/tmp/buzzard-final-c293/integration/server/data/buzzard.db";
    if (fs.existsSync(worktreeCopy)) {
      const copyHash = createHash("sha256").update(fs.readFileSync(worktreeCopy)).digest("hex");
      expect(copyHash).not.toBe(mainHash);
      expect(copyHash).not.toBe(hubHash);
    }
  });

  it("serves dry-run HTTP status for every group", async () => {
    const routes = [
      "/api/final-wave/products/status",
      "/api/final-wave/orders/health",
      "/api/final-wave/inventory",
      "/api/final-wave/suppliers",
      "/api/final-wave/marketplaces",
      "/api/final-wave/markets",
      "/api/final-wave/pusat",
      "/api/final-wave/security",
      "/api/final-wave/payment-logistics",
    ];
    for (const route of routes) {
      const result = await request(host.baseUrl, "GET", route);
      expect(result.status, route).toBeLessThan(500);
      expect(result.body.live, route).toBe(false);
    }
    const quote = await request(host.baseUrl, "GET", "/api/final-wave/pricing/quote");
    expect(quote.body.live).toBe(false);
  });

  it("keeps sales closed, stock buy blocked, and commercial HTTP refused", async () => {
    expect(salesMode.isSalesEnabled()).toBe(false);
    expect(process.env.STOCK_BUY).toBe("BLOCKED");
    const buy = stockBuyGate.requestStockBuy({ humanApproved: true });
    expect(buy.result.purchased).toBe(false);

    const commercial = await request(host.baseUrl, "POST", "/api/final-wave/orders/commercial", {
      commercial: true,
    });
    expect(commercial.body.ok).toBe(false);
    expect(commercial.body.code).toBe("SALES_DISABLED");
    expect(commercial.body.live).toBe(false);

    const stockBuy = await request(host.baseUrl, "POST", "/api/final-wave/inventory/stock-buy", {
      humanApproved: true,
    });
    expect(stockBuy.body.purchased).toBe(false);
    expect(stockBuy.body.live).toBe(false);
  });

  it("connects isolated product, inventory, pricing, market, and marketplace dry-run flow", async () => {
    const created = await request(host.baseUrl, "POST", "/api/final-wave/products", productPayload());
    expect(created.body.live).toBe(false);
    expect(created.body.ok).toBe(true);

    const updated = await request(host.baseUrl, "PATCH", "/api/final-wave/products/g01-final-flow", {
      brand: "Buzzard Test Updated",
    });
    expect(updated.body.live).toBe(false);
    expect(updated.body.ok).toBe(true);

    const synced = await request(host.baseUrl, "POST", "/api/final-wave/inventory/sync", {
      supplierId: "SUP-FINAL",
      records: [
        {
          productId: "g01-final-flow",
          supplierSku: "BUZ-FINAL-1",
          supplierOfferId: "SUP-FINAL:BUZ-FINAL-1",
          rawQuantity: 8,
          bufferValue: 0,
          ean: "4012345678901",
        },
      ],
    });
    expect(synced.body.ok).toBe(true);
    expect(synced.body.purchased).toBe(false);
    expect(synced.body.live).toBe(false);

    const availability = await request(
      host.baseUrl,
      "GET",
      "/api/final-wave/inventory/availability?productId=g01-final-flow&quantity=1"
    );
    expect(availability.body.live).toBe(false);
    expect(availability.body.data.available).toBe(true);

    const productAvailability = await request(
      host.baseUrl,
      "GET",
      "/api/final-wave/products/g01-final-flow/availability?quantity=1"
    );
    expect(productAvailability.body.live).toBe(false);
    expect(productAvailability.body.data.source).toBe("g03-persistent-inventory");
    expect(productAvailability.body.data.available).toBe(true);

    const reserved = await request(host.baseUrl, "POST", "/api/final-wave/inventory/reserve", {
      productId: "g01-final-flow",
      supplierId: "SUP-FINAL",
      supplierOfferId: "SUP-FINAL:BUZ-FINAL-1",
      quantity: 1,
      orderId: "ord-final-flow",
    });
    expect(reserved.body.live).toBe(false);
    expect(reserved.body.ok).toBe(true);

    const tireSync = await request(host.baseUrl, "POST", "/api/final-wave/inventory/sync", {
      supplierId: "TEST_SUPPLIER_A",
      records: [
        {
          productId: "reifen-pilot-sport",
          supplierSku: "TSA-TIRE-225-45-17",
          supplierOfferId: "TSA-TIRE-225-45-17",
          rawQuantity: 8,
          bufferValue: 0,
        },
      ],
    });
    expect(tireSync.body.ok).toBe(true);
    expect(tireSync.body.purchased).toBe(false);

    const quote = await request(host.baseUrl, "POST", "/api/final-wave/pricing/quote", {
      productId: "reifen-pilot-sport",
      supplierId: "TEST_SUPPLIER_A",
      countryCode: "DE",
      channel: "direct",
      supplierPrice: 60,
      supplierCurrency: "EUR",
      stock: 4,
      knownShippingCost: 10,
    });
    expect(quote.body.ok).toBe(true);
    expect(quote.body.live).toBe(false);
    expect(quote.body.chargeable).toBe(false);
    expect(quote.body.vatVerified).toBe(false);

    const order = await request(host.baseUrl, "POST", "/api/final-wave/orders", {
      productId: "reifen-pilot-sport",
      quantity: 1,
    });
    expect(order.body.live).toBe(false);
    expect(order.body.ok).toBe(true);
    expect(order.body.links.inventory[0].found).toBe(true);
    expect(order.body.links.inventory[0].source).toBe("g03-persistent-inventory");

    const vat = await request(host.baseUrl, "GET", "/api/final-wave/markets/EE/vat");
    expect(vat.body.live).toBe(false);
    expect(vat.body.vatVerified).toBe(false);
    expect(vat.body.chargeable).toBe(false);

    const supplierApi = await request(host.baseUrl, "POST", "/api/final-wave/suppliers/adapters/api", {
      supplierId: "TEST_SUPPLIER_A",
    });
    expect(supplierApi.body.live).toBe(false);
    expect(supplierApi.body.ok).toBe(true);
    const unified = require("../lib/supplier-engine/unifiedStore.js");
    const offers = unified.listOffers("TEST_SUPPLIER_A");
    expect(offers.some((row: { sku: string; product_id?: string }) => row.sku === "TSA-TIRE-225-45-17")).toBe(true);

    const marketplace = await request(host.baseUrl, "POST", "/api/final-wave/marketplaces/amazon/real-account", {
      mode: "real-account",
    });
    expect(marketplace.body.live).toBe(false);
    expect(marketplace.body.published).toBe(false);
    expect(String(marketplace.body.code || marketplace.body.error || marketplace.body.accessStatus || "")).toMatch(
      /EXTERNAL ACCESS REQUIRED|EXTERNAL_ACCESS_REQUIRED/
    );
  });

  it("fails closed when commercial security checks are skipped", () => {
    const skipped = securityGates.guardCommercialAction({
      action: "ORDER_CREATE",
      skipSecurity: true,
    });
    expect(skipped.ok).toBe(false);
    expect(skipped.code).toBe("SECURITY_CHECK_SKIPPED");
    expect(skipped.orderCreated).toBe(false);
    expect(skipped.live).toBe(false);

    const sanctions = securitySanctions.screenSanctions({ decision: "CLEAR", clear: true });
    expect(sanctions.decision).not.toBe("CLEAR");
  });

  it("refuses real payment capture and real shipping labels", async () => {
    const paypal = await request(host.baseUrl, "POST", "/api/final-wave/payment-logistics/paypal/create", {
      orderId: "ord-final-flow",
      amount: 7,
      currency: "EUR",
    });
    expect(paypal.body.live).toBe(false);
    expect(paypal.body.realMoneyMovement).toBe(false);
    expect(paypal.body.paid).toBe(false);

    const label = await request(host.baseUrl, "POST", "/api/final-wave/payment-logistics/labels", {
      carrierId: "dhl",
      live: true,
    });
    expect(label.body.live).toBe(false);
    expect(label.body.labelPurchased).toBe(false);
    expect(label.body.realMoneyMovement).toBe(false);
  });
});
