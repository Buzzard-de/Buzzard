import { createRequire } from "node:module";
import Module from "node:module";
import fs from "node:fs";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const sqliteOpens = [];
const originalLoad = Module._load;
let memory;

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
const schemaSource = fs.readFileSync(path.resolve("server/lib/db.js"), "utf8");
const brandStart = schemaSource.indexOf("CREATE TABLE IF NOT EXISTS pim_core_brands (");
const brandEnd = schemaSource.indexOf(");", brandStart);
const brandSql = schemaSource.slice(brandStart, brandEnd + 2);
const tableStart = schemaSource.indexOf("CREATE TABLE IF NOT EXISTS pim_core_products (");
const tableEnd = schemaSource.indexOf(");", tableStart);
const tableSql = schemaSource.slice(tableStart, tableEnd + 2);
const indexSql = ["idx_pim_core_ean", "idx_pim_core_gtin", "idx_pim_core_mpn"].map((name) => {
  const start = schemaSource.indexOf(`CREATE UNIQUE INDEX IF NOT EXISTS ${name}`);
  const end = schemaSource.indexOf(";", start);
  return schemaSource.slice(start, end + 1);
});

memory = new Database(":memory:");
memory.pragma("foreign_keys = ON");
memory.exec(brandSql);
memory.exec(tableSql);
for (const statement of indexSql) memory.exec(statement);

const insert = memory.prepare(
  "INSERT INTO pim_core_products (id, sku, title, ean, gtin, mpn) VALUES (?, ?, ?, ?, ?, ?)"
);
insert.run("row-1", "OF-1", "Ölfilter", "4006381333937", "4006381333937", "MPN-1");
insert.run("row-2", "BR-1", "Bremsscheibe", "4006381333931", "1111111111116", "MPN-2");

const liveDatabases = [
  path.resolve("/home/ubuntu/buzzard-worktrees/save-full-worktree-c293/server/data/buzzard.db"),
  path.resolve("/workspace/server/data/buzzard.db"),
];

function fileStamp(file) {
  if (!fs.existsSync(file)) return null;
  const stat = fs.statSync(file);
  return { mtimeMs: stat.mtimeMs, size: stat.size };
}

const stampsBefore = new Map(liveDatabases.map((file) => [file, fileStamp(file)]));
process.env.BUZZARD_SALES_ENABLED = "0";

const { checkIdentifiers, assertUnique, findDuplicate } = require("../lib/pim/productIdentifiers.js");

afterAll(() => {
  memory.close();
  Module._load = originalLoad;
});

describe("identifier functions on the db.js product schema", () => {
  it("uses the product table and unique indexes from db.js", () => {
    expect(brandSql.startsWith("CREATE TABLE IF NOT EXISTS pim_core_brands (")).toBe(true);
    expect(tableSql.startsWith("CREATE TABLE IF NOT EXISTS pim_core_products (")).toBe(true);
    expect(indexSql.map((sql) => sql.includes("WHERE") && sql.endsWith(";"))).toEqual([true, true, true]);
    const columns = memory.prepare("PRAGMA table_info(pim_core_products)").all().map((column) => column.name);
    expect(columns).toEqual(expect.arrayContaining(["id", "sku", "ean", "gtin", "mpn", "title"]));
    const indexes = memory.prepare("PRAGMA index_list(pim_core_products)").all();
    for (const name of ["idx_pim_core_ean", "idx_pim_core_gtin", "idx_pim_core_mpn"]) {
      expect(indexes).toContainEqual(expect.objectContaining({ name, unique: 1 }));
    }
    expect(findDuplicate.toString()).toContain("pim_core_products");
    expect(Object.keys(require.cache).some((item) => item.endsWith(`${path.sep}server${path.sep}lib${path.sep}db.js`))).toBe(false);
  });

  it("matches duplicate identifiers and rejects a second schema insert", () => {
    expect(checkIdentifiers({ sku: "NEW-1", ean: "4006381333937", gtin: "4006381333937", mpn: "MPN-1" }).map((issue) => issue.field).sort())
      .toEqual(["ean", "gtin", "mpn"]);
    expect(checkIdentifiers({ sku: "NEW-2", gtin: "4006381333931" })).toEqual([]);
    expect(checkIdentifiers({ sku: "NEW-3", ean: "1111111111116" })).toEqual([]);
    expect(checkIdentifiers({ sku: "NEW-4", ean: "0000000000017", gtin: "0000000000024", mpn: "NEW-MPN" })).toEqual([]);
    expect(checkIdentifiers({
      sku: "OF-1",
      ean: "4006381333937",
      gtin: "4006381333937",
      mpn: "MPN-1",
      excludeId: "row-1",
    })).toEqual([]);
    expect(checkIdentifiers({ sku: "", ean: "", gtin: null, mpn: undefined })).toEqual([]);
    expect(checkIdentifiers({ sku: "NEW-5", ean: "   ", gtin: "' OR 1=1 --" })).toEqual([]);

    expect(() => insert.run("row-ean", "EAN-2", "Kopie", "4006381333937", "2222222222222", "MPN-EAN")).toThrow(/UNIQUE/);
    expect(() => insert.run("row-gtin", "GTIN-2", "Kopie", "2222222222222", "4006381333937", "MPN-GTIN")).toThrow(/UNIQUE/);
    expect(() => insert.run("row-mpn", "MPN-2", "Kopie", "3333333333333", "3333333333334", "MPN-1")).toThrow(/UNIQUE/);
    expect(() => insert.run("row-cross", "CROSS-1", "Kopie", "3333333333335", "4006381333931", "MPN-CROSS")).not.toThrow();
    expect(() => insert.run("blank-1", "BLANK-1", "Leer", "", "", "")).not.toThrow();
    expect(() => insert.run("blank-2", "BLANK-2", "Leer", "", "", "")).not.toThrow();
    expect(() => insert.run("null-1", "NULL-1", "Leer", null, null, null)).not.toThrow();
    expect(() => insert.run("null-2", "NULL-2", "Leer", null, null, null)).not.toThrow();

    expect(() => assertUnique({ sku: "NEW-6", ean: "4006381333937" })).toThrow(/Duplicate EAN/);
    try {
      assertUnique({ sku: "NEW-6", ean: "4006381333937" });
    } catch (error) {
      expect(error.code).toBe("duplicate_ean");
    }
  });

  it("opens only the in-memory database", () => {
    expect(sqliteOpens).toEqual([":memory:"]);
    expect(process.env.BUZZARD_SALES_ENABLED).toBe("0");
    for (const file of liveDatabases) expect(fileStamp(file)).toEqual(stampsBefore.get(file));
  });
});
