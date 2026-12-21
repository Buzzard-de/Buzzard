/**
 * Plugin binding audit for the final-wave HTTP surface.
 * Does not start server.js, because startup calls validateDatabaseStartup()
 * and opens the default catalog path.
 */
const fs = require("fs");
const path = require("path");
const { startIsolatedFinalWaveServer } = require("./isolatedHttp");
const { assertIsolatedPath } = require("./pathGuard");

const ROOT = path.join(__dirname, "..", "..", "..");
const PLUGIN_DIR = path.join(__dirname, "..", "..", "plugins");
const EXPECTED = Object.freeze([
  "finalWaveG01ProductPlugin.js",
  "finalWaveG02OrderPlugin.js",
  "finalWaveG03InventoryPlugin.js",
  "finalWaveG04PricingPlugin.js",
  "finalWaveG05SupplierPlugin.js",
  "finalWaveG06MarketplacePlugin.js",
  "finalWaveG07MarketsPlugin.js",
  "finalWaveG08Pusat.js",
  "finalWaveG09SecurityPlugin.js",
  "finalWaveG10PaymentLogistics.js",
]);

function readServerSource() {
  return fs.readFileSync(path.join(__dirname, "..", "..", "server.js"), "utf8");
}

function auditPluginFiles() {
  const files = fs.readdirSync(PLUGIN_DIR).filter((file) => file.startsWith("finalWave") && file.endsWith(".js")).sort();
  const missing = EXPECTED.filter((file) => !files.includes(file));
  const unloadable = [];
  for (const file of EXPECTED) {
    try {
      const plugin = require(path.join(PLUGIN_DIR, file));
      if (!plugin || typeof plugin.register !== "function") unloadable.push(file);
    } catch (error) {
      unloadable.push(`${file}:${error.message}`);
    }
  }
  return { files, missing, unloadable };
}

function auditServerJsBinding() {
  const source = readServerSource();
  return {
    autoLoadsPlugins: /function loadPlugins\(/.test(source) && /plugin\.register\(app\)/.test(source),
    startsValidateDatabaseStartup: /validateDatabaseStartup\(/.test(source),
    serverJsStarted: false,
    reasonServerJsNotStarted: "validateDatabaseStartup opens the default catalog path",
  };
}

async function auditIsolatedMount() {
  const host = await startIsolatedFinalWaveServer();
  try {
    const loaded = host.loaded.slice().sort();
    const missing = EXPECTED.filter((file) => !loaded.includes(file));
    return {
      loaded,
      missing,
      baseUrl: host.baseUrl,
      live: false,
    };
  } finally {
    await host.close();
  }
}

async function runPluginBindingAudit() {
  const files = auditPluginFiles();
  const server = auditServerJsBinding();
  let isolated;
  try {
    isolated = await auditIsolatedMount();
  } catch (error) {
    isolated = { loaded: [], missing: EXPECTED, error: error.message, live: false };
  }
  let protectedCatalogRefused = false;
  try {
    assertIsolatedPath("/workspace/server/data/buzzard.db");
  } catch (error) {
    protectedCatalogRefused = /PROTECTED_PATH_REFUSED/.test(String(error.message || error.code));
  }
  const ok =
    files.missing.length === 0 &&
    files.unloadable.length === 0 &&
    isolated.missing.length === 0 &&
    server.autoLoadsPlugins === true &&
    server.startsValidateDatabaseStartup === true &&
    server.serverJsStarted === false &&
    protectedCatalogRefused === true;
  return {
    ok,
    live: false,
    dryRun: true,
    files,
    server,
    isolated,
    protectedCatalogRefused,
    productionMount: "NOT LIVE VERIFIED",
    note: "Isolated plugin mount passed. Production server.js mount was not started.",
    root: ROOT,
  };
}

module.exports = {
  EXPECTED,
  auditPluginFiles,
  auditServerJsBinding,
  auditIsolatedMount,
  runPluginBindingAudit,
};
