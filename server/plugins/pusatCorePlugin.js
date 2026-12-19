/**
 * Admin-only Pusat core surface.
 * Health and read-only routing only. Does not enable sales, runtime health,
 * voice, payments, supplier orders, or stock purchase.
 */
const fs = require("fs");
const os = require("os");
const path = require("path");
const { requireAuth } = require("../lib/auth");
const { requirePermission } = require("../lib/rbac");
const { isSalesEnabled } = require("../lib/salesMode");
const { createOrchestrator, classifyRequest } = require("../lib/pusat/orchestrator");

const BLOCKED_TEXT = /sat[ıi]n al|purchase stock|stok al|sales unlock|enable sales|sat[ıi][şs].{0,12}(aç|ac)|telefon|ça[ğg]r[ıi]|phone|yay[ıi]n|publish|banka|transfer|ödeme|payment|tedarikçi sipariş|supplier order/i;

let orchestrator = null;

function resolveDbPath() {
  const configured = String(process.env.PUSAT_ORCH_DB_PATH || "").trim();
  const dbPath = configured || path.join(os.tmpdir(), "buzzard-pusat-orch.sqlite");
  const base = path.basename(dbPath);
  if (base === "buzzard.db" || base.startsWith("buzzard_guardian")) {
    const err = new Error("PUSAT_DB_PATH_FORBIDDEN");
    err.code = "PUSAT_DB_PATH_FORBIDDEN";
    throw err;
  }
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  return dbPath;
}

function getOrchestrator() {
  if (!orchestrator) {
    orchestrator = createOrchestrator({ dbPath: resolveDbPath() });
  }
  return orchestrator;
}

function attachAdmin(req, res) {
  const session = requireAuth(req, res);
  if (!session) return null;
  req.adminUser = {
    userId: session.userId,
    id: session.userId,
    email: session.email,
    name: session.name,
    role: session.role,
  };
  return session;
}

module.exports = {
  register(app) {
    app.get("/api/admin/pusat/health", (req, res) => {
      if (!attachAdmin(req, res)) return;
      if (!requirePermission(req, res, "system.read")) return;
      try {
        const dbPath = resolveDbPath();
        const status = getOrchestrator().status();
        res.json({
          success: true,
          pusat: {
            loaded: true,
            live: false,
            salesEnabled: isSalesEnabled() === true,
            runtimeEnabled: process.env.PUSAT_RUNTIME_ENABLED === "1",
            runtimeHealthyFlag: process.env.PUSAT_RUNTIME_HEALTHY === "1",
            runtimeHealthyClaimed: false,
            dbFile: path.basename(dbPath),
            isolatedSqlite: true,
            voiceIntegrated: false,
            status,
          },
        });
      } catch (err) {
        res.status(503).json({
          success: false,
          code: err.code || "PUSAT_HEALTH_FAILED",
          live: false,
          salesEnabled: false,
        });
      }
    });

    app.post("/api/admin/pusat/route", (req, res) => {
      if (!attachAdmin(req, res)) return;
      if (!requirePermission(req, res, "ai.read")) return;
      const text = String(req.body?.text || "");
      if (!text.trim()) {
        return res.status(400).json({ success: false, code: "TEXT_REQUIRED", live: false });
      }
      if (/sat[ıi]n al|purchase stock|stok al/i.test(text)) {
        return res.status(403).json({
          success: false,
          code: "BLOCKED",
          action: "STOCK_BUY",
          live: false,
          salesEnabled: isSalesEnabled() === true,
          purchased: false,
        });
      }
      if (BLOCKED_TEXT.test(text)) {
        return res.status(403).json({
          success: false,
          code: "READ_ONLY_ROUTE_BLOCKED",
          live: false,
          salesEnabled: isSalesEnabled() === true,
          purchased: false,
        });
      }
      const classified = classifyRequest(text);
      if (!classified.ok && classified.code !== "UNCLASSIFIED") {
        return res.status(403).json({
          success: false,
          ...classified,
          live: false,
          salesEnabled: isSalesEnabled() === true,
          purchased: false,
        });
      }
      if (classified.domain === "phone" || classified.domain === "publish") {
        return res.status(403).json({
          success: false,
          code: "READ_ONLY_ROUTE_BLOCKED",
          domain: classified.domain,
          live: false,
          salesEnabled: isSalesEnabled() === true,
        });
      }
      try {
        const result = getOrchestrator().handleRequest({
          text,
          requester: "suleyman_bey",
          voice: false,
          idempotencyKey: req.body?.idempotencyKey || null,
        });
        res.json({
          success: result.ok === true,
          live: false,
          salesEnabled: isSalesEnabled() === true,
          voice: false,
          result,
        });
      } catch (err) {
        res.status(503).json({
          success: false,
          code: err.code || "PUSAT_ROUTE_FAILED",
          live: false,
          salesEnabled: false,
        });
      }
    });
  },
};
