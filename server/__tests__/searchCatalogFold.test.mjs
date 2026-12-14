import { createRequire } from "node:module";
import Module from "node:module";
import fs from "node:fs";
import path from "node:path";
import util from "node:util";
import { afterAll, describe, expect, it } from "vitest";

const sqliteOpens = [];
const originalLoad = Module._load;
function isSqliteLoader(request) {
  const name = String(request);
  return name === "better-sqlite3" || name === "node:sqlite" || name.includes(`${path.sep}better-sqlite3${path.sep}`) || name.includes(`${path.sep}node_sqlite`);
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

const require = createRequire(import.meta.url);
const cacheBefore = Object.keys(require.cache);
const loadedBeforeSpy = cacheBefore.some(
  (item) => item.endsWith(`${path.sep}server${path.sep}lib${path.sep}db.js`) || item.includes(`${path.sep}better-sqlite3${path.sep}`)
);

const liveCatalogs = [
  path.resolve("/home/ubuntu/buzzard-worktrees/save-full-worktree-c293/server/data/buzzard.db"),
  path.resolve("/workspace/server/data/buzzard.db"),
];

function fileStamp(file) {
  if (!fs.existsSync(file)) return null;
  const stat = fs.statSync(file);
  return { mtimeMs: stat.mtimeMs, size: stat.size };
}

const catalogBefore = new Map(liveCatalogs.map((file) => [file, fileStamp(file)]));
process.env.BUZZARD_SALES_ENABLED = "0";

const { searchCatalog } = require("../lib/storefront/storefrontSearchService.js");
const productIdentifiers = require("../lib/pim/productIdentifiers.js");
const originalCheckIdentifiers = productIdentifiers.checkIdentifiers;
let identifierLookups = 0;
productIdentifiers.checkIdentifiers = () => {
  identifierLookups += 1;
  return [];
};

afterAll(() => {
  productIdentifiers.checkIdentifiers = originalCheckIdentifiers;
  Module._load = originalLoad;
});

function fixture(partial) {
  return {
    id: partial.id,
    sku: partial.sku,
    ean: "4006381333937",
    gtin: "4006381333937",
    mpn: "ISO-MPN",
    title: partial.title,
    description: "Isolated fixture. This row is not a catalog record.",
    shortDescription: "",
    brand: { id: "brand-iso", name: "Nord", slug: "nord" },
    category: null,
    attributes: { fitment: partial.fitment || "" },
    images: [],
    documents: [],
    price: partial.price ?? 12,
    currency: "EUR",
    stock: partial.stock ?? 3,
    status: partial.status || "READY",
    visibility: partial.visibility || "PUBLIC",
    seo: {},
  };
}

const fixtures = [
  fixture({ id: "iso-oil", sku: "OF-1", title: "Ölfilter" }),
  fixture({ id: "iso-oil-ascii", sku: "OF-2", title: "Oelfilter" }),
  fixture({ id: "iso-street", sku: "ST-1", title: "Straße" }),
  fixture({ id: "iso-street-ascii", sku: "ST-2", title: "Strasse" }),
  fixture({ id: "iso-brake", sku: "BR-1", title: "Bremsscheibe", price: 40 }),
  fixture({ id: "iso-hidden", sku: "OF-H", title: "Ölfilter", visibility: "HIDDEN" }),
  fixture({ id: "iso-demo", sku: "DEMO-1", title: "Ölfilter" }),
  fixture({ id: "iso-draft", sku: "OF-D", title: "Ölfilter", status: "DRAFT" }),
];

let listCalls = 0;
function listProducts() {
  listCalls += 1;
  return fixtures;
}

function titles(query) {
  return searchCatalog(query, { listProducts }).items.map((item) => item.title).sort();
}

describe("isolated storefront searchCatalog fold", () => {
  it("matches both spellings through searchCatalog and keeps ordinary results", () => {
    expect(loadedBeforeSpy).toBe(false);
    expect(titles({ q: "oelfilter", limit: 20 })).toEqual(["Oelfilter", "Ölfilter"]);
    expect(titles({ q: "Ölfilter", limit: 20 })).toEqual(["Oelfilter", "Ölfilter"]);
    expect(titles({ q: "Strasse", limit: 20 })).toEqual(["Strasse", "Straße"]);
    expect(titles({ q: "Straße", limit: 20 })).toEqual(["Strasse", "Straße"]);
    expect(titles({ q: "Bremsscheibe", limit: 20 })).toEqual(["Bremsscheibe"]);
    expect(titles({ q: "zzz-yok", limit: 20 })).toEqual([]);
    expect(titles({ q: "OF-1", limit: 20 })).toEqual(["Ölfilter"]);
    expect(titles({ limit: 20 }).sort()).toEqual(["Bremsscheibe", "Oelfilter", "Strasse", "Straße", "Ölfilter"]);

    expect(titles({ q: "filter", limit: 20 })).toEqual(["Oelfilter", "Ölfilter"]);
    const priced = searchCatalog({ q: "filter", minPrice: 30, limit: 20 }, { listProducts });
    expect(priced.total).toBe(0);
    const brake = searchCatalog({ sku: "BR-1", limit: 20 }, { listProducts });
    expect(brake.items.map((item) => item.sku)).toEqual(["BR-1"]);
    expect(brake.catalogMode).toBe(true);
    expect(brake.blockedExcluded).toBe(true);
    expect(listCalls).toBeGreaterThan(0);
    expect(identifierLookups).toBeGreaterThan(0);
  });

  it("does not open the live catalog database", () => {
    const sqliteModule = require.cache[require.resolve("better-sqlite3")];
    expect(util.types.isProxy(sqliteModule.exports)).toBe(true);
    expect(process.env.BUZZARD_SALES_ENABLED).toBe("0");
    expect(sqliteOpens).toEqual([]);
    for (const file of liveCatalogs) {
      expect(fileStamp(file)).toEqual(catalogBefore.get(file));
    }
    const result = searchCatalog({ q: "oelfilter", limit: 20 }, { listProducts });
    expect(result.items.map((item) => item.id).every((id) => id.startsWith("iso-"))).toBe(true);
    expect(sqliteOpens).toEqual([]);
    for (const file of liveCatalogs) {
      expect(fileStamp(file)).toEqual(catalogBefore.get(file));
    }
  });
});
