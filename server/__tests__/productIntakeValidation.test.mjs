import { createRequire } from "node:module";
import Module from "node:module";
import fs from "node:fs";
import path from "node:path";
import util from "node:util";
import { afterAll, describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const sqliteOpens = [];
const originalLoad = Module._load;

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

const liveFiles = [
  path.resolve("/home/ubuntu/buzzard-worktrees/save-full-worktree-c293/server/data/buzzard.db"),
  path.resolve("/workspace/server/data/buzzard.db"),
  path.resolve("/home/ubuntu/buzzard-worktrees/save-full-worktree-c293/data/buzzard_categories.json"),
];

function fileStamp(file) {
  if (!fs.existsSync(file)) return null;
  const stat = fs.statSync(file);
  return { mtimeMs: stat.mtimeMs, size: stat.size };
}

const stampsBefore = new Map(liveFiles.map((file) => [file, fileStamp(file)]));
process.env.BUZZARD_SALES_ENABLED = "0";

const { validateProduct } = require("../lib/productValidator.js");

afterAll(() => {
  Module._load = originalLoad;
});

function base(overrides = {}) {
  return {
    sku: "OF-1",
    name: "Ölfilter",
    supplier_id: "local-supplier",
    supplier_sku: "OF-1",
    brand: "Nord",
    description: "Motor yağı için yedek filtre.",
    category_id: "cat-01",
    price: { amount: 12.5, currency: "eur" },
    stock: 4,
    ...overrides,
  };
}

describe("product intake validation", () => {
  it("accepts a complete draft and normalizes the currency", () => {
    const result = validateProduct(base());
    expect(result.ok).toBe(true);
    expect(result.product.price).toEqual({ amount: 12.5, currency: "EUR" });
    expect(result.product.stock).toBe(4);
    expect(result.product.category_id).toBe("cat-01");
    expect(result.product.status).toBe("draft");
    expect(result.product.buy_now_enabled).toBe(false);
    expect(result.warnings).not.toContain("brand_missing");
  });

  it("rejects bad stock, currency, name, category, and checksum before intake", () => {
    expect(validateProduct(base({ stock: -3 })).errors).toContain("invalid_stock");
    expect(validateProduct(base({ stock: "yok" })).errors).toContain("invalid_stock");
    expect(validateProduct(base({ price: { amount: 10, currency: "EURO" } })).errors).toContain("invalid_currency");
    expect(validateProduct(base({ name: "Öl" })).errors).toContain("name_too_short");
    expect(validateProduct(base({ category_id: "cat-does-not-exist" })).errors).toContain("category_unknown");
    expect(validateProduct(base({ ean_gtin: "4006381333931" })).errors).toContain("invalid_ean_checksum");
    const slug = validateProduct(base({ category_id: "textil" }));
    expect(slug.ok).toBe(true);
    expect(slug.product.category_id).toBe("textil");
  });

  it("warns when a new product has no brand, description, or stock figure", () => {
    const result = validateProduct(base({
      brand: "",
      description: "",
      stock: undefined,
      price: undefined,
    }));
    expect(result.ok).toBe(true);
    expect(result.warnings).toEqual(expect.arrayContaining(["brand_missing", "description_short", "STOCK_UNKNOWN"]));
    expect(result.product.stock).toBe(0);
  });

  it("does not open sqlite or write the live catalog", () => {
    const sqliteModule = require.cache[require.resolve("better-sqlite3")];
    expect(util.types.isProxy(sqliteModule.exports)).toBe(true);
    expect(sqliteOpens).toEqual([]);
    expect(process.env.BUZZARD_SALES_ENABLED).toBe("0");
    for (const file of liveFiles) expect(fileStamp(file)).toEqual(stampsBefore.get(file));
  });
});
