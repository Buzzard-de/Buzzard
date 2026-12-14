import { createRequire } from "node:module";
import Module from "node:module";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const dbPath = path.join(os.tmpdir(), `buzzard-intake-gate-${process.pid}.db`);
const sqliteOpens = [];
const originalLoad = Module._load;
const liveDbFiles = [
  path.resolve("/home/ubuntu/buzzard-worktrees/save-full-worktree-c293/server/data/buzzard.db"),
  path.resolve("/workspace/server/data/buzzard.db"),
];
const categoryFile = path.resolve("/home/ubuntu/buzzard-worktrees/save-full-worktree-c293/data/buzzard_categories.json");

function isSqliteLoader(request) {
  const name = String(request);
  return name === "better-sqlite3" || name === "node:sqlite" || name.includes(`${path.sep}better-sqlite3${path.sep}`);
}

Module._load = function patchedLoad(request, parent, isMain) {
  const loaded = originalLoad.call(this, request, parent, isMain);
  if (!isSqliteLoader(request) || typeof loaded !== "function") return loaded;
  const wrapped = new Proxy(loaded, {
    construct(target, args, newTarget) {
      sqliteOpens.push(String(args[0] ?? ""));
      return Reflect.construct(target, args, newTarget);
    },
  });
  for (const entry of Object.values(require.cache)) {
    if (entry && entry.exports === loaded) entry.exports = wrapped;
  }
  return wrapped;
};

function fileStamp(file) {
  if (!fs.existsSync(file)) return null;
  const stat = fs.statSync(file);
  return { mtimeMs: stat.mtimeMs, size: stat.size };
}

const stampsBefore = new Map([categoryFile, ...liveDbFiles].map((file) => [file, fileStamp(file)]));
process.env.BUZZARD_DB_PATH = dbPath;
process.env.BUZZARD_SALES_ENABLED = "0";

const { validateCoreIntake } = require("../lib/productValidator.js");
const productCore = require("../lib/pim/productCore.js");
const productService = require("../lib/productService.js");
const pimCatalog = require("../lib/pimCatalog.js");
const { importSupplierFeed } = require("../lib/supplier/supplierImportPipeline.js");

const actor = { source: "ADMIN", actorId: "intake-gate" };

function listProducts() {
  if (!fs.existsSync(dbPath)) return [];
  const Database = require("better-sqlite3");
  const database = new Database(dbPath, { readonly: true, fileMustExist: true });
  const rows = database.prepare(
    "SELECT sku, title, currency, stock, taxonomy_category_id, manufacturer, brand_id FROM pim_core_products"
  ).all();
  database.close();
  return rows;
}

function skus() {
  return listProducts().map((row) => row.sku);
}

afterAll(() => {
  Module._load = originalLoad;
  for (const suffix of ["", "-wal", "-shm"]) {
    if (fs.existsSync(`${dbPath}${suffix}`)) fs.unlinkSync(`${dbPath}${suffix}`);
  }
});

describe("product create gate", () => {
  it("keeps a missing brand as a warning and does not reject an unknown text brand", () => {
    const missing = validateCoreIntake({ sku: "BR-1", title: "Regalblech Satz", price: 12.5, currency: "EUR" });
    expect(missing.ok).toBe(true);
    expect(missing.warnings).toContain("brand_missing");
    expect(missing.brand.status).toBe("missing");

    const unknown = validateCoreIntake({ sku: "BR-2", title: "Regalblech Satz", brand: "Nord", price: 12.5, currency: "EUR" });
    expect(unknown.ok).toBe(true);
    expect(unknown.warnings).toContain("brand_not_in_catalog");
    expect(unknown.brand.normalized).toBe("Nord");

    const known = validateCoreIntake({ sku: "BR-3", title: "Regalblech Satz", brand: "bmw", price: 12.5, currency: "EUR" });
    expect(known.ok).toBe(true);
    expect(known.brand).toMatchObject({ status: "known", normalized: "BMW" });
    expect(known.warnings).not.toContain("brand_not_in_catalog");

    const bad = validateCoreIntake({ sku: "BR-4", title: "Regalblech Satz", brand: 12, price: 12.5, currency: "EUR" });
    expect(bad.ok).toBe(false);
    expect(bad.errors).toEqual(["invalid_brand"]);
  });

  it("rejects a bad csv, xml, or api feed row and still does not write", () => {
    const opensBefore = sqliteOpens.length;
    const feed = importSupplierFeed({
      supplierId: "api-supplier-dry",
      format: "csv",
      records: [
        {
          supplier_category: "automotive/bremssystem",
          sku: "FEED-OK",
          title: "Brake pad set",
          brand: "ATE",
          mpn: "P85073",
          images: ["https://cdn.test-supplier.example.de/p85073.jpg"],
          ean_gtin: "4006381333937",
          price: 12.5,
          currency: "EUR",
          stock: 2,
        },
        {
          supplier_category: "automotive/bremssystem",
          sku: "FEED-STOCK",
          title: "Brake pad set",
          brand: "ATE",
          price: 12.5,
          currency: "EUR",
          stock: -3,
        },
        {
          supplier_category: "automotive/bremssystem",
          sku: "FEED-CUR",
          title: "Brake pad set",
          brand: "ATE",
          price: 12.5,
          currency: "EURO",
          stock: 1,
        },
      ],
    });
    const xml = importSupplierFeed({
      supplierId: "api-supplier-dry",
      format: "xml",
      records: [{ sku: "FEED-XML", title: "Öl", price: 4, currency: "EUR", stock: 1 }],
    });
    expect(feed.pimWrite).toBe(false);
    expect(feed.catalog.map((row) => row.supplierSku)).toEqual(["FEED-OK"]);
    expect(feed.rejected.map((row) => row.code).sort()).toEqual(["invalid_currency", "invalid_stock"]);
    expect(feed.rejected.every((row) => row.pimWrite === false)).toBe(true);
    expect(feed.processed.every((row) => row.pimWrite === false)).toBe(true);
    expect(xml.catalog).toEqual([]);
    expect(xml.rejected[0].code).toBe("name_too_short");
    expect(xml.pimWrite).toBe(false);
    expect(sqliteOpens.length).toBe(opensBefore);
    expect(fs.existsSync(dbPath)).toBe(false);
  });

  it("stops createProduct before any database write when the product is invalid", () => {
    expect(() => productCore.createProduct({
      sku: "GATE-STOCK",
      title: "Regalblech Satz",
      price: 12.5,
      currency: "EUR",
      stock: -3,
    }, actor)).toThrow(/invalid_stock/);
    expect(fs.existsSync(dbPath)).toBe(false);
    expect(sqliteOpens).toEqual([]);

    expect(() => productCore.createProduct({
      sku: "GATE-CUR",
      title: "Regalblech Satz",
      price: 12.5,
      currency: "EURO",
      stock: 1,
    }, actor)).toThrow(/invalid_currency/);

    expect(() => productCore.createProduct({
      sku: "GATE-CAT",
      title: "Regalblech Satz",
      price: 12.5,
      currency: "EUR",
      stock: 1,
      category: "cat-does-not-exist",
    }, actor)).toThrow(/category_unknown/);

    expect(() => productCore.createProduct({
      sku: "GATE-NAME",
      title: "Öl",
      price: 12.5,
      currency: "EUR",
      stock: 1,
    }, actor)).toThrow(/name_too_short/);
    expect(fs.existsSync(dbPath)).toBe(false);
  });

  it("inserts a valid product and keeps later rejections out of the table", () => {
    const created = productCore.createProduct({
      sku: "GATE-OK",
      title: "Regalblech Satz",
      price: 12.5,
      currency: "eur",
      stock: 4,
      category: "cat-01",
      brand: "bmw",
    }, actor);
    expect(created.sku).toBe("GATE-OK");
    expect(created.title).toBe("Regalblech Satz");
    expect(created.currency).toBe("EUR");
    expect(created.price).toBe(12.5);
    expect(created.stock).toBe(4);
    expect(created.category).toBe("cat-01");
    expect(created.manufacturer).toBe("BMW");

    const before = skus();
    expect(before).toContain("GATE-OK");
    expect(() => productCore.createProduct({
      sku: "GATE-AFTER",
      title: "Regalblech Satz",
      price: 9,
      currency: "EUR",
      stock: -1,
    }, actor)).toThrow(/invalid_stock/);
    expect(skus()).toEqual(before);

    const canonical = productService.recordCanonicalProduct({
      sku: "GATE-CANON",
      stock: -2,
      price: 5,
      currency: "EUR",
    }, actor);
    expect(canonical.error).toMatch(/name_required|invalid_stock/);
    expect(skus()).toEqual(before);

    const named = productService.recordCanonicalProduct({
      sku: "GATE-ONLY-SKU",
      title: "",
      price: 5,
      currency: "EUR",
      stock: 1,
    }, actor);
    expect(named.error).toMatch(/name_required/);
    expect(skus()).not.toContain("GATE-ONLY-SKU");

    const catalog = pimCatalog.createProduct({
      sku: "GATE-PIM",
      title: "Pim katalog satiri",
      price: 8,
      currency: "EURO",
      stock: 1,
    }, actor);
    expect(catalog.error).toMatch(/invalid_currency/);
    expect(skus()).not.toContain("GATE-PIM");

    const legacyName = productCore.createProduct({
      sku: "GATE-LABEL",
      title: "Bremsscheibe vorn",
      price: 20,
      currency: "EUR",
      stock: 1,
      category: "Bremssystem",
    }, actor);
    expect(legacyName.sku).toBe("GATE-LABEL");
    expect(skus()).toContain("GATE-LABEL");

    const phaseShape = productCore.createProduct({
      sku: "PHASE11-SYN-GATE",
      supplierSku: "PHASE11-SYN-GATE",
      ean: "5901234999993",
      gtin: "5901234999993",
      title: "Phase 11 synthetic brake pad",
      brand: "ATE",
      category: "cat-05-03",
      price: 0,
      stock: 0,
      status: "DRAFT",
      visibility: "HIDDEN",
    }, actor);
    expect(phaseShape.title).toBe("Phase 11 synthetic brake pad");
    expect(phaseShape.stock).toBe(0);
    expect(phaseShape.currency).toBe("EUR");
    expect(phaseShape.category).toBe("cat-05-03");
  });

  it("rejects an unknown brand id and accepts a real brand id without dropping a draft", () => {
    const Database = require("better-sqlite3");
    const database = new Database(dbPath, { readonly: true, fileMustExist: true });
    const brand = database.prepare("SELECT id, name FROM pim_core_brands WHERE name = ?").get("Buzzard Demo");
    database.close();
    expect(brand).toBeTruthy();

    const before = skus();
    expect(() => productCore.createProduct({
      sku: "GATE-BRAND-BAD",
      title: "Regalblech Satz",
      price: 12.5,
      currency: "EUR",
      stock: 1,
      brandId: 99999,
    }, actor)).toThrow(/brand_unknown/);
    expect(skus()).toEqual(before);

    const saved = productCore.createProduct({
      sku: "GATE-BRAND-OK",
      title: "Regalblech Satz",
      price: 12.5,
      currency: "EUR",
      stock: 1,
      brandId: brand.id,
    }, actor);
    expect(saved.brandId).toBe(brand.id);
    expect(skus()).toContain("GATE-BRAND-OK");

    const draft = productCore.createProduct({
      sku: "GATE-DRAFT",
      title: "Taslak urun adi",
      price: 3,
      currency: "EUR",
      stock: 0,
    }, actor);
    expect(draft.sku).toBe("GATE-DRAFT");
    expect(draft.brandId == null).toBe(true);

    const unknownBrand = productCore.createProduct({
      sku: "GATE-NORD",
      title: "Nord taslak urun",
      brand: "Nord",
      price: 4,
      currency: "EUR",
      stock: 1,
    }, actor);
    expect(unknownBrand.manufacturer).toBe("Nord");
    expect(unknownBrand.brandId == null).toBe(true);
  });

  it("leaves the live catalog untouched and keeps sales disabled", () => {
    expect(process.env.BUZZARD_SALES_ENABLED).toBe("0");
    for (const opened of sqliteOpens) {
      const resolved = path.resolve(opened);
      expect(resolved.startsWith(os.tmpdir())).toBe(true);
      expect(liveDbFiles.includes(resolved)).toBe(false);
      expect(path.basename(resolved)).not.toBe("buzzard.db");
    }
    for (const [file, stamp] of stampsBefore) {
      expect(fileStamp(file)).toEqual(stamp);
    }
  });
});
