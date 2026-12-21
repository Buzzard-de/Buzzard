import { describe, it, expect } from "vitest";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

describe("Admin UI G08 session transfer", () => {
  it("carries only an opaque G08 sessionId and fails closed without a verified session", () => {
    const dbFile = path.join(os.tmpdir(), `buzzard-admin-ui-g08-${process.pid}.sqlite`);
    const sessionStore = path.join(os.tmpdir(), `buzzard-g08-admin-ui-${process.pid}.sqlite`);
    fs.rmSync(dbFile, { force: true });
    fs.rmSync(sessionStore, { force: true });
    const child = spawnSync(process.execPath, ["--input-type=commonjs", "-e", CHILD], {
      cwd: path.resolve("."),
      env: {
        ...process.env,
        BUZZARD_DB_PATH: dbFile,
        BUZZARD_G08_SESSION_STORE: sessionStore,
        BUZZARD_SALES_ENABLED: "0",
        NEXT_PUBLIC_SALES_ENABLED: "0",
        STOCK_BUY: "BLOCKED",
      },
      encoding: "utf8",
    });
    fs.rmSync(dbFile, { force: true });
    fs.rmSync(sessionStore, { force: true });
    expect(child.status, `${child.stdout}\n${child.stderr}`).toBe(0);
    const line = child.stdout.trim().split("\n").pop();
    const body = JSON.parse(line);
    expect(body.ok).toBe(true);
    expect(body.noSession).toBe("RED");
    expect(body.fakeUserId).toBe("RED");
    expect(body.emailOnly).toBe("RED");
    expect(body.humanActorIdOnly).toBe("RED");
    expect(body.fakeFlags).toBe("RED");
    expect(body.skipSecurity).toBe("SECURITY_CHECK_SKIPPED");
    expect(body.aiApproval).toBe("AI_SELF_APPROVAL_DENIED");
    expect(body.invalidSession).toBe("RED");
    expect(body.expiredSession).toBe("RED");
    expect(body.validSession).toBe("APPROVED");
    expect(body.decidedBy).toBe("admin@buzzard.de");
    expect(body.live).toBe(false);
    expect(body.clientSendsSessionOnly).toBe(true);
    expect(body.uiShowsAuthError).toBe(true);
  });
});

const CHILD = `
const fs = require("fs");
const path = require("path");
const { login } = require("./server/lib/auth");
const { revokeSession } = require("./server/lib/pusat/sessionStore");
const controlCenter = require("./server/lib/controlCenter");
const plugin = require("./server/plugins/controlCenterPlugin");

const dbPath = String(process.env.BUZZARD_DB_PATH || "");
if (!dbPath.startsWith("/tmp/") || dbPath.endsWith("buzzard.db") || dbPath.includes("/workspace/")) {
  throw new Error("refusing live database");
}
if (process.env.BUZZARD_SALES_ENABLED !== "0") throw new Error("sales lock changed");
if (process.env.STOCK_BUY !== "BLOCKED") throw new Error("stock buy lock changed");

const routes = [];
const app = {
  get(route, handler) { routes.push({ method: "GET", route, handler }); },
  post(route, handler) { routes.push({ method: "POST", route, handler }); },
  put(route, handler) { routes.push({ method: "PUT", route, handler }); },
  patch(route, handler) { routes.push({ method: "PATCH", route, handler }); },
};
plugin.register(app);

function findHandler(method, route) {
  const hit = routes.find((row) => row.method === method && row.route === route);
  if (!hit) throw new Error("missing route " + method + " " + route);
  return hit.handler;
}

function invoke(method, route, { token, params, body } = {}) {
  const handler = findHandler(method, route);
  let status = 200;
  let payload = null;
  const req = {
    headers: token ? { authorization: "Bearer " + token } : {},
    params: params || {},
    body: body || {},
    query: {},
  };
  const res = {
    status(code) { status = code; return this; },
    json(data) { payload = data; return this; },
  };
  handler(req, res);
  return { status, payload };
}

const clientSource = fs.readFileSync(path.resolve("lib/admin/controlCenter.ts"), "utf8");
const uiSource = fs.readFileSync(path.resolve("components/admin/AdminControlCenter.tsx"), "utf8");
if (!clientSource.includes("/api/admin/approvals/g08-session")) throw new Error("client does not request G08 session");
if (!clientSource.includes("session: { sessionId }")) throw new Error("client does not send opaque sessionId");
if (clientSource.includes("humanActorId") || clientSource.includes("userId:")) {
  throw new Error("client treats userId or humanActorId as identity");
}
if (!uiSource.includes("Yetkilendirme başarısız")) throw new Error("UI does not show authorization error");

const seed = JSON.parse(fs.readFileSync(path.resolve("data/buzzard_admin_users.seed.json"), "utf8"));
const admin = seed.find((row) => row.email === "admin@buzzard.de");
if (!admin) throw new Error("seed admin missing");
const loggedIn = login(admin.email, admin.password, { headers: {}, socket: { remoteAddress: "127.0.0.1" } });
if (!loggedIn.success || !loggedIn.token) throw new Error("admin login failed");

function pendingApproval() {
  return controlCenter.createApproval({
    resourceType: "ai_task",
    resourceId: "admin-ui-probe",
    reason: "admin ui g08",
    riskLevel: "HIGH",
  });
}

const noSession = pendingApproval();
const noSessionRes = invoke("POST", "/api/admin/approvals/:id/decide", {
  token: loggedIn.token,
  params: { id: noSession.id },
  body: { decision: "approve" },
});
if (noSessionRes.status < 400 || noSessionRes.payload?.success) throw new Error("sessionless UI approval accepted");

const fakeUser = pendingApproval();
const fakeUserRes = invoke("POST", "/api/admin/approvals/:id/decide", {
  token: loggedIn.token,
  params: { id: fakeUser.id },
  body: { decision: "approve", userId: "ops.lead.1", session: { userId: "ops.lead.1" } },
});
if (fakeUserRes.status < 400 || fakeUserRes.payload?.success) throw new Error("fake userId accepted");

const emailOnly = pendingApproval();
const emailOnlyRes = invoke("POST", "/api/admin/approvals/:id/decide", {
  token: loggedIn.token,
  params: { id: emailOnly.id },
  body: { decision: "approve", email: "admin@buzzard.de" },
});
if (emailOnlyRes.status < 400 || emailOnlyRes.payload?.success) throw new Error("email-only approval accepted");

const humanOnly = pendingApproval();
const humanOnlyRes = invoke("POST", "/api/admin/approvals/:id/decide", {
  token: loggedIn.token,
  params: { id: humanOnly.id },
  body: { decision: "approve", humanActorId: "ops.lead.1" },
});
if (humanOnlyRes.status < 400 || humanOnlyRes.payload?.success) throw new Error("humanActorId-only approval accepted");

const fakeFlags = pendingApproval();
const fakeFlagsRes = invoke("POST", "/api/admin/approvals/:id/decide", {
  token: loggedIn.token,
  params: { id: fakeFlags.id },
  body: {
    decision: "approve",
    session: { sessionId: "sess-human-1", authenticated: true, signedIn: true, userId: "ops.lead.1" },
  },
});
if (fakeFlagsRes.status < 400 || fakeFlagsRes.payload?.success) throw new Error("fake flags accepted");

const issued = invoke("POST", "/api/admin/approvals/g08-session", {
  token: loggedIn.token,
  body: { userId: "attacker", humanActorId: "attacker", authenticated: true, signedIn: true },
});
if (!issued.payload?.success || !issued.payload.sessionId || issued.payload.live !== false) {
  throw new Error("G08 session was not issued to authenticated admin");
}
if (issued.payload.userId) throw new Error("issue endpoint returned a client identity field");

const skipApproval = pendingApproval();
const skipRes = invoke("POST", "/api/admin/approvals/:id/decide", {
  token: loggedIn.token,
  params: { id: skipApproval.id },
  body: { decision: "approve", session: { sessionId: issued.payload.sessionId }, skipSecurity: true },
});
if (skipRes.payload?.errorKey !== "SECURITY_CHECK_SKIPPED") throw new Error("skipSecurity was not rejected");

const aiApproval = pendingApproval();
const aiRes = invoke("POST", "/api/admin/approvals/:id/decide", {
  token: loggedIn.token,
  params: { id: aiApproval.id },
  body: { decision: "approve", session: { sessionId: issued.payload.sessionId }, actorType: "ai_employee" },
});
if (aiRes.payload?.errorKey !== "AI_SELF_APPROVAL_DENIED") throw new Error("AI approval was not rejected");

const invalidApproval = pendingApproval();
const invalidRes = invoke("POST", "/api/admin/approvals/:id/decide", {
  token: loggedIn.token,
  params: { id: invalidApproval.id },
  body: { decision: "approve", session: { sessionId: "g08sess_missing" } },
});
if (invalidRes.status < 400 || invalidRes.payload?.success) throw new Error("invalid session accepted");

const expiredIssue = invoke("POST", "/api/admin/approvals/g08-session", { token: loggedIn.token, body: {} });
revokeSession(expiredIssue.payload.sessionId);
const expiredApproval = pendingApproval();
const expiredRes = invoke("POST", "/api/admin/approvals/:id/decide", {
  token: loggedIn.token,
  params: { id: expiredApproval.id },
  body: { decision: "approve", session: { sessionId: expiredIssue.payload.sessionId } },
});
if (expiredRes.status < 400 || expiredRes.payload?.success) throw new Error("revoked/expired session accepted");

const validApproval = pendingApproval();
const validRes = invoke("POST", "/api/admin/approvals/:id/decide", {
  token: loggedIn.token,
  params: { id: validApproval.id },
  body: { decision: "approve", session: { sessionId: issued.payload.sessionId } },
});
if (!validRes.payload?.success || validRes.payload.approval?.status !== "APPROVED") {
  throw new Error("valid G08 session was not approved");
}
if (validRes.payload.approval.decidedBy !== "admin@buzzard.de") {
  throw new Error("decided_by was not the G08 session user");
}
if (validRes.payload.live !== false || validRes.payload.approval.live !== false) {
  throw new Error("approval claimed LIVE");
}

console.log(JSON.stringify({
  ok: true,
  noSession: "RED",
  fakeUserId: "RED",
  emailOnly: "RED",
  humanActorIdOnly: "RED",
  fakeFlags: "RED",
  skipSecurity: skipRes.payload.errorKey,
  aiApproval: aiRes.payload.errorKey,
  invalidSession: "RED",
  expiredSession: "RED",
  validSession: validRes.payload.approval.status,
  decidedBy: validRes.payload.approval.decidedBy,
  live: validRes.payload.live,
  clientSendsSessionOnly: true,
  uiShowsAuthError: true,
}));
`;
