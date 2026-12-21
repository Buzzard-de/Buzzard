/**
 * Isolated final-wave HTTP host.
 * Loads only finalWave plugins. Does not start server.js and does not open buzzard.db.
 */
const fs = require("fs");
const http = require("http");
const path = require("path");

const PLUGIN_DIR = path.join(__dirname, "..", "..", "plugins");

function compileRoute(method, routePath, handler) {
  const keys = [];
  const pattern = routePath
    .split("/")
    .map((part) => {
      if (part.startsWith(":")) {
        keys.push(part.slice(1));
        return "([^/]+)";
      }
      return part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    })
    .join("/");
  return { method, routePath, handler, keys, regex: new RegExp(`^${pattern}$`) };
}

function createApp() {
  const routes = [];
  const app = {
    get(routePath, handler) {
      routes.push(compileRoute("GET", routePath, handler));
    },
    post(routePath, handler) {
      routes.push(compileRoute("POST", routePath, handler));
    },
    put(routePath, handler) {
      routes.push(compileRoute("PUT", routePath, handler));
    },
    patch(routePath, handler) {
      routes.push(compileRoute("PATCH", routePath, handler));
    },
  };
  return { app, routes };
}

function matchRoute(routes, method, pathname) {
  for (const route of routes) {
    if (route.method !== method) continue;
    const matched = pathname.match(route.regex);
    if (!matched) continue;
    const params = {};
    route.keys.forEach((key, index) => {
      params[key] = decodeURIComponent(matched[index + 1]);
    });
    return { ...route, params };
  }
  return null;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8");
      if (!raw) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch (error) {
        reject(error);
      }
    });
    req.on("error", reject);
  });
}

function attachHelpers(res) {
  res.status = function status(code) {
    res.statusCode = code;
    return res;
  };
  res.json = function json(body) {
    if (!res.getHeader("Content-Type")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
    }
    res.end(JSON.stringify(body));
    return res;
  };
}

function reopenIsolatedStores() {
  if (process.env.BUZZARD_G01_PRODUCT_STORE) {
    const runtime = require(path.join(__dirname, "..", "..", "..", "lib", "product-engine", "finalWaveRuntime"));
    runtime.openStore(process.env.BUZZARD_G01_PRODUCT_STORE);
  }
  if (process.env.BUZZARD_FINAL_WAVE_G03_DB) {
    const inventory = require(path.join(__dirname, "..", "..", "..", "lib", "inventory-engine", "persistentInventory"));
    inventory.openInventoryStore(process.env.BUZZARD_FINAL_WAVE_G03_DB);
  }
}

function loadFinalWavePlugins(app) {
  const files = fs
    .readdirSync(PLUGIN_DIR)
    .filter((file) => file.startsWith("finalWave") && file.endsWith(".js"))
    .sort();
  const loaded = [];
  for (const file of files) {
    const plugin = require(path.join(PLUGIN_DIR, file));
    if (plugin && typeof plugin.register === "function") {
      plugin.register(app);
      loaded.push(file);
    }
  }
  reopenIsolatedStores();
  return loaded;
}

function startIsolatedFinalWaveServer() {
  const { app, routes } = createApp();
  const loaded = loadFinalWavePlugins(app);
  const server = http.createServer(async (req, res) => {
    attachHelpers(res);
    const url = new URL(req.url, "http://127.0.0.1");
    const route = matchRoute(routes, req.method, url.pathname);
    if (!route) {
      res.statusCode = 404;
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.end(JSON.stringify({ ok: false, live: false, dryRun: true, code: "NOT_FOUND" }));
      return;
    }
    req.params = route.params;
    req.query = Object.fromEntries(url.searchParams.entries());
    req.path = url.pathname;
    try {
      if (req.method !== "GET") req.body = await readBody(req);
      await route.handler(req, res);
      if (!res.writableEnded) {
        res.statusCode = 500;
        res.end(JSON.stringify({ ok: false, live: false, code: "HANDLER_DID_NOT_RESPOND" }));
      }
    } catch (error) {
      if (!res.writableEnded) {
        res.statusCode = 500;
        res.setHeader("Content-Type", "application/json; charset=utf-8");
        res.end(JSON.stringify({ ok: false, live: false, dryRun: true, code: "HTTP_HANDLER_FAILED", error: error.message }));
      }
    }
  });

  return new Promise((resolve, reject) => {
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      resolve({
        server,
        loaded,
        baseUrl: `http://127.0.0.1:${address.port}`,
        close: () =>
          new Promise((done, fail) => {
            server.close((error) => (error ? fail(error) : done()));
          }),
      });
    });
    server.on("error", reject);
  });
}

module.exports = { startIsolatedFinalWaveServer, loadFinalWavePlugins };
