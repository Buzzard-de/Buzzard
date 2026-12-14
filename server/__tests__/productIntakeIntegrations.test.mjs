import { createRequire } from "node:module";
import Module from "node:module";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const dbPath = path.join(os.tmpdir(), `buzzard-intake-http-${process.pid}.db`);
const dataDir = path.join(os.tmpdir(), `buzzard-intake-data-${process.pid}`);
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
process.env.BUZZARD_DATA_DIR = dataDir;
process.env.BUZZARD_SALES_ENABLED = "0";

const { CsvSupplierAdapter } = require("../lib/supplier/csvSupplierAdapter.js");
const { XmlSupplierAdapter } = require("../lib/supplier/xmlSupplierAdapter.js");
const { importSupplierFeed } = require("../lib/supplier/supplierImportPipeline.js");
const { login } = require("../lib/auth.js");
const pimCorePlugin = require("../plugins/pimCorePlugin.js");
const { runPipeline } = require("../lib/pim/importPipeline.js");
const productStaging = require("../lib/pim/productStagingService.js");
const { importCandidate } = require("../lib/pim/productCatalogMigration.js");
const { db } = require("../lib/db.js");

function listSkus() {
  if (!fs.existsSync(dbPath)) return [];
  return db.prepare("SELECT sku FROM pim_core_products").all().map((row) => row.sku);
}

function createServer() {
  const routes = [];
  const app = {
    get(routePath, handler) { routes.push({ method: "GET", routePath, handler }); },
    post(routePath, handler) { routes.push({ method: "POST", routePath, handler }); },
    patch(routePath, handler) { routes.push({ method: "PATCH", routePath, handler }); },
  };
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, "http://127.0.0.1");
    const route = routes.find((entry) => entry.method === req.method && entry.routePath === url.pathname);
    res.status = function status(code) {
      this.statusCode = code;
      return this;
    };
    res.json = function json(body) {
      const data = JSON.stringify(body || {});
      if (!this.headersSent) this.writeHead(this.statusCode || 200, { "content-type": "application/json" });
      this.end(data);
    };
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => {
      const text = Buffer.concat(chunks).toString("utf8");
      try {
        req.body = text ? JSON.parse(text) : {};
      } catch {
        res.status(400).json({ success: false, message: "invalid_json" });
        return;
      }
      if (!route) {
        res.status(404).json({ error: "not_found" });
        return;
      }
      Promise.resolve(route.handler(req, res)).catch((error) => {
        if (!res.headersSent) res.status(500).json({ success: false, message: error.message });
      });
    });
  });
  pimCorePlugin.register(app);
  return server;
}

function post(port, routePath, token, body) {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify(body || {});
    const req = http.request(
      {
        hostname: "127.0.0.1",
        port,
        path: routePath,
        method: "POST",
        headers: {
          authorization: `Bearer ${token}`,
          "content-type": "application/json",
          "content-length": Buffer.byteLength(payload),
        },
      },
      (res) => {
        const chunks = [];
        res.on("data", (chunk) => chunks.push(chunk));
        res.on("end", () => {
          const text = Buffer.concat(chunks).toString("utf8");
          resolve({ status: res.statusCode, body: text ? JSON.parse(text) : {} });
        });
      }
    );
    req.on("error", reject);
    req.end(payload);
  });
}

function insertStaging(id, normalized) {
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO pim_core_product_staging(
      id, import_job_id, source_supplier_code, supplier_sku,
      raw_json, normalized_json, provenance_json, validation_json, quality_json,
      lifecycle_status, created_at, updated_at, validated_at
    ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)
  `).run(
    id,
    "imp-intake",
    "local-supplier",
    normalized.sku,
    "{}",
    JSON.stringify(normalized),
    "{}",
    "{}",
    "{}",
    "VALIDATED",
    now,
    now,
    now
  );
}

const validCandidate = (sku, overrides = {}) => ({
  source: "p1",
  sourceId: sku,
  sku,
  title: "Migrationsblech Satz",
  description: "Yeterince uzun bir urun aciklamasi.",
  category: "cat-01",
  price: 12.5,
  currency: "EUR",
  stock: 4,
  images: [],
  supplier: null,
  supplierSku: null,
  ...overrides,
});

afterAll(() => {
  Module._load = originalLoad;
  for (const suffix of ["", "-wal", "-shm"]) {
    if (fs.existsSync(`${dbPath}${suffix}`)) fs.unlinkSync(`${dbPath}${suffix}`);
  }
});

describe("product intake integrations", () => {
  it("runs the CSV and XML adapters through the shared gate", () => {
    const opensBefore = sqliteOpens.length;
    const csv = new CsvSupplierAdapter().parseLocalFeed([
      "sku,name,brand,mpn,gtin,category,price,currency,stock,images",
      "CSV-OK,Brake pad set,ATE,P85073,4006381333937,automotive/bremssystem,12.5,EUR,2,https://cdn.test-supplier.example.de/p85073.jpg",
      "CSV-STOCK,Brake pad set,ATE,P85073,4006381333937,automotive/bremssystem,12.5,EUR,-3,https://cdn.test-supplier.example.de/p85073.jpg",
      "CSV-CUR,Brake pad set,ATE,P85073,4006381333937,automotive/bremssystem,12.5,EURO,1,https://cdn.test-supplier.example.de/p85073.jpg",
    ].join("\n"));
    const xml = new XmlSupplierAdapter().parseLocalFeed(`<?xml version="1.0"?>
      <products>
        <product>
          <sku>XML-OK</sku><name>Brake pad set</name><brand>ATE</brand><mpn>P85073</mpn>
          <gtin>4006381333937</gtin><category>automotive/bremssystem</category>
          <price>12.5</price><currency>EUR</currency><stock>2</stock>
          <images>https://cdn.test-supplier.example.de/p85073.jpg</images>
        </product>
        <product>
          <sku>XML-CAT</sku><name>Brake pad set</name><brand>ATE</brand><mpn>P85073</mpn>
          <gtin>4006381333937</gtin><category>cat-does-not-exist</category>
          <price>12.5</price><currency>EUR</currency><stock>2</stock>
          <images>https://cdn.test-supplier.example.de/p85073.jpg</images>
        </product>
      </products>`);

    expect(csv.ok).toBe(true);
    expect(csv.records.map((row) => row.sku)).toEqual(["CSV-OK"]);
    expect(csv.rejected.map((row) => row.code).sort()).toEqual(["invalid_currency", "invalid_stock"]);
    expect(xml.ok).toBe(true);
    expect(xml.records.map((row) => row.sku)).toEqual(["XML-OK"]);
    expect(xml.rejected.map((row) => row.code)).toEqual(["category_unknown"]);

    const csvFeed = importSupplierFeed({
      supplierId: "api-supplier-dry",
      format: "csv",
      records: csv.records.map((row) => row.raw),
    });
    const xmlFeed = importSupplierFeed({
      supplierId: "api-supplier-dry",
      format: "xml",
      records: xml.records.map((row) => row.raw),
    });
    expect(csvFeed.catalog.map((row) => row.supplierSku)).toEqual(["CSV-OK"]);
    expect(xmlFeed.catalog.map((row) => row.supplierSku)).toEqual(["XML-OK"]);
    expect(csvFeed.pimWrite).toBe(false);
    expect(xmlFeed.pimWrite).toBe(false);
    expect(csvFeed.catalog.every((row) => row.pimWrite === false)).toBe(true);
    expect(sqliteOpens.length).toBe(opensBefore);
    expect(fs.existsSync(dbPath)).toBe(false);
  });

  it("applies the gate on the real PIM HTTP create route", async () => {
    const seed = JSON.parse(fs.readFileSync(path.resolve("/home/ubuntu/buzzard-worktrees/save-full-worktree-c293/data/buzzard_admin_users.seed.json"), "utf8"));
    const admin = seed.find((user) => user.role === "administrator");
    const signed = login(admin.email, admin.password);
    expect(signed.success).toBe(true);
    const server = createServer();
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const port = server.address().port;
    expect(port).not.toBe(3000);
    try {
      const before = listSkus();
      const rejected = await post(port, "/api/admin/pim-core/products", signed.token, {
        sku: "HTTP-STOCK",
        title: "Regalblech Satz",
        price: 12.5,
        currency: "EUR",
        stock: -3,
      });
      expect(rejected.status).toBe(400);
      expect(rejected.body.message).toMatch(/invalid_stock/);
      expect(listSkus()).toEqual(before);

      const accepted = await post(port, "/api/admin/pim-core/products", signed.token, {
        sku: "HTTP-OK",
        title: "Regalblech Satz",
        price: 12.5,
        currency: "eur",
        stock: 4,
        category: "cat-01",
      });
      expect(accepted.status).toBe(201);
      expect(accepted.body.product.sku).toBe("HTTP-OK");
      expect(accepted.body.product.currency).toBe("EUR");
      expect(accepted.body.product.stock).toBe(4);
      expect(listSkus()).toContain("HTTP-OK");

      const imported = await post(port, "/api/admin/pim-core/import", signed.token, {
        sku: "HTTP-IMPORT",
        title: "Should stay dry",
        price: 9,
        currency: "EURO",
        stock: -1,
      });
      expect(imported.body.dryRun).toBe(true);
      expect(imported.body.executed).toBe(false);
      expect(listSkus()).not.toContain("HTTP-IMPORT");
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it("keeps the non-dry-run import writer behind the forced dry-run lock and createProduct", async () => {
    const source = fs.readFileSync(path.resolve("/home/ubuntu/buzzard-worktrees/save-full-worktree-c293/server/lib/pim/importPipeline.js"), "utf8");
    expect(source).toMatch(/const dryRun = true;/);
    expect(source).toMatch(/if \(!dryRun && validation\.overall !== "FAIL" && !pipeline\.blocked\)/);
    expect(source).toContain("productCore.createProduct");
    const before = listSkus();
    const result = await runPipeline({
      sku: "PIPE-EURO",
      title: "Pipeline satir",
      price: 10,
      currency: "EURO",
      stock: -4,
    });
    expect(result.executed).toBe(false);
    expect(result.dryRun).toBe(true);
    expect(result.product).toBe(null);
    expect(listSkus()).toEqual(before);
  });

  it("blocks invalid promotion and promotes a valid draft", () => {
    insertStaging("stg-stock", {
      sku: "PROMO-STOCK",
      title: "Regalblech Satz",
      price: 12.5,
      retailPrice: 12.5,
      currency: "EUR",
      stock: -3,
      category: "cat-01",
    });
    insertStaging("stg-cur", {
      sku: "PROMO-CUR",
      title: "Regalblech Satz",
      retailPrice: 12.5,
      currency: "EURO",
      stock: 1,
      category: "cat-01",
    });
    insertStaging("stg-cat", {
      sku: "PROMO-CAT",
      title: "Regalblech Satz",
      retailPrice: 12.5,
      currency: "EUR",
      stock: 1,
      category: "cat-does-not-exist",
    });
    insertStaging("stg-brand", {
      sku: "PROMO-BRAND",
      title: "Regalblech Satz",
      retailPrice: 12.5,
      currency: "EUR",
      stock: 1,
      category: "cat-01",
      brandId: 99999,
    });
    insertStaging("stg-ok", {
      sku: "PROMO-OK",
      title: "Regalblech Satz",
      retailPrice: 12.5,
      currency: "EUR",
      stock: 2,
      category: "cat-01",
    });

    const before = listSkus();
    expect(() => productStaging.promoteToPimCore("stg-stock", { actorId: "intake-gate", dryRun: false })).toThrow(/invalid_stock/);
    expect(() => productStaging.promoteToPimCore("stg-cur", { actorId: "intake-gate", dryRun: false })).toThrow(/invalid_currency/);
    expect(() => productStaging.promoteToPimCore("stg-cat", { actorId: "intake-gate", dryRun: false })).toThrow(/category_unknown/);
    expect(() => productStaging.promoteToPimCore("stg-brand", { actorId: "intake-gate", dryRun: false })).toThrow(/brand_unknown/);
    expect(listSkus()).toEqual(before);
    for (const id of ["stg-stock", "stg-cur", "stg-cat", "stg-brand"]) {
      expect(productStaging.getStagingRecord(id).lifecycleStatus).toBe("VALIDATED");
    }

    const promoted = productStaging.promoteToPimCore("stg-ok", { actorId: "intake-gate", dryRun: false });
    expect(promoted.ok).toBe(true);
    expect(promoted.product.sku).toBe("PROMO-OK");
    expect(promoted.product.status).not.toBe("ACTIVE");
    expect(promoted.product.visibility).toBe("HIDDEN");
    expect(productStaging.getStagingRecord("stg-ok").lifecycleStatus).toBe("PROMOTED");
    expect(listSkus()).toContain("PROMO-OK");
  });

  it("sends catalog migration writes through createProduct and rejects bad rows", () => {
    const badStock = importCandidate(validCandidate("MIG-STOCK", { stock: -2 }), { actorId: "intake-gate" });
    expect(badStock.imported).toBe(false);
    expect(listSkus()).not.toContain("MIG-STOCK");

    const badCategory = importCandidate(validCandidate("MIG-CAT", { category: "cat-does-not-exist" }), { actorId: "intake-gate" });
    expect(badCategory.imported).toBe(false);
    expect(badCategory.status).toBe("CATEGORY_MAPPING_REQUIRED");

    expect(() => importCandidate(validCandidate("MIG-CUR", { currency: "EURO" }), { actorId: "intake-gate" })).toThrow(/invalid_currency/);
    expect(listSkus()).not.toContain("MIG-CUR");

    expect(() => importCandidate(validCandidate("MIG-BRAND", { brand: null, brandId: 99999 }), { actorId: "intake-gate" })).toThrow(/brand_unknown/);
    expect(listSkus()).not.toContain("MIG-BRAND");

    const saved = importCandidate(validCandidate("MIG-OK"), { actorId: "intake-gate" });
    expect(saved.imported).toBe(true);
    expect(saved.productId).toEqual(expect.any(String));
    expect(listSkus()).toContain("MIG-OK");
    const row = db.prepare("SELECT currency, stock, status, visibility FROM pim_core_products WHERE sku = ?").get("MIG-OK");
    expect(row).toMatchObject({ currency: "EUR", stock: 4, visibility: "HIDDEN" });
    expect(row.status).not.toBe("ACTIVE");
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
