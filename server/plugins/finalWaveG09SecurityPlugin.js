/**
 * Final-wave G09 HTTP plugin.
 * Local status and dry-run security checks. Never LIVE. Never opens buzzard.db.
 */
const controller = require("../lib/security/esatBeyController");

function send(res, status, body) {
  const payload = {
    ...body,
    live: false,
    dryRun: true,
    salesEnabled: false,
    stockBuy: "BLOCKED",
  };
  if (typeof res.status === "function" && typeof res.json === "function") {
    return res.status(status).json(payload);
  }
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(payload));
}

function requestInput(req) {
  const body = req && req.body && typeof req.body === "object" ? req.body : {};
  const query = req && req.query && typeof req.query === "object" ? req.query : {};
  return {
    ...query,
    ...body,
    method: (req && req.method) || body.method || "GET",
    path: body.path || (req && req.url) || "/api/final-wave/security",
    headers: (req && req.headers) || {},
    query,
  };
}

module.exports = {
  register(app) {
    app.get("/api/final-wave/security", (_req, res) => {
      return send(res, 200, {
        success: true,
        ...controller.status(),
        monitoring: controller.monitor(),
      });
    });

    app.get("/api/final-wave/security/status", (_req, res) => {
      return send(res, 200, {
        success: true,
        ...controller.status(),
      });
    });

    app.post("/api/final-wave/security", (req, res) => {
      const input = requestInput(req);
      const api = controller.checkApiRequest({
        method: "POST",
        path: "/api/final-wave/security",
        query: input.query,
        headers: input.headers,
        body: req && req.body,
        csrfToken: input.csrfToken || (input.headers && (input.headers["x-csrf-token"] || input.headers["x-buzzard-csrf-token"])),
      });
      if (!api.ok) {
        return send(res, 403, { success: false, result: api });
      }
      const result = controller.runCheck(input);
      const httpStatus = result && result.ok === true ? 200 : 403;
      return send(res, httpStatus, {
        success: result && result.ok === true,
        result,
      });
    });

    app.post("/api/final-wave/security/check", (req, res) => {
      const input = requestInput(req);
      const api = controller.checkApiRequest({
        method: "POST",
        path: "/api/final-wave/security/check",
        query: input.query,
        headers: input.headers,
        body: req && req.body,
        csrfToken: input.csrfToken || (input.headers && (input.headers["x-csrf-token"] || input.headers["x-buzzard-csrf-token"])),
      });
      if (!api.ok) {
        return send(res, 403, { success: false, result: api });
      }
      const result = controller.runCheck(input);
      const httpStatus = result && result.ok === true ? 200 : 403;
      return send(res, httpStatus, {
        success: result && result.ok === true,
        result,
      });
    });
  },
};
