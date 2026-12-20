#!/usr/bin/env node
/**
 * Start API + Next.js for Playwright E2E with commerce flags.
 * Reuses an already-running API when healthy.
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const API_PORT = process.env.BUZZARD_E2E_API_PORT || "3001";
const WEB_PORT = process.env.BUZZARD_E2E_WEB_PORT || "3000";
const API_URL = `http://localhost:${API_PORT}`;
const WEB_URL = `http://localhost:${WEB_PORT}`;
const isolated = process.env.BUZZARD_E2E_ISOLATED === "1";

const isolatedDb = path.join("/tmp", "buzzard-e2e-gap", "app.sqlite");
if (isolatedDb.startsWith("/var/data") || String(process.env.BUZZARD_DB_PATH || "").startsWith("/var/data")) {
  throw new Error("Refusing to point the test API at a production database path");
}

const env = {
  ...process.env,
  BUZZARD_DB_PATH: isolatedDb,
  BUZZARD_SALES_ENABLED: "0",
  NEXT_PUBLIC_SALES_ENABLED: "0",
  NEXT_PUBLIC_COMMERCE_CORE: "1",
  NEXT_PUBLIC_BUZZARD_API_URL: API_URL,
  BUZZARD_CORS_ORIGINS: WEB_URL,
  PORT: WEB_PORT,
  BUZZARD_COMMERCE_CORE: "1",
  BUZZARD_TEST_MODE: "1",
  FORCE_COLOR: "1",
};

function run(name, command, args, cwd) {
  const child = spawn(command, args, {
    cwd,
    env,
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  child.on("exit", (code) => {
    if (code && code !== 0) {
      console.error(`[${name}] exited with code ${code}`);
      process.exit(code);
    }
  });
  return child;
}

async function isHealthy(url) {
  try {
    const res = await fetch(`${url}/api/health`, { headers: { Accept: "application/json" } });
    return res.ok;
  } catch {
    return false;
  }
}

async function waitForHealth(url, label, maxMs = 120_000) {
  const started = Date.now();
  while (Date.now() - started < maxMs) {
    if (await isHealthy(url)) {
      console.log(`[e2e] ${label} ready`);
      return;
    }
    await new Promise((r) => setTimeout(r, 1500));
  }
  throw new Error(`${label} did not become ready within ${maxMs}ms`);
}

async function waitForWeb(url, maxMs = 120_000) {
  const started = Date.now();
  while (Date.now() - started < maxMs) {
    try {
      const res = await fetch(url, { redirect: "manual" });
      if (res.status < 500) {
        console.log("[e2e] Next.js storefront ready");
        return;
      }
    } catch {
      /* retry */
    }
    await new Promise((r) => setTimeout(r, 1500));
  }
  throw new Error(`Storefront did not become ready within ${maxMs}ms`);
}

function seedIsolatedInquiryProduct() {
  const db = new DatabaseSync(isolatedDb);
  const existing = db.prepare("SELECT id FROM pim_core_products WHERE sku = ?").get("BZ-E2E-OIL-5W30");
  if (!existing) {
    db.prepare(
      `INSERT INTO pim_core_brands(name, slug, manufacturer, country, status)
       VALUES ('Katalog', 'katalog-inquiry', 'Buzzard', 'DE', 'ACTIVE')`
    ).run();
    const brand = db.prepare("SELECT id FROM pim_core_brands WHERE slug = 'katalog-inquiry'").get();
    db.prepare(
      `INSERT INTO pim_core_products(
        id, sku, brand_id, title, short_description, description,
        taxonomy_category_id, price, stock, status, visibility
      ) VALUES (?,?,?,?,?,?,?,?,?,?,?)`
    ).run(
      "pim_e2e_oil_5w30",
      "BZ-E2E-OIL-5W30",
      brand.id,
      "Premium Motoröl 5W-30",
      "Inquiry catalog item for the local checkout test",
      "Local inquiry product used only by the isolated checkout test.",
      "cat-05",
      19.9,
      4,
      "READY",
      "PUBLIC"
    );
  }
  db.close();
  console.log("[e2e] Isolated inquiry product ready");
}

console.log("[e2e] Starting Buzzard stack for Playwright…");

fs.mkdirSync(path.dirname(isolatedDb), { recursive: true });

let api = null;
if (!isolated && (await isHealthy(API_URL))) {
  console.log(`[e2e] Reusing existing API on :${API_PORT}`);
} else {
  console.log(`[e2e] Starting API → ${API_URL}`);
  env.PORT = API_PORT;
  api = run("api", "npm", ["run", "dev:api"], root);
  env.PORT = WEB_PORT;
  await waitForHealth(API_URL, "API");
}

if (isolated) seedIsolatedInquiryProduct();

let web = null;
if (!isolated) {
  try {
    const probe = await fetch(WEB_URL, { redirect: "manual" });
    if (probe.status < 500) {
      console.log(`[e2e] Reusing existing storefront on :${WEB_PORT}`);
      web = null;
    } else {
      throw new Error("storefront unhealthy");
    }
  } catch {
    console.log(`[e2e] Starting storefront → ${WEB_URL}`);
    web = run("web", "npm", ["run", "dev", "--", "--port", WEB_PORT], root);
    await waitForWeb(WEB_URL);
  }
} else {
  console.log(`[e2e] Starting isolated storefront → ${WEB_URL}`);
  web = run("web", "npm", ["run", "dev", "--", "--port", WEB_PORT], root);
  await waitForWeb(WEB_URL);
}

function shutdown() {
  if (api) api.kill("SIGTERM");
  if (web) web.kill("SIGTERM");
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

await new Promise(() => {});
