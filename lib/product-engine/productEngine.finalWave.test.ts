import { createRequire } from "module";
import fs from "fs";
import os from "os";
import path from "path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { selectBestSupplier } from "./supplier";
import { getStockAvailability } from "@/lib/inventory-engine/availability";
import { clearStockRegistry } from "@/lib/inventory-engine/registry";
import { applyLocalSupplierStockUpdate } from "@/lib/inventory-engine/management";
import { selectSupplierForOffer } from "@/lib/supplier-engine/completion";
import { isolateProductRegistryForTests, upsertRegistryProduct } from "./registry";
import { buildListingPayload } from "@/lib/marketplace-engine/listing";
import type { ProductEngineProduct } from "./types";

const require = createRequire(import.meta.url);
const runtime = require("./finalWaveRuntime");
const { dispatchFinalWaveProductRequest } = require("./finalWaveHttp");
const plugin = require("../../server/plugins/finalWaveG01ProductPlugin");
const { assertIsolatedPath } = require("../../server/lib/finalWave/pathGuard");

function tempStorePath() {
  return path.join(fs.mkdtempSync(path.join(os.tmpdir(), "g01-product-final-")), "g01-product.sqlite");
}

function buildProduct(overrides: Partial<ProductEngineProduct> = {}): ProductEngineProduct {
  const now = "2026-12-20T00:00:00.000Z";
  return {
    productId: "g01-final-001",
    sku: "BUZ-G01-F00001",
    ean: "4006633001236",
    gtin: "4006633001236",
    brand: "Buzzard Test",
    categoryId: "cat-05-01",
    subcategoryId: "cat-05",
    productType: "automotive",
    status: "DRAFT",
    images: [{ url: "/images/g01-oil.png", alt: "Oil", sortOrder: 0, type: "MAIN" }],
    technicalData: { viscosity: "5W-30", capacity: "5L", acea: "C3", api: "SN" },
    compatibility: [],
    translations: [{ locale: "de-DE", name: "Motoröl 5W-30 Final", description: "Lokales Testprodukt" }],
    supplierOffers: [
      {
        supplierId: "sup-local",
        supplierSku: "SUP-G01-F1",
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
    seo: [{ locale: "de-DE", slug: "motoroel-g01-final" }],
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function envelopeGuard(result: { live: boolean; dryRun: boolean; salesEnabled?: boolean; stockBuy?: string }) {
  expect(result.live).toBe(false);
  expect(result.dryRun).toBe(true);
  expect(result.salesEnabled).toBe(false);
  expect(result.stockBuy).toBe("BLOCKED");
}

describe("G01 final wave — isolated persistence", () => {
  let storePath = "";

  beforeEach(() => {
    storePath = tempStorePath();
    runtime.closeStore();
    const opened = runtime.openStore(storePath);
    expect(opened.ok).toBe(true);
    envelopeGuard(opened);
  });

  afterEach(() => {
    runtime.closeStore();
    clearStockRegistry();
  });

  it("creates, updates, and reloads a product from isolated SQLite", () => {
    const created = runtime.createProduct(buildProduct());
    expect(created.ok).toBe(true);
    envelopeGuard(created);

    const updated = runtime.updateProduct("g01-final-001", {
      translations: [{ locale: "de-DE", name: "Motoröl 5W-30 gespeichert", description: "Lokales Testprodukt" }],
    });
    expect(updated.ok).toBe(true);
    expect(updated.data.translations[0].name).toContain("gespeichert");

    runtime.closeStore();
    const reopened = runtime.openStore(storePath);
    expect(reopened.ok).toBe(true);
    const loaded = runtime.getProduct("g01-final-001");
    expect(loaded.ok).toBe(true);
    expect(loaded.data.sku).toBe("BUZ-G01-F00001");
    expect(loaded.data.translations[0].name).toContain("gespeichert");
    expect(fs.existsSync(storePath)).toBe(true);
    expect(storePath.endsWith("buzzard.db")).toBe(false);
  });

  it("refuses protected catalogs and buzzard.db", () => {
    expect(() => assertIsolatedPath("/workspace/server/data/buzzard.db")).toThrow(/PROTECTED_PATH_REFUSED/);
    const refused = runtime.openStore("/workspace/server/data/buzzard.db");
    expect(refused.ok).toBe(false);
    expect(refused.code).toBe("PROTECTED_PATH_REFUSED");
    envelopeGuard(refused);

    const named = runtime.openStore(path.join(os.tmpdir(), "buzzard.db"));
    expect(named.ok).toBe(false);
    expect(named.code).toBe("PROTECTED_PATH_REFUSED");
  });
});

describe("G01 final wave — validation, lifecycle, category, attributes", () => {
  beforeEach(() => {
    runtime.closeStore();
    runtime.openStore(tempStorePath());
  });

  afterEach(() => {
    runtime.closeStore();
  });

  it("validates a complete product and rejects a missing sku", () => {
    const valid = runtime.validateStoredOrPayload(undefined, buildProduct());
    expect(valid.ok).toBe(true);
    envelopeGuard(valid);

    const invalid = runtime.validateStoredOrPayload(undefined, buildProduct({ sku: "" }));
    expect(invalid.ok).toBe(false);
    expect(invalid.code).toBe("VALIDATION_FAILED");
  });

  it("enforces lifecycle transitions and activation validation", () => {
    expect(runtime.createProduct(buildProduct({ status: "DRAFT" })).ok).toBe(true);
    const skip = runtime.setLifecycle("g01-final-001", "ACTIVE");
    expect(skip.ok).toBe(false);
    expect(skip.code).toBe("INVALID_TRANSITION");

    expect(runtime.setLifecycle("g01-final-001", "PENDING_REVIEW").ok).toBe(true);
    expect(runtime.setLifecycle("g01-final-001", "ACTIVE").ok).toBe(true);
    expect(runtime.getProduct("g01-final-001").data.status).toBe("ACTIVE");
  });

  it("assigns a valid category and stores attributes", () => {
    runtime.createProduct(buildProduct());
    const assigned = runtime.setCategory("g01-final-001", "cat-05-03", "cat-05");
    expect(assigned.ok).toBe(true);
    expect(assigned.data.categoryId).toBe("cat-05-03");

    const attrs = runtime.setAttributes("g01-final-001", { diameter: 280, axlePosition: "front" });
    expect(attrs.ok).toBe(true);
    expect(runtime.readAttributes("g01-final-001").data.diameter).toBe(280);

    const bad = runtime.setCategory("g01-final-001", "cat-05-01", "cat-05-03");
    expect(bad.ok).toBe(false);
    expect(bad.code).toBe("CATEGORY_INVALID");
  });
});

describe("G01 final wave — HTTP handler and plugin", () => {
  beforeEach(() => {
    runtime.closeStore();
    runtime.openStore(tempStorePath());
  });

  afterEach(() => {
    runtime.closeStore();
  });

  it("handles list/get/create/update/validate/lifecycle/category/attributes over the dispatcher", () => {
    const created = dispatchFinalWaveProductRequest({
      method: "POST",
      path: "/api/final-wave/products",
      body: buildProduct(),
    });
    expect(created.status).toBe(201);
    envelopeGuard(created.body);

    const listed = dispatchFinalWaveProductRequest({ method: "GET", path: "/api/final-wave/products" });
    expect(listed.body.ok).toBe(true);
    expect(listed.body.data).toHaveLength(1);

    const fetched = dispatchFinalWaveProductRequest({
      method: "GET",
      path: "/api/final-wave/products/g01-final-001",
    });
    expect(fetched.body.data.productId).toBe("g01-final-001");

    const patched = dispatchFinalWaveProductRequest({
      method: "PATCH",
      path: "/api/final-wave/products/g01-final-001",
      body: {
        brand: "Buzzard Final",
        status: "ACTIVE",
        pricing: { customerPrice: 1 },
      },
    });
    expect(patched.body.ok).toBe(true);
    expect(patched.body.data.brand).toBe("Buzzard Final");
    expect(patched.body.data.status).toBe("DRAFT");
    expect(patched.body.data.pricing.customerPrice).toBe(19.9);

    const validated = dispatchFinalWaveProductRequest({
      method: "POST",
      path: "/api/final-wave/products/g01-final-001/validate",
    });
    expect(validated.body.ok).toBe(true);

    expect(
      dispatchFinalWaveProductRequest({
        method: "POST",
        path: "/api/final-wave/products/g01-final-001/lifecycle",
        body: { status: "PENDING_REVIEW" },
      }).body.ok
    ).toBe(true);

    const category = dispatchFinalWaveProductRequest({
      method: "POST",
      path: "/api/final-wave/products/g01-final-001/category",
      body: { categoryId: "cat-05-03", subcategoryId: "cat-05" },
    });
    expect(category.body.data.categoryId).toBe("cat-05-03");

    const attributes = dispatchFinalWaveProductRequest({
      method: "POST",
      path: "/api/final-wave/products/g01-final-001/attributes",
      body: { attributes: { diameter: 300, axlePosition: "rear" } },
    });
    expect(attributes.body.ok).toBe(true);
    expect(attributes.body.data.technicalData.diameter).toBe(300);
  });

  it("registers plugin routes and blocks commercial actions", () => {
    const routes: Array<{ method: string; path: string }> = [];
    const app = {
      get(routePath: string) {
        routes.push({ method: "GET", path: routePath });
      },
      post(routePath: string) {
        routes.push({ method: "POST", path: routePath });
      },
      patch(routePath: string) {
        routes.push({ method: "PATCH", path: routePath });
      },
      put(routePath: string) {
        routes.push({ method: "PUT", path: routePath });
      },
    };
    plugin.register(app);
    expect(routes.some((r) => r.path === "/api/final-wave/products")).toBe(true);
    expect(routes.some((r) => r.path === "/api/final-wave/products/:id/lifecycle")).toBe(true);
    expect(routes.every((r) => r.path.startsWith("/api/final-wave/products"))).toBe(true);

    runtime.createProduct(buildProduct());
    const blocked = dispatchFinalWaveProductRequest({
      method: "POST",
      path: "/api/final-wave/products/g01-final-001/purchase",
    });
    expect(blocked.status).toBe(403);
    expect(blocked.body.ok).toBe(false);
    envelopeGuard(blocked.body);
    expect(blocked.body.published).toBe(false);
  });
});

describe("G01 final wave — PIM, supplier, inventory, marketplace bridges", () => {
  beforeEach(() => {
    runtime.closeStore();
    runtime.openStore(tempStorePath());
    isolateProductRegistryForTests();
    clearStockRegistry();
  });

  afterEach(() => {
    runtime.closeStore();
    clearStockRegistry();
    try {
      require("../inventory-engine/persistentInventory.js").closePersistentStore();
    } catch {
      /* G03 store was not opened */
    }
    delete process.env.BUZZARD_FINAL_WAVE_G03_DB;
  });

  it("maps a local product onto existing PIM shapes without a live PIM write", () => {
    runtime.createProduct(buildProduct());
    const mapped = runtime.mapPim("g01-final-001");
    expect(mapped.ok).toBe(true);
    envelopeGuard(mapped);
    expect(mapped.data.persistedToPim).toBe(false);
    expect(mapped.data.pimWrite).toBe("BLOCKED");
    expect(mapped.data.catalog.sku).toBe("BUZ-G01-F00001");
    expect(mapped.data.detail.product.sku).toBe("BUZ-G01-F00001");
    expect(mapped.data.productCatalogPim.sku).toBe("BUZ-G01-F00001");
    expect(mapped.data.canonical.identity.sku).toBe("BUZ-G01-F00001");
    expect(mapped.data.canonical.workflow.publishAllowed).toBe(false);
    expect(mapped.data.flat.sku).toBe("BUZ-G01-F00001");
  });

  it("reads supplier offers through existing in-process selection APIs", () => {
    const product = buildProduct();
    runtime.createProduct(product);
    upsertRegistryProduct(product);

    const local = runtime.listOffers("g01-final-001");
    expect(local.ok).toBe(true);
    expect(local.data.offers).toHaveLength(1);
    envelopeGuard(local);

    const selected = runtime.selectOffer("g01-final-001");
    expect(selected.ok).toBe(true);
    expect(selected.data.supplierId).toBe("sup-local");
    expect(selected.data.purchased).toBe(false);

    const engineSelected = selectBestSupplier(product);
    expect(engineSelected?.offer.supplierId).toBe(selected.data.supplierId);

    const supplierEngine = selectSupplierForOffer({ product, sku: product.sku });
    expect(supplierEngine.live).toBe(false);
    expect(supplierEngine.dryRun).toBe(true);

    const buy = runtime.refuseCommercialAction("stock-buy");
    expect(buy.ok).toBe(false);
    expect(buy.code).toBe("STOCK_BUY_BLOCKED");
  });

  it("reads inventory availability from local product stock and the inventory engine", () => {
    const product = buildProduct();
    runtime.createProduct(product);
    upsertRegistryProduct(product);

    const local = runtime.readAvailability("g01-final-001", { quantity: 1 });
    expect(local.ok).toBe(true);
    expect(local.data.available).toBe(true);
    expect(local.data.wmsOpened).toBe(false);
    expect(local.data.source).toBe("isolated-product-store");
    expect(local.data.fallback).toBe(true);
    expect(local.data.persistent).toBe(false);
    expect(local.data.liveStock).toBe(false);
    expect(local.live).toBe(false);
    envelopeGuard(local);

    const synced = applyLocalSupplierStockUpdate({
      productId: product.productId,
      supplierId: "sup-local",
      supplierOfferId: "sup-local:SUP-G01-F1",
      supplierSku: "SUP-G01-F1",
      ean: product.ean,
      rawQuantity: 8,
      source: "local-dry-run",
    });
    expect(synced.live).toBe(false);
    const inventory = getStockAvailability({ productId: product.productId, quantity: 1 });
    expect(inventory.live).toBe(false);
    expect(inventory.dryRun).toBe(true);
    expect(inventory.data?.available).toBe(true);
  });

  it("reads availability from the G03 persistent inventory store when that store has the product", () => {
    const persistent = require("../inventory-engine/persistentInventory.js");
    const g03Path = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "g01-g03-link-")), "g03-inventory.sqlite");
    process.env.BUZZARD_FINAL_WAVE_G03_DB = g03Path;
    persistent.openInventoryStore(g03Path);

    const product = buildProduct();
    runtime.createProduct(product);
    persistent.syncSupplierStockLocal({
      supplierId: "sup-local",
      records: [
        {
          productId: product.productId,
          supplierSku: "SUP-G01-F1",
          supplierOfferId: "SUP-G01-F1",
          rawQuantity: 3,
          bufferValue: 0,
          ean: product.ean,
        },
      ],
    });

    const linked = runtime.readAvailability(product.productId, { quantity: 1 });
    expect(linked.ok).toBe(true);
    expect(linked.data.source).toBe("g03-persistent-inventory");
    expect(linked.data.persistent).toBe(true);
    expect(linked.data.fallback).toBe(false);
    expect(linked.data.liveStock).toBe(false);
    expect(linked.data.available).toBe(true);
    expect(linked.data.saleableQuantity).toBe(3);
    expect(linked.data.wmsOpened).toBe(false);
    envelopeGuard(linked);
  });

  it("exports a marketplace payload with published false and live false", () => {
    runtime.createProduct(buildProduct());
    const exported = runtime.exportMarketplace("g01-final-001", { channel: "amazon", marketId: "DE" });
    expect(exported.ok).toBe(true);
    envelopeGuard(exported);
    expect(exported.published).toBe(false);
    expect(exported.data.published).toBe(false);
    expect(exported.data.live).toBe(false);
    expect(exported.data.payload.dryRun).toBe(true);
    expect(exported.data.payload.marketplaceSku).toBe("amazon-BUZ-G01-F00001");

    const listing = buildListingPayload({
      channel: "amazon",
      sku: "BUZ-G01-F00001",
      productId: "g01-final-001",
      title: "Motoröl 5W-30 Final",
      description: "Lokales Testprodukt",
      price: 19.9,
      currency: "EUR",
      stock: 8,
      ean: "4006633001236",
      marketId: "DE",
    });
    expect(listing.payload?.dryRun).toBe(true);
    expect(listing.payload?.marketplaceId).toBe("amazon");
  });
});
