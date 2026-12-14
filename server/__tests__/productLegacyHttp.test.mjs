import { createRequire } from "node:module";
import Module from "node:module";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const root = "/home/ubuntu/buzzard-worktrees/save-full-worktree-c293";
const dbPath = path.join(os.tmpdir(), `buzzard-legacy-http-${process.pid}.db`);
const dataDir = path.join(os.tmpdir(), `buzzard-legacy-data-${process.pid}`);
const catalogDir = path.join(os.tmpdir(), `buzzard-legacy-catalog-${process.pid}`);
const sqliteOpens = [];
const originalLoad = Module._load;
const liveFiles = [
  path.join(root, "server/data/buzzard.db"),
  path.join(root, "data/buzzard_categories.json"),
  path.join(root, "data/buzzard_products.json"),
  path.join(root, "data/buzzard_suppliers.json"),
];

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
  const stat = fs.statSync(file);
  return { mtimeMs: stat.mtimeMs, size: stat.size };
}

const stampsBefore = new Map(liveFiles.map((file) => [file, fileStamp(file)]));
fs.mkdirSync(catalogDir, { recursive: true });
fs.writeFileSync(path.join(catalogDir, "buzzard_suppliers.json"), JSON.stringify({
  suppliers: [{ supplier_id: "local-supplier", supplier_name: "Local", default_markup_percent: 10, minimum_margin_percent: 5, active: true }],
}));
fs.writeFileSync(path.join(catalogDir, "buzzard_products.json"), JSON.stringify({ products: [] }));
fs.writeFileSync(path.join(catalogDir, "buzzard_supplier_category_mappings.json"), JSON.stringify({ mappings: [] }));
fs.writeFileSync(path.join(catalogDir, "buzzard_seo_overrides.json"), JSON.stringify({ overrides: [] }));
fs.writeFileSync(path.join(catalogDir, "buzzard_category_visibility.json"), JSON.stringify({ categories: {} }));
process.env.BUZZARD_DB_PATH = dbPath;
process.env.BUZZARD_DATA_DIR = dataDir;
process.env.BUZZARD_CATALOG_DIR = catalogDir;
process.env.BUZZARD_SALES_ENABLED = "0";

const { login } = require("../lib/auth.js");
const plugin = require("../plugins/adminCatalogPlugin.js");
const { db } = require("../lib/db.js");

function catalogSkus() {
  const doc = JSON.parse(fs.readFileSync(path.join(catalogDir, "buzzard_products.json"), "utf8"));
  return (doc.products || []).map((row) => row.sku);
}

function pimSkus() {
  if (!fs.existsSync(dbPath)) return [];
  return db.prepare("SELECT sku FROM pim_core_products").all().map((row) => row.sku);
}

function createServer() {
  const routes = [];
  const app = {
    get(routePath, handler) { routes.push({ method: "GET", routePath, handler }); },
    post(routePath, handler) { routes.push({ method: "POST", routePath, handler }); },
    put(routePath, handler) { routes.push({ method: "PUT", routePath, handler }); },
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
      try {
        route.handler(req, res);
      } catch (error) {
        if (!res.headersSent) res.status(500).json({ success: false, message: error.message });
      }
    });
  });
  plugin.register(app);
  return server;
}

function post(port, token, body) {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify(body);
    const req = http.request({
      hostname: "127.0.0.1",
      port,
      path: "/api/admin/products",
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
        "content-length": Buffer.byteLength(payload),
      },
    }, (res) => {
      const chunks = [];
      res.on("data", (chunk) => chunks.push(chunk));
      res.on("end", () => {
        const text = Buffer.concat(chunks).toString("utf8");
        resolve({ status: res.statusCode, body: text ? JSON.parse(text) : {} });
      });
    });
    req.on("error", reject);
    req.end(payload);
  });
}

function product(overrides = {}) {
  return {
    sku: "LEGACY-OK",
    name: "Regalblech Satz",
    supplier_id: "local-supplier",
    supplier_sku: "LEGACY-OK",
    brand: "Nord",
    description: "Motor yagi icin yedek filtre.",
    category_id: "cat-01",
    price: { amount: 12.5, currency: "eur" },
    stock: 4,
    ...overrides,
  };
}

afterAll(() => {
  Module._load = originalLoad;
  for (const suffix of ["", "-wal", "-shm"]) {
    if (fs.existsSync(`${dbPath}${suffix}`)) fs.unlinkSync(`${dbPath}${suffix}`);
  }
});

describe("legacy admin product route", () => {
  it("rejects invalid products and accepts a valid one without touching the live catalog", async () => {
    const seed = JSON.parse(fs.readFileSync(path.join(root, "data/buzzard_admin_users.seed.json"), "utf8"));
    const admin = seed.find((user) => user.role === "administrator");
    const signed = login(admin.email, admin.password);
    expect(signed.success).toBe(true);
    const server = createServer();
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const port = server.address().port;
    expect(port).not.toBe(3000);
    try {
      const stock = await post(port, signed.token, product({ sku: "LEGACY-STOCK", supplier_sku: "LEGACY-STOCK", stock: -3 }));
      expect(stock.status).toBe(400);
      expect(stock.body.errors).toContain("invalid_stock");
      expect(catalogSkus()).not.toContain("LEGACY-STOCK");
      expect(pimSkus()).not.toContain("LEGACY-STOCK");

      const currency = await post(port, signed.token, product({
        sku: "LEGACY-CUR",
        supplier_sku: "LEGACY-CUR",
        price: { amount: 12.5, currency: "EURO" },
      }));
      expect(currency.status).toBe(400);
      expect(currency.body.errors).toContain("invalid_currency");
      expect(pimSkus()).not.toContain("LEGACY-CUR");

      const category = await post(port, signed.token, product({
        sku: "LEGACY-CAT",
        supplier_sku: "LEGACY-CAT",
        category_id: "cat-does-not-exist",
      }));
      expect(category.status).toBe(400);
      expect(category.body.errors).toContain("category_unknown");

      const accepted = await post(port, signed.token, product());
      expect(accepted.status).toBe(201);
      expect(accepted.body.product.sku).toBe("LEGACY-OK");
      expect(catalogSkus()).toContain("LEGACY-OK");
      expect(pimSkus()).toContain("LEGACY-OK");
      const row = db.prepare("SELECT currency, stock, visibility FROM pim_core_products WHERE sku = ?").get("LEGACY-OK");
      expect(row).toMatchObject({ currency: "EUR", stock: 4, visibility: "HIDDEN" });
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }

    expect(process.env.BUZZARD_SALES_ENABLED).toBe("0");
    for (const opened of sqliteOpens) {
      expect(path.resolve(opened).startsWith(os.tmpdir())).toBe(true);
      expect(path.basename(opened)).not.toBe("buzzard.db");
    }
    for (const [file, stamp] of stampsBefore) {
      expect(fileStamp(file)).toEqual(stamp);
    }
  });
});
