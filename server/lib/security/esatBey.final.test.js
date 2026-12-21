"use strict";

const { describe, it, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");

const previous = {
  esat: process.env.ESAT_EVENT_DB_PATH,
  audit: process.env.ESAT_AUDIT_LOG_PATH,
  controllerDb: process.env.ESAT_CONTROLLER_DB_PATH,
  token: process.env.ESAT_LOCAL_API_TOKEN,
  sales: process.env.BUZZARD_SALES_ENABLED,
  csrf: process.env.BUZZARD_CSRF_ENFORCE,
  buzzard: process.env.BUZZARD_DB_PATH,
};

let tempDir;

function restoreEnv(name, value) {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}

beforeEach(() => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "esat-final-"));
  process.env.ESAT_EVENT_DB_PATH = path.join(tempDir, "esat-events.sqlite");
  process.env.ESAT_AUDIT_LOG_PATH = path.join(tempDir, "esat-audit.jsonl");
  process.env.ESAT_CONTROLLER_DB_PATH = path.join(tempDir, "esat-controller.sqlite");
  process.env.ESAT_LOCAL_API_TOKEN = "local-final-wave-token";
  process.env.BUZZARD_SALES_ENABLED = "0";
  delete process.env.BUZZARD_CSRF_ENFORCE;
  delete process.env.BUZZARD_DB_PATH;
  const controller = require("./esatBeyController");
  controller.resetController();
  const esat = require("./esatBey");
  esat.resetEsatCompletion();
});

afterEach(() => {
  const controller = require("./esatBeyController");
  controller.resetController();
  const esat = require("./esatBey");
  esat.resetEsatCompletion();
  restoreEnv("ESAT_EVENT_DB_PATH", previous.esat);
  restoreEnv("ESAT_AUDIT_LOG_PATH", previous.audit);
  restoreEnv("ESAT_CONTROLLER_DB_PATH", previous.controllerDb);
  restoreEnv("ESAT_LOCAL_API_TOKEN", previous.token);
  restoreEnv("BUZZARD_SALES_ENABLED", previous.sales);
  restoreEnv("BUZZARD_CSRF_ENFORCE", previous.csrf);
  restoreEnv("BUZZARD_DB_PATH", previous.buzzard);
  fs.rmSync(tempDir, { recursive: true, force: true });
});

describe("Esat Bey final-wave security controller", () => {
  it("reports local status and never marks live", () => {
    const controller = require("./esatBeyController");
    const snap = controller.status();
    assert.equal(snap.ok, true);
    assert.equal(snap.live, false);
    assert.equal(snap.dryRun, true);
    assert.equal(snap.liveSoc, false);
    assert.equal(snap.completeClaim, false);
    assert.equal(snap.salesEnabled, false);
    assert.equal(snap.stockBuy, "BLOCKED");
    assert.equal(snap.sanctionsClearWithoutOfficialList, false);
    assert.ok(snap.capabilities.includes("order_security_gate"));
    assert.ok(snap.capabilities.includes("pusat_security_hook"));
    const monitored = controller.monitor();
    assert.equal(monitored.live, false);
    assert.equal(monitored.liveSoc, false);
  });

  it("fails closed on missing actors, AI approval, and unknown permissions", () => {
    const controller = require("./esatBeyController");
    const missing = controller.authorize({});
    assert.equal(missing.ok, false);
    assert.equal(missing.code, "ACTOR_REQUIRED");

    const aiApprove = controller.authorize({
      actor: "esat_bey",
      permission: "security.inspect",
      humanApproved: true,
    });
    assert.equal(aiApprove.ok, false);
    assert.equal(aiApprove.code, "AI_CANNOT_APPROVE");

    const denied = controller.authorize({ actor: "staff", permission: "security.manage" });
    assert.equal(denied.ok, false);
    assert.equal(denied.code, "PERMISSION_DENIED");

    const allowed = controller.authorize({ actor: "esat_bey", permission: "security.inspect" });
    assert.equal(allowed.ok, true);
    assert.equal(allowed.allowed, true);
    assert.ok(allowed.checkId);
  });

  it("requires local API authentication except public status reads", () => {
    const controller = require("./esatBeyController");
    const publicRead = controller.authenticate({ method: "GET", path: "/api/final-wave/security" });
    assert.equal(publicRead.ok, true);
    assert.equal(publicRead.public, true);
    assert.equal(publicRead.liveAuth, false);

    const missing = controller.authenticate({ method: "POST", path: "/api/final-wave/security" });
    assert.equal(missing.ok, false);
    assert.equal(missing.code, "AUTH_REQUIRED");

    const invalid = controller.authenticate({
      method: "POST",
      path: "/api/orders",
      token: "wrong-token",
    });
    assert.equal(invalid.ok, false);
    assert.equal(invalid.code, "AUTH_INVALID");

    const ok = controller.authenticate({
      method: "POST",
      path: "/api/orders",
      headers: { authorization: "Bearer local-final-wave-token" },
    });
    assert.equal(ok.ok, true);
    assert.equal(ok.authenticated, true);
    assert.equal(ok.liveAuth, false);

    delete process.env.ESAT_LOCAL_API_TOKEN;
    const external = controller.authenticate({
      method: "GET",
      path: "/api/admin/security",
      token: "anything",
    });
    assert.equal(external.ok, false);
    assert.equal(external.code, "EXTERNAL ACCESS REQUIRED");
  });

  it("rejects API traversal and missing CSRF on controller API authorization", () => {
    const controller = require("./esatBeyController");
    const traversal = controller.authorizeApi({
      method: "GET",
      path: "/api/../../etc/passwd",
      requireAuth: true,
      token: "local-final-wave-token",
    });
    assert.equal(traversal.ok, false);

    const csrf = controller.authorizeApi({
      method: "POST",
      path: "/api/final-wave/security",
      token: "local-final-wave-token",
    });
    assert.equal(csrf.ok, false);
    assert.ok((csrf.findings || []).includes("CSRF_REQUIRED") || csrf.code === "CSRF_REQUIRED");
  });

  it("writes redacted audit records to temp files and refuses buzzard.db", () => {
    const controller = require("./esatBeyController");
    const written = controller.audit({
      type: "CONTROLLER_AUDIT",
      actor: "esat_bey",
      details: { password: "super-secret", note: "ok" },
    });
    assert.equal(written.ok, true);
    assert.equal(written.entry.details.password, "[redacted]");
    const raw = fs.readFileSync(process.env.ESAT_AUDIT_LOG_PATH, "utf8");
    assert.equal(raw.includes("super-secret"), false);

    process.env.ESAT_AUDIT_LOG_PATH = path.join(tempDir, "buzzard.db");
    const blocked = controller.audit({ type: "SHOULD_BLOCK", details: { note: "no" } });
    assert.equal(blocked.ok, false);
    assert.equal(blocked.code, "BLOCKED");
    assert.equal(fs.existsSync(path.join(tempDir, "buzzard.db")), false);

    process.env.ESAT_CONTROLLER_DB_PATH = path.join(tempDir, "buzzard.db");
    assert.throws(() => controller.assertControllerPath(process.env.ESAT_CONTROLLER_DB_PATH));
  });

  it("flags rule-based anomalies and records security events without live dispatch", () => {
    const controller = require("./esatBeyController");
    let last = null;
    for (let i = 0; i < 13; i += 1) last = controller.detectAnomaly("failedAuthPerMinute");
    assert.equal(last.anomalous, true);
    assert.equal(last.ml, false);
    assert.equal(last.liveSiem, false);

    const reported = controller.reportSecurityEvent({
      type: "SECURITY_ALERT",
      severity: "HIGH",
      details: { token: "abc", host: "example.invalid" },
    });
    assert.equal(reported.ok, true);
    assert.equal(reported.dispatched, false);
    assert.equal(reported.event.details.token, "[redacted]");
    const listed = controller.listSecurityEvents(5);
    assert.equal(listed.events.length >= 1, true);
    assert.equal(listed.liveDispatch, false);
  });

  it("never returns CLEAR from sanctions and forbids live download", () => {
    const controller = require("./esatBeyController");
    const ordinary = controller.screenSanctions({
      origin: "DE",
      destination: "DE",
      product: "filter",
      endUser: "ordinary workshop",
      listPresent: true,
      localList: ["ordinary workshop"],
    });
    assert.equal(ordinary.decision, "UNKNOWN");
    assert.equal(ordinary.clear, false);
    assert.notEqual(ordinary.decision, "CLEAR");

    const claimed = controller.screenSanctions({ decision: "CLEAR", clear: true });
    assert.equal(claimed.clear, false);
    assert.notEqual(claimed.decision, "CLEAR");

    const download = controller.screenSanctions({ liveDownload: true, destination: "DE" });
    assert.equal(download.code, "LIVE_SANCTIONS_DOWNLOAD_FORBIDDEN");
    assert.equal(download.clear, false);
  });

  it("redacts sensitive data and refuses protected destinations", () => {
    const controller = require("./esatBeyController");
    const redacted = controller.protectData({
      actor: "esat_bey",
      data: { password: "hidden", sku: "ABC" },
    });
    assert.equal(redacted.ok, true);
    assert.equal(redacted.redacted.password, "[redacted]");
    assert.equal(redacted.dataReleased, false);

    const exported = controller.protectData({
      actor: "staff",
      action: "EXPORT",
      data: { email: "person@example.invalid" },
    });
    assert.equal(exported.ok, false);
    assert.equal(exported.dataReleased, false);

    const blocked = controller.protectData({
      actor: "admin",
      destination: path.join(tempDir, "buzzard.db"),
      data: { note: "no" },
    });
    assert.equal(blocked.ok, false);
    assert.equal(blocked.code, "BLOCKED");
  });

  it("requires a human gate and blocks Pusat commercial approval", () => {
    const controller = require("./esatBeyController");
    const human = controller.requireHumanApproval({ actor: "pusat", action: "SANCTIONS_CLEAR" });
    assert.equal(human.code, "HUMAN_GATE_REQUIRED");

    const pusatApprove = controller.pusatSecurityHook({
      actor: "pusat",
      action: "INSPECT",
      humanApproved: true,
    });
    assert.equal(pusatApprove.ok, false);
    assert.equal(pusatApprove.code, "AI_CANNOT_APPROVE");

    const inspect = controller.pusatSecurityHook({
      actor: "pusat",
      action: "INSPECT",
      permission: "ai.execute",
    });
    assert.equal(inspect.ok, true);
    assert.equal(inspect.commercialSideEffect, false);

    const commercial = controller.pusatSecurityHook({
      actor: "pusat",
      action: "PAYMENT_CAPTURE",
      securityChecked: true,
    });
    assert.equal(commercial.ok, false);
    assert.equal(commercial.allowed, false);
    assert.equal(commercial.hold, true);
  });

  it("rejects spoofed Pusat session flags and skip-security approval", () => {
    const controller = require("./esatBeyController");
    const sessionStore = require("../pusat/sessionStore");
    const sessionApproval = require("../pusat/sessionApproval");
    process.env.BUZZARD_G08_SESSION_STORE = path.join(tempDir, "g08-sessions.sqlite");
    sessionStore.resetSessionStore(process.env.BUZZARD_G08_SESSION_STORE);

    const spoofed = controller.auditPusatSession({
      session: {
        sessionId: "forged-session",
        userId: "ops.lead.1",
        role: "human",
        authenticated: true,
        signedIn: true,
      },
    });
    assert.equal(spoofed.ok, false);
    assert.equal(spoofed.spoofSuspected, true);
    assert.equal(spoofed.live, false);
    assert.equal(spoofed.accessStatus, "EXTERNAL ACCESS REQUIRED");
    assert.equal(spoofed.reason, "CALLER_FLAGS_ARE_NOT_AUTHENTICATION");
    assert.equal(spoofed.identityReason, "NO_LIVE_IDENTITY_PROVIDER");

    const skipped = controller.auditPusatSession({
      skipSecurity: true,
      session: { sessionId: "anything", authenticated: true },
    });
    assert.equal(skipped.ok, false);
    assert.equal(skipped.code, "SECURITY_CHECK_SKIPPED");

    const issued = sessionApproval.issueLocalDryRunSession({ userId: "ops.lead.1", role: "human" });
    assert.equal(issued.ok, true);
    const verified = controller.auditPusatSession({
      session: { sessionId: issued.sessionId, authenticated: false },
    });
    assert.equal(verified.ok, true);
    assert.equal(verified.authorized, true);
    assert.equal(verified.live, false);
    assert.equal(verified.liveIdentity, false);
    assert.equal(verified.accessStatus, "EXTERNAL ACCESS REQUIRED");

    const ai = controller.auditPusatSession({
      actorId: "pusat",
      session: { sessionId: issued.sessionId },
    });
    assert.equal(ai.ok, false);
    assert.equal(ai.code, "AI_SELF_APPROVAL_DENIED");
    sessionStore.closeSessionStore();
  });

  it("fails closed when commercial security checks are skipped", () => {
    const controller = require("./esatBeyController");
    const skipped = controller.guardCommercialAction({
      actor: "admin",
      action: "ORDER_CREATE",
      skipSecurity: true,
      securityChecked: true,
    });
    assert.equal(skipped.ok, false);
    assert.equal(skipped.code, "SECURITY_CHECK_SKIPPED");
    assert.equal(skipped.orderCreated, false);
    assert.equal(skipped.live, false);

    const missing = controller.orderSecurityGate({
      actor: "admin",
      action: "ORDER_CREATE",
    });
    assert.equal(missing.ok, false);
    assert.ok(missing.code === "SECURITY_CHECK_REQUIRED" || missing.code === "SECURITY_CHECK_SKIPPED");

    const access = controller.authorize({ actor: "admin", permission: "security.manage" });
    const held = controller.orderSecurityGate({
      actor: "admin",
      action: "ORDER_CREATE",
      checkId: access.checkId,
      destination: "DE",
      endUser: "ordinary workshop",
    });
    assert.equal(held.ok, false);
    assert.equal(held.localChecksPassed, true);
    assert.equal(held.orderCreated, false);
    assert.equal(held.sanctions.clear, false);
    assert.notEqual(held.sanctions.decision, "CLEAR");

    const paySkip = controller.paymentSecurityGate({
      actor: "admin",
      skipSecurity: true,
      checkId: access.checkId,
    });
    assert.equal(paySkip.code, "SECURITY_CHECK_SKIPPED");
    assert.equal(paySkip.paymentCaptured, false);
    assert.equal(paySkip.realMoneyMovement, false);
  });

  it("serves local HTTP status and dry-run checks from the G09 plugin", async () => {
    const plugin = require("../../plugins/finalWaveG09SecurityPlugin");
    const routes = { GET: {}, POST: {} };
    plugin.register({
      get(routePath, handler) {
        routes.GET[routePath] = handler;
      },
      post(routePath, handler) {
        routes.POST[routePath] = handler;
      },
    });

    function capture() {
      const out = { statusCode: 200, body: null };
      return {
        out,
        res: {
          status(code) {
            out.statusCode = code;
            return this;
          },
          json(payload) {
            out.body = payload;
            return payload;
          },
        },
      };
    }

    const statusCall = capture();
    routes.GET["/api/final-wave/security"]({}, statusCall.res);
    assert.equal(statusCall.out.body.live, false);
    assert.equal(statusCall.out.body.dryRun, true);
    assert.equal(statusCall.out.body.salesEnabled, false);

    const denied = capture();
    routes.POST["/api/final-wave/security"](
      { method: "POST", body: { kind: "SANCTIONS", destination: "DE" }, headers: {} },
      denied.res
    );
    assert.equal(denied.out.statusCode, 403);
    assert.equal(denied.out.body.live, false);

    const check = capture();
    routes.POST["/api/final-wave/security"](
      {
        method: "POST",
        body: { kind: "SANCTIONS", destination: "DE", csrfToken: "local-test-token" },
        headers: { "x-csrf-token": "local-test-token" },
      },
      check.res
    );
    assert.equal(check.out.body.live, false);
    assert.equal(check.out.body.result.clear, false);
    assert.notEqual(check.out.body.result.decision, "CLEAR");
  });
});
