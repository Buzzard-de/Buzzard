import { createRequire } from "node:module";
import Module from "node:module";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import util from "node:util";
import { afterAll, describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const sqliteOpens = [];
const catalogReads = [];
const originalLoad = Module._load;
const originalReadFileSync = fs.readFileSync;
const originalCopyFileSync = fs.copyFileSync;
const originalOpenSync = fs.openSync;

function isSqliteLoader(request) {
  const name = String(request);
  return name === "better-sqlite3" || name === "node:sqlite" || name.includes(`${path.sep}better-sqlite3${path.sep}`);
}

function noteCatalogRead(file) {
  const resolved = path.resolve(String(file ?? ""));
  const liveRoots = [
    "/home/ubuntu/buzzard-worktrees/save-full-worktree-c293/data",
    "/home/ubuntu/buzzard-worktrees/save-full-worktree-c293/server/data",
    "/workspace/data",
    "/workspace/server/data",
  ];
  if (liveRoots.some((root) => resolved === root || resolved.startsWith(`${root}${path.sep}`))) {
    catalogReads.push(resolved);
  }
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

fs.readFileSync = function patchedRead(file, ...args) {
  noteCatalogRead(file);
  return originalReadFileSync.call(this, file, ...args);
};
fs.copyFileSync = function patchedCopy(source, target, ...args) {
  noteCatalogRead(source);
  noteCatalogRead(target);
  return originalCopyFileSync.call(this, source, target, ...args);
};
fs.openSync = function patchedOpen(file, ...args) {
  noteCatalogRead(file);
  return originalOpenSync.call(this, file, ...args);
};

const liveFiles = [
  path.resolve("/home/ubuntu/buzzard-worktrees/save-full-worktree-c293/server/data/buzzard.db"),
  path.resolve("/workspace/server/data/buzzard.db"),
  path.resolve("/home/ubuntu/buzzard-worktrees/save-full-worktree-c293/data/buzzard_categories.json"),
  path.resolve("/home/ubuntu/buzzard-worktrees/save-full-worktree-c293/data/buzzard_category_visibility.json"),
];

function fileStamp(file) {
  if (!fs.existsSync(file)) return null;
  const stat = fs.statSync(file);
  return { mtimeMs: stat.mtimeMs, size: stat.size };
}

const stampsBefore = new Map(liveFiles.map((file) => [file, fileStamp(file)]));
process.env.BUZZARD_SALES_ENABLED = "0";
const isolatedCatalogDir = fs.mkdtempSync(path.join(os.tmpdir(), "buzzard-category-test-"));
fs.writeFileSync(
  path.join(isolatedCatalogDir, "buzzard_category_visibility.json"),
  JSON.stringify({ version: "1.0.0", categories: {} })
);
process.env.BUZZARD_CATALOG_DIR = isolatedCatalogDir;

const { searchCatalog } = require("../lib/storefront/storefrontSearchService.js");
const { isProductVisibleOnStorefront } = require("../lib/storefront/storefrontVisibility.js");

afterAll(() => {
  Module._load = originalLoad;
  fs.readFileSync = originalReadFileSync;
  fs.copyFileSync = originalCopyFileSync;
  fs.openSync = originalOpenSync;
});

const filters = {
  id: "cat-filters",
  children: [
    { id: "cat-oil", children: [] },
    { id: "cat-air", children: [] },
  ],
};
const brakes = { id: "cat-brakes", children: [] };

function findCategory(categoryId) {
  function walk(nodes) {
    for (const node of nodes) {
      if (node.id === categoryId) return node;
      const found = node.children ? walk(node.children) : null;
      if (found) return found;
    }
    return null;
  }
  return walk([filters, brakes]);
}

function product(partial) {
  return {
    id: partial.id,
    sku: partial.sku,
    title: partial.title,
    description: "Isolated category fixture.",
    brand: { id: "brand-iso", name: "Nord", slug: "nord" },
    category: partial.category,
    subcategory: partial.subcategory || null,
    attributes: {},
    images: [],
    documents: [],
    price: partial.price ?? 10,
    currency: "EUR",
    stock: 2,
    status: partial.status || "READY",
    visibility: partial.visibility || "PUBLIC",
    seo: {},
  };
}

const fixtures = [
  product({ id: "iso-oil", sku: "OF-1", title: "Ölfilter", category: "cat-oil", price: 10 }),
  product({ id: "iso-oil-ascii", sku: "OF-2", title: "Oelfilter", category: "cat-oil", price: 12 }),
  product({ id: "iso-air", sku: "AF-1", title: "Luftfilter", category: "cat-air", price: 50 }),
  product({ id: "iso-brake", sku: "BR-1", title: "Bremsscheibe", category: "cat-brakes", price: 40 }),
  product({ id: "iso-sub", sku: "OF-S", title: "Nebenfilter", category: "cat-brakes", subcategory: "cat-oil", price: 15 }),
  product({ id: "iso-hidden", sku: "OF-H", title: "Ölfilter", category: "cat-oil", visibility: "HIDDEN" }),
  product({ id: "iso-demo", sku: "DEMO-1", title: "Ölfilter", category: "cat-oil" }),
  product({ id: "iso-draft", sku: "OF-D", title: "Ölfilter", category: "cat-oil", status: "DRAFT" }),
];

function mapProduct(row) {
  return {
    id: row.id,
    sku: row.sku,
    title: row.title,
    gtin: null,
    ean: null,
    mpn: null,
    brand: row.brand,
    categoryId: row.category,
    categorySlug: row.category,
    attributes: {},
    price: Number(row.price) || 0,
    stock: Number(row.stock) || 0,
  };
}

function visibleWithoutCatalogFile(row, options) {
  return isProductVisibleOnStorefront(
    { ...row, category: null, subcategory: null, taxonomy_category_id: null },
    { ...options, skipValidation: true }
  );
}

function run(query) {
  return searchCatalog(query, {
    listProducts: () => fixtures,
    findTaxonomyCategory: findCategory,
    mapPimToStorefront: mapProduct,
    isProductVisibleOnStorefront: visibleWithoutCatalogFile,
  });
}

function skus(query) {
  return run(query).items.map((item) => item.sku).sort();
}

describe("storefront category filter", () => {
  it("uses the production category walk and the production visibility rules", () => {
    expect(isProductVisibleOnStorefront(
      { title: "Ölfilter", sku: "OF-1", status: "READY", visibility: "PUBLIC" },
      { skipValidation: true }
    )).toBe(true);
    expect(isProductVisibleOnStorefront(
      { title: "Ölfilter", sku: "OF-H", status: "READY", visibility: "HIDDEN" },
      { skipValidation: true }
    )).toBe(false);
    expect(isProductVisibleOnStorefront(
      { title: "Ölfilter", sku: "DEMO-1", status: "READY", visibility: "PUBLIC" },
      { skipValidation: true }
    )).toBe(false);
    expect(isProductVisibleOnStorefront(
      { title: "Ölfilter", sku: "OF-D", status: "DRAFT", visibility: "PUBLIC" },
      { skipValidation: true }
    )).toBe(false);

    expect(skus({ category: "cat-filters", limit: 20 })).toEqual(["AF-1", "OF-1", "OF-2", "OF-S"]);
    expect(skus({ category: "cat-oil", limit: 20 })).toEqual(["OF-1", "OF-2", "OF-S"]);
    expect(skus({ category: "cat-brakes", limit: 20 })).toEqual(["BR-1", "OF-S"]);
    expect(skus({ category: "cat-air", limit: 20 })).toEqual(["AF-1"]);
    expect(run({ category: "cat-missing", limit: 20 }).total).toBe(0);
  });

  it("keeps text and price filters inside the selected category", () => {
    expect(skus({ category: "cat-filters", q: "oelfilter", limit: 20 })).toEqual(["OF-1", "OF-2"]);
    expect(skus({ category: "cat-filters", q: "Bremsscheibe", limit: 20 })).toEqual([]);
    expect(skus({ category: "cat-filters", q: "filter", minPrice: 30, limit: 20 })).toEqual(["AF-1"]);
    const result = run({ category: "cat-oil", q: "Ölfilter", limit: 20 });
    expect(result.catalogMode).toBe(true);
    expect(result.items.map((item) => item.sku).sort()).toEqual(["OF-1", "OF-2"]);
  });

  it("does not open the live catalog or sqlite", () => {
    const sqliteModule = require.cache[require.resolve("better-sqlite3")];
    expect(util.types.isProxy(sqliteModule.exports)).toBe(true);
    expect(sqliteOpens).toEqual([]);
    expect(catalogReads).toEqual([]);
    expect(process.env.BUZZARD_SALES_ENABLED).toBe("0");
    for (const file of liveFiles) expect(fileStamp(file)).toEqual(stampsBefore.get(file));
  });
});
