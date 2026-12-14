import { createRequire } from "node:module";
import Module from "node:module";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import util from "node:util";
import { afterAll, describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const root = path.resolve("/home/ubuntu/buzzard-worktrees/save-full-worktree-c293");
const liveTaxonomy = path.join(root, "data/buzzard_categories.json");
const liveVisibility = path.join(root, "data/buzzard_category_visibility.json");
const liveDatabases = [
  path.join(root, "server/data/buzzard.db"),
  path.resolve("/workspace/server/data/buzzard.db"),
];
const liveRoots = [path.join(root, "data"), path.join(root, "server/data"), path.resolve("/workspace/data"), path.resolve("/workspace/server/data")];

function fileStamp(file) {
  if (!fs.existsSync(file)) return null;
  const stat = fs.statSync(file);
  return { mtimeMs: stat.mtimeMs, size: stat.size };
}

const watched = [liveTaxonomy, liveVisibility, ...liveDatabases];
const stampsBefore = new Map(watched.map((file) => [file, fileStamp(file)]));
const sqliteOpens = [];
const liveWrites = [];
const originalLoad = Module._load;
const originalWriteFileSync = fs.writeFileSync;
const originalCopyFileSync = fs.copyFileSync;

function isLivePath(file) {
  const resolved = path.resolve(String(file ?? ""));
  return liveRoots.some((dir) => resolved === dir || resolved.startsWith(`${dir}${path.sep}`));
}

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

fs.writeFileSync = function guardedWrite(file, ...args) {
  if (isLivePath(file)) liveWrites.push(path.resolve(String(file)));
  return originalWriteFileSync.call(this, file, ...args);
};
fs.copyFileSync = function guardedCopy(source, target, ...args) {
  if (isLivePath(source) || isLivePath(target)) liveWrites.push(path.resolve(String(isLivePath(target) ? target : source)));
  return originalCopyFileSync.call(this, source, target, ...args);
};

const catalogDir = fs.mkdtempSync(path.join(os.tmpdir(), "buzzard-category-real-"));
originalWriteFileSync(
  path.join(catalogDir, "buzzard_category_visibility.json"),
  JSON.stringify({
    version: "1.0.0",
    categories: {
      "cat-01": { status: "ACTIVE" },
      "cat-01-01": { status: "ACTIVE" },
      "cat-02": { status: "DRAFT" },
      "cat-rule-hidden": { status: "HIDDEN" },
      "cat-rule-soon": { status: "COMING_SOON" },
    },
  })
);
process.env.BUZZARD_CATALOG_DIR = catalogDir;
process.env.BUZZARD_SALES_ENABLED = "0";

const { findTaxonomyCategory } = require("../lib/pim/categoryEngine.js");
const { mapPimToStorefront } = require("../lib/storefront/publicProductMapper.js");
const { isProductVisibleOnStorefront } = require("../lib/storefront/storefrontVisibility.js");
const { getCategoryStatus, isVisibleToCustomer } = require("../lib/categoryVisibility.js");
const { searchCatalog } = require("../lib/storefront/storefrontSearchService.js");

afterAll(() => {
  Module._load = originalLoad;
  fs.writeFileSync = originalWriteFileSync;
  fs.copyFileSync = originalCopyFileSync;
});

function visible(product, options = {}) {
  return isProductVisibleOnStorefront(product, { ...options, skipValidation: true });
}

function row(partial) {
  return {
    id: partial.id,
    sku: partial.sku,
    title: partial.title,
    description: "Read-only category fixture.",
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

const parent = findTaxonomyCategory("textil");
const child = findTaxonomyCategory("damen-bekleidung");
const grandchild = child?.children?.[0];
const other = findTaxonomyCategory("kosmetik-und-koerperpflege");

const fixtures = [
  row({ id: "iso-parent", sku: "TX-1", title: "Textil Muster", category: "cat-01", price: 20 }),
  row({ id: "iso-child", sku: "OF-1", title: "Ölfilter", category: "cat-01-01", price: 10 }),
  row({ id: "iso-grand", sku: "AF-1", title: "Luftfilter", category: grandchild?.id, price: 50 }),
  row({ id: "iso-other", sku: "KO-1", title: "Kosmetik Muster", category: "cat-02", price: 30 }),
  row({ id: "iso-hidden", sku: "TX-H", title: "Textil Muster", category: "cat-01", visibility: "HIDDEN" }),
  row({ id: "iso-demo", sku: "DEMO-1", title: "Textil Muster", category: "cat-01" }),
  row({ id: "iso-draft", sku: "TX-D", title: "Textil Muster", category: "cat-01", status: "DRAFT" }),
  row({ id: "iso-cat-hidden", sku: "HD-1", title: "Verborgene Kategorie", category: "cat-rule-hidden" }),
  row({ id: "iso-soon", sku: "SO-1", title: "Kommende Kategorie", category: "cat-rule-soon" }),
];

function listed(query) {
  return searchCatalog({ limit: 20, ...query }, {
    listProducts: () => fixtures,
    isProductVisibleOnStorefront: visible,
  });
}

describe("real category tree and visibility", () => {
  it("reads the real taxonomy and resolves slugs without writing it", () => {
    const document = JSON.parse(fs.readFileSync(liveTaxonomy, "utf8"));
    const liveRules = JSON.parse(fs.readFileSync(liveVisibility, "utf8"));
    expect(document.categories).toHaveLength(53);
    expect(document.categories.every((category) => category.id && category.slug && Array.isArray(category.children))).toBe(true);
    expect(parent).toMatchObject({ id: "cat-01", slug: "textil", name: "Textil" });
    expect(parent.children.some((category) => category.id === "cat-01-01" && category.slug === "damen-bekleidung")).toBe(true);
    expect(child).toMatchObject({ id: "cat-01-01", slug: "damen-bekleidung" });
    expect(child.children.length).toBeGreaterThan(0);
    expect(grandchild.id).toBeTruthy();
    expect(findTaxonomyCategory("cat-01").slug).toBe("textil");
    expect(findTaxonomyCategory(grandchild.slug).id).toBe(grandchild.id);
    expect(other).toMatchObject({ id: "cat-02", slug: "kosmetik-und-koerperpflege" });
    expect(liveRules.categories["cat-01"].status).toBe("ACTIVE");
    expect(getCategoryStatus("cat-01").status).toBe("ACTIVE");
    expect(getCategoryStatus("cat-02").status).toBe("DRAFT");
    expect(getCategoryStatus("cat-rule-hidden").status).toBe("HIDDEN");
    expect(getCategoryStatus("cat-rule-soon").status).toBe("COMING_SOON");
    expect(isVisibleToCustomer("ACTIVE")).toBe(true);
    expect(isVisibleToCustomer("COMING_SOON")).toBe(true);
    expect(isVisibleToCustomer("DRAFT")).toBe(false);
    expect(isVisibleToCustomer("HIDDEN")).toBe(false);
  });

  it("maps a real child category and filters the real parent tree", () => {
    const mapped = mapPimToStorefront(fixtures[1]);
    expect(mapped.categoryId).toBe("cat-01-01");
    expect(mapped.categorySlug).toBe("damen-bekleidung");
    expect(mapped.catalogMode).toBe(true);
    expect(mapped.buyNowEnabled).toBe(false);
    expect(mapped.addToCartEnabled).toBe(false);
    expect(mapped.media).toEqual([]);

    expect(visible(fixtures[0])).toBe(true);
    expect(visible(fixtures[3])).toBe(false);
    expect(visible(fixtures[4])).toBe(false);
    expect(visible(fixtures[5])).toBe(false);
    expect(visible(fixtures[6])).toBe(false);
    expect(visible(fixtures[7])).toBe(false);
    expect(visible(fixtures[8])).toBe(true);

    expect(listed({ category: "textil" }).items.map((item) => item.sku).sort()).toEqual(["AF-1", "OF-1", "TX-1"]);
    expect(listed({ category: "damen-bekleidung" }).items.map((item) => item.sku).sort()).toEqual(["AF-1", "OF-1"]);
    expect(listed({ category: grandchild.slug }).items.map((item) => item.sku)).toEqual(["AF-1"]);
    expect(listed({ category: "kosmetik-und-koerperpflege" }).total).toBe(0);
    expect(listed({ category: "cat-rule-hidden" }).total).toBe(0);
    expect(listed({ category: "cat-rule-soon" }).items.map((item) => item.sku)).toEqual(["SO-1"]);
    expect(listed({ category: "textil", q: "oelfilter" }).items.map((item) => item.sku)).toEqual(["OF-1"]);
    expect(listed({ category: "textil", q: "filter", minPrice: 30 }).items.map((item) => item.sku)).toEqual(["AF-1"]);
    expect(listed({ category: "textil" }).catalogMode).toBe(true);
  });

  it("does not open sqlite or write the live catalog", () => {
    const sqliteModule = require.cache[require.resolve("better-sqlite3")];
    expect(util.types.isProxy(sqliteModule.exports)).toBe(true);
    expect(sqliteOpens).toEqual([]);
    expect(liveWrites).toEqual([]);
    expect(process.env.BUZZARD_SALES_ENABLED).toBe("0");
    for (const file of watched) expect(fileStamp(file)).toEqual(stampsBefore.get(file));
  });
});
