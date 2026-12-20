/**
 * Final-wave G02 order HTTP plugin.
 * Dry-run create/get/status/cancel/return/refund under /api/final-wave/orders.
 * Commercial create stays blocked with SALES_DISABLED. Isolated SQLite only.
 */
const path = require("path");
const fs = require("fs");
const { envelope, fail } = require("../lib/finalWave/envelope");

const ROOT = path.join(__dirname, "..", "..");
const BUNDLE_DIR = "/tmp/buzzard-final-c293/g02-order/.isolated-order-store";
const BUNDLE_PATH = path.join(BUNDLE_DIR, "order-engine-http-runtime.cjs");

let runtimePromise = null;

function loadRuntime() {
  if (!runtimePromise) {
    runtimePromise = Promise.resolve().then(() => {
      const esbuild = require("esbuild");
      fs.mkdirSync(BUNDLE_DIR, { recursive: true });
      esbuild.buildSync({
        entryPoints: [path.join(ROOT, "lib/order-engine/httpRuntime.ts")],
        bundle: true,
        platform: "node",
        format: "cjs",
        outfile: BUNDLE_PATH,
        alias: { "@": ROOT },
        banner: { js: 'const import_meta_url = require("url").pathToFileURL(__filename).href;' },
        define: { "import.meta.url": "import_meta_url" },
        external: ["better-sqlite3"],
        logLevel: "silent",
      });
      delete require.cache[require.resolve(BUNDLE_PATH)];
      process.env.BUZZARD_FINAL_WAVE_ROOT = ROOT;
      const runtime = require(BUNDLE_PATH);
      runtime.bootstrapFinalWaveOrderRuntime(process.env.BUZZARD_FINAL_WAVE_ORDER_STORE);
      return runtime;
    });
  }
  return runtimePromise;
}

function send(res, status, body) {
  if (typeof res.status === "function" && typeof res.json === "function") {
    return res.status(status).json(body);
  }
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}

async function dispatch(req, res, pathname) {
  try {
    const runtime = await loadRuntime();
    const result = await runtime.handleFinalWaveOrderRequest({
      method: req.method,
      pathname,
      params: req.params || {},
      query: req.query || {},
      body: req.body || {},
    });
    return send(res, result.status, result.body);
  } catch (error) {
    const code = error && error.code ? String(error.code) : "ENGINE_UNAVAILABLE";
    return send(
      res,
      503,
      fail(code, {
        error: error && error.message ? error.message : "ENGINE_UNAVAILABLE",
        realMoneyMovement: false,
      })
    );
  }
}

module.exports = {
  register(app) {
    app.get("/api/final-wave/orders/health", (req, res) => dispatch(req, res, "/api/final-wave/orders/health"));
    app.get("/api/final-wave/orders", (req, res) => dispatch(req, res, "/api/final-wave/orders"));
    app.post("/api/final-wave/orders", (req, res) => dispatch(req, res, "/api/final-wave/orders"));
    app.post("/api/final-wave/orders/commercial", (req, res) =>
      dispatch(req, res, "/api/final-wave/orders/commercial")
    );
    app.post("/api/final-wave/orders/checkout", (req, res) =>
      dispatch(req, res, "/api/final-wave/orders/checkout")
    );
    app.get("/api/final-wave/orders/:orderId/status", (req, res) =>
      dispatch(req, res, `/api/final-wave/orders/${req.params.orderId}/status`)
    );
    app.post("/api/final-wave/orders/:orderId/status", (req, res) =>
      dispatch(req, res, `/api/final-wave/orders/${req.params.orderId}/status`)
    );
    app.post("/api/final-wave/orders/:orderId/cancel", (req, res) =>
      dispatch(req, res, `/api/final-wave/orders/${req.params.orderId}/cancel`)
    );
    app.post("/api/final-wave/orders/:orderId/return", (req, res) =>
      dispatch(req, res, `/api/final-wave/orders/${req.params.orderId}/return`)
    );
    app.post("/api/final-wave/orders/:orderId/refund", (req, res) =>
      dispatch(req, res, `/api/final-wave/orders/${req.params.orderId}/refund`)
    );
    app.get("/api/final-wave/orders/:orderId", (req, res) =>
      dispatch(req, res, `/api/final-wave/orders/${req.params.orderId}`)
    );
  },
  envelope,
};
