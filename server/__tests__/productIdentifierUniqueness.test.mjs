import { createRequire } from "node:module";
import Module from "node:module";
import fs from "node:fs";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const sqliteOpens = [];
const originalLoad = Module._load;

function isSqliteLoader(request) {
  const name = String(request);
  return name === "better-sqlite3" || name === "node:sqlite" || name.includes(`${path.sep}better-sqlite3${path.sep}`);
}

Module._load = function patchedLoad(request, parent, isMain) {
  if (request === "../db" && String(parent?.filename || "").endsWith(`${path.sep}productIdentifiers.js`)) {
    return { db: memory };
  }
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

const Database = require("better-sqlite3");
const memory = new Database(":memory:");
memory.exec(`
  CREATE TABLE pim_core_products (
    id TEXT PRIMARY KEY,
    sku TEXT NOT NULL,
    ean TEXT,
    gtin TEXT,
    mpn TEXT
  );
`);
memory.prepare("INSERT INTO pim_core_products (id, sku, ean, gtin, mpn) VALUES (?, ?, ?, ?, ?)").run(
  "row-1",
  "OF-1",
  "4006381333937",
  "4006381333937",
  "MPN-1"
);
memory.prepare("INSERT INTO pim_core_products (id, sku, ean, gtin, mpn) VALUES (?, ?, ?, ?, ?)").run(
  "row-2",
  "BR-1",
  "4006381333931",
  "1111111111116",
  "MPN-2"
);

const liveFiles = [
  path.resolve("/home/ubuntu/buzzard-worktrees/save-full-worktree-c293/server/data/buzzard.db"),
  path.resolve("/workspace/server/data/buzzard.db"),
];

function fileStamp(file) {
  if (!fs.existsSync(file)) return null;
  const stat = fs.statSync(file);
  return { mtimeMs: stat.mtimeMs, size: stat.size };
}

const stampsBefore = new Map(liveFiles.map((file) => [file, fileStamp(file)]));
process.env.BUZZARD_SALES_ENABLED = "0";

const sourcePath = path.resolve("server/lib/pim/productIdentifiers.js");
const source = fs.readFileSync(sourcePath, "utf8");
const { checkIdentifiers, assertUnique, findDuplicate } = require("../lib/pim/productIdentifiers.js");

afterAll(() => {
  memory.close();
  Module._load = originalLoad;
});

describe("real product identifier uniqueness", () => {
  it("runs the repository function against the in-memory table", () => {
    expect(source).toContain("function checkIdentifiers");
    expect(source).toContain("pim_core_products");
    expect(checkIdentifiers.toString()).toContain("existingSku");
    expect(findDuplicate.toString()).toContain("pim_core_products");
    expect(Object.keys(require.cache).some((item) => item.endsWith(`${path.sep}server${path.sep}lib${path.sep}db.js`))).toBe(false);
  });

  it("detects the same GTIN and EAN and ignores different values", () => {
    const duplicate = checkIdentifiers({ sku: "NEW-1", ean: "4006381333937", gtin: "4006381333937", mpn: "NEW-MPN" });
    expect(duplicate.map((issue) => issue.field).sort()).toEqual(["ean", "gtin"]);
    expect(duplicate.every((issue) => issue.existingSku === "OF-1" && issue.value === "4006381333937")).toBe(true);

    expect(checkIdentifiers({
      sku: "NEW-2",
      ean: "4006381333931",
      gtin: "1111111111116",
      mpn: "MPN-2",
    }).map((issue) => issue.field).sort()).toEqual(["ean", "gtin", "mpn"]);

    expect(checkIdentifiers({ sku: "NEW-3", ean: "0000000000017", gtin: "0000000000024" })).toEqual([]);
    expect(checkIdentifiers({ sku: "NEW-4", gtin: "4006381333931" })).toEqual([]);
    expect(checkIdentifiers({ sku: "NEW-5", ean: "1111111111116" })).toEqual([]);
  });

  it("treats empty and unmatched identifiers as safe and excludes the same row", () => {
    expect(checkIdentifiers({ sku: "", ean: "", gtin: null, mpn: undefined })).toEqual([]);
    expect(checkIdentifiers({ sku: "NEW-6", ean: "   ", gtin: "' OR 1=1 --", mpn: "missing" })).toEqual([]);
    expect(checkIdentifiers({
      sku: "OF-1",
      ean: "4006381333937",
      gtin: "4006381333937",
      mpn: "MPN-1",
      excludeId: "row-1",
    })).toEqual([]);
    expect(checkIdentifiers({ sku: "OF-1" })).toEqual([
      { field: "sku", value: "OF-1", existingSku: "OF-1" },
    ]);

    expect(() => assertUnique({ sku: "NEW-7", ean: "4006381333937" })).toThrow(/Duplicate EAN/);
    try {
      assertUnique({ sku: "NEW-7", ean: "4006381333937" });
    } catch (error) {
      expect(error.code).toBe("duplicate_ean");
    }
    expect(() => assertUnique({ sku: "NEW-8", ean: "999", gtin: "998", mpn: "997" })).not.toThrow();
  });

  it("opens only the in-memory database", () => {
    expect(sqliteOpens).toEqual([":memory:"]);
    expect(process.env.BUZZARD_SALES_ENABLED).toBe("0");
    for (const file of liveFiles) expect(fileStamp(file)).toEqual(stampsBefore.get(file));
  });
});
