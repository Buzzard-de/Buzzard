import { describe, it, expect } from "vitest";
import { createRequire } from "node:module";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const auditLogPath = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "data", "audit-log.json");

function auditLogSha256() {
  if (!fs.existsSync(auditLogPath)) return "absent";
  return crypto.createHash("sha256").update(fs.readFileSync(auditLogPath)).digest("hex");
}

function withHeldWrites(fn) {
  const realWrite = fs.writeFileSync;
  const captured = [];
  const held = new Set(["audit-log.json", "buzzard_seo_overrides.json", "redirects-runtime.json"]);
  fs.writeFileSync = function (file, data, ...rest) {
    const base = path.basename(String(file));
    if (held.has(base)) {
      captured.push({ file: base, data: String(data) });
      return;
    }
    return realWrite.call(fs, file, data, ...rest);
  };
  try {
    return fn(captured);
  } finally {
    fs.writeFileSync = realWrite;
  }
}

function lastAuditEntry(captured) {
  const writes = captured.filter((item) => item.file === "audit-log.json");
  const entries = JSON.parse(writes[writes.length - 1].data);
  return entries[entries.length - 1];
}

function loadSeoPlugin() {
  const Module = require("module");
  const pluginPath = require.resolve("../plugins/seoMarketingPlugin.js");
  const original = Module.prototype.require;
  Module.prototype.require = function (request) {
    if (request === "../lib/auth") {
      return {
        requireAuth(req) {
          req.adminUser = { id: "admin-1", email: "admin@test", role: "catalog_manager" };
          return req.adminUser;
        },
      };
    }
    if (request === "../lib/rbac") {
      return { requirePermission() { return true; } };
    }
    return original.apply(this, arguments);
  };
  try {
    delete require.cache[pluginPath];
    return require(pluginPath);
  } finally {
    Module.prototype.require = original;
  }
}

function restoreSeoPlugin() {
  const pluginPath = require.resolve("../plugins/seoMarketingPlugin.js");
  delete require.cache[pluginPath];
  require(pluginPath);
}

function invoke(handler, { params, body }) {
  const req = {
    headers: {},
    params,
    body,
    url: "/api/admin/seo",
  };
  let statusCode = 200;
  let payload;
  const res = {
    status(code) {
      statusCode = code;
      return this;
    },
    json(data) {
      payload = data;
      return this;
    },
    setHeader() {},
    send() {},
  };
  handler(req, res);
  return { statusCode, payload };
}

describe("A01 audit.js masking", () => {
  const before = auditLogSha256();

  it("masks exact apiKey and password fields and keeps the audit record shape", () => {
    withHeldWrites((captured) => {
      const { logAudit } = require("../lib/audit.js");
      logAudit({
        userId: "user-1",
        userEmail: "user@test",
        action: "field_update",
        entityType: "account",
        entityId: "acc-1",
        field: "password",
        oldValue: "old-secret",
        newValue: "new-secret",
      });
      const secret = lastAuditEntry(captured);
      expect(secret.field).toBe("password");
      expect(secret.oldValue).toBe("[REDACTED]");
      expect(secret.newValue).toBe("[REDACTED]");
      expect(secret).not.toHaveProperty("metadata");
      expect(Object.keys(secret).sort()).toEqual(
        ["action", "entityId", "entityType", "field", "id", "newValue", "oldValue", "timestamp", "userEmail", "userId"].sort(),
      );

      logAudit({
        userId: "user-1",
        userEmail: "user@test",
        action: "field_update",
        entityType: "account",
        entityId: "acc-1",
        field: "apiKey",
        oldValue: "old-key",
        newValue: "new-key",
      });
      const apiKey = lastAuditEntry(captured);
      expect(apiKey.oldValue).toBe("[REDACTED]");
      expect(apiKey.newValue).toBe("[REDACTED]");

      logAudit({
        userId: "user-1",
        userEmail: "user@test",
        action: "field_update",
        entityType: "account",
        entityId: "acc-1",
        field: "note",
        oldValue: "keep-old",
        newValue: "keep-new",
      });
      const note = lastAuditEntry(captured);
      expect(note.oldValue).toBe("keep-old");
      expect(note.newValue).toBe("keep-new");

      for (const field of ["Password", "api_key", "APIKEY"]) {
        logAudit({
          userId: "user-1",
          userEmail: "user@test",
          action: "field_update",
          entityType: "account",
          entityId: "acc-1",
          field,
          oldValue: "visible-old",
          newValue: "visible-new",
        });
        const varied = lastAuditEntry(captured);
        expect(varied.field).toBe(field);
        expect(varied.oldValue).toBe("visible-old");
        expect(varied.newValue).toBe("visible-new");
      }
    });
    expect(auditLogSha256()).toBe(before);
  });
});

describe("A02 seo audit body", () => {
  const before = auditLogSha256();

  it("keeps the override in its store and writes a null audit value", () => {
    const plugin = loadSeoPlugin();
    try {
      withHeldWrites((captured) => {
        const routes = new Map();
        plugin.register({
          get(route, handler) { routes.set(`GET ${route}`, handler); },
          put(route, handler) { routes.set(`PUT ${route}`, handler); },
          post(route, handler) { routes.set(`POST ${route}`, handler); },
        });
        const result = invoke(routes.get("PUT /api/admin/seo/overrides/:entityType/:entityId"), {
          params: { entityType: "pages", entityId: "a02-page" },
          body: { title: "A", apiKey: "gizli" },
        });
        expect(result.statusCode).toBe(200);
        expect(result.payload.success).toBe(true);

        const overrideWrite = captured.find((item) => item.file === "buzzard_seo_overrides.json");
        const stored = JSON.parse(overrideWrite.data).pages["a02-page"];
        expect(stored.title).toBe("A");
        expect(stored.apiKey).toBe("gizli");

        const entry = lastAuditEntry(captured);
        expect(entry.action).toBe("seo_override_update");
        expect(entry.field).toBe("seo");
        expect(entry.entityType).toBe("pages");
        expect(entry.entityId).toBe("a02-page");
        expect(entry.newValue).toBe(null);
        expect(JSON.stringify(entry)).not.toContain("gizli");
        expect(JSON.stringify(entry)).not.toContain("title");

        const redirect = invoke(routes.get("POST /api/admin/seo/redirects"), {
          params: {},
          body: { from: "/a02-from", to: "/a02-hedef", apiKey: "gizli" },
        });
        expect(redirect.statusCode).toBe(201);
        expect(redirect.payload.redirect.to).toBe("/a02-hedef");
        const redirectEntry = lastAuditEntry(captured);
        expect(redirectEntry.action).toBe("redirect_create");
        expect(redirectEntry.field).toBe("to");
        expect(redirectEntry.newValue).toBe("/a02-hedef");
        expect(JSON.stringify(redirectEntry)).not.toContain("gizli");
      });
    } finally {
      restoreSeoPlugin();
    }
    expect(auditLogSha256()).toBe(before);
  });
});
