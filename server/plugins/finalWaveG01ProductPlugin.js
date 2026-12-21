/**
 * Final-wave G01 Product Engine HTTP plugin.
 * Routes stay under /api/final-wave/products. Responses are dry-run only.
 * Coordinator may mount this plugin; this file does not edit server.js.
 */
const path = require("path");
const runtime = require(path.join(__dirname, "..", "..", "lib", "product-engine", "finalWaveRuntime"));
const { dispatchFinalWaveProductRequest } = require(path.join(
  __dirname,
  "..",
  "..",
  "lib",
  "product-engine",
  "finalWaveHttp"
));

function requestPath(req, fallback) {
  const raw = req.path || req.url || fallback || "";
  return String(raw).split("?")[0];
}

function sendResult(res, dispatched) {
  if (typeof res.status === "function" && typeof res.json === "function") {
    return res.status(dispatched.status).json(dispatched.body);
  }
  res.statusCode = dispatched.status;
  res.end(JSON.stringify(dispatched.body));
}

function handle(req, res, fallbackPath) {
  const dispatched = dispatchFinalWaveProductRequest({
    method: req.method,
    path: requestPath(req, fallbackPath),
    body: req.body,
    query: req.query,
  });
  return sendResult(res, dispatched);
}

function register(app) {
  runtime.openStore();

  app.get("/api/final-wave/products/status", (req, res) => handle(req, res, "/api/final-wave/products/status"));
  app.get("/api/final-wave/products", (req, res) => handle(req, res, "/api/final-wave/products"));
  app.post("/api/final-wave/products", (req, res) => handle(req, res, "/api/final-wave/products"));
  app.post("/api/final-wave/products/validate", (req, res) => handle(req, res, "/api/final-wave/products/validate"));

  app.get("/api/final-wave/products/:id", (req, res) =>
    handle(req, res, `/api/final-wave/products/${req.params.id}`)
  );
  app.patch("/api/final-wave/products/:id", (req, res) =>
    handle(req, res, `/api/final-wave/products/${req.params.id}`)
  );
  app.put("/api/final-wave/products/:id", (req, res) =>
    handle(req, res, `/api/final-wave/products/${req.params.id}`)
  );
  app.post("/api/final-wave/products/:id/validate", (req, res) =>
    handle(req, res, `/api/final-wave/products/${req.params.id}/validate`)
  );
  app.post("/api/final-wave/products/:id/lifecycle", (req, res) =>
    handle(req, res, `/api/final-wave/products/${req.params.id}/lifecycle`)
  );
  app.post("/api/final-wave/products/:id/category", (req, res) =>
    handle(req, res, `/api/final-wave/products/${req.params.id}/category`)
  );
  app.get("/api/final-wave/products/:id/attributes", (req, res) =>
    handle(req, res, `/api/final-wave/products/${req.params.id}/attributes`)
  );
  app.post("/api/final-wave/products/:id/attributes", (req, res) =>
    handle(req, res, `/api/final-wave/products/${req.params.id}/attributes`)
  );
  app.get("/api/final-wave/products/:id/pim", (req, res) =>
    handle(req, res, `/api/final-wave/products/${req.params.id}/pim`)
  );
  app.get("/api/final-wave/products/:id/offers", (req, res) =>
    handle(req, res, `/api/final-wave/products/${req.params.id}/offers`)
  );
  app.get("/api/final-wave/products/:id/availability", (req, res) =>
    handle(req, res, `/api/final-wave/products/${req.params.id}/availability`)
  );
  app.get("/api/final-wave/products/:id/marketplace", (req, res) =>
    handle(req, res, `/api/final-wave/products/${req.params.id}/marketplace`)
  );
  app.post("/api/final-wave/products/:id/purchase", (req, res) =>
    handle(req, res, `/api/final-wave/products/${req.params.id}/purchase`)
  );
}

module.exports = {
  register,
  handle,
  dispatchFinalWaveProductRequest,
  runtime,
};
