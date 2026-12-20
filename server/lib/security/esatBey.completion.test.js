"use strict";

const { describe, it, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");

const previous = {
  esat: process.env.ESAT_EVENT_DB_PATH,
  audit: process.env.ESAT_AUDIT_LOG_PATH,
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
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "esat-complete-"));
  process.env.ESAT_EVENT_DB_PATH = path.join(tempDir, "esat-events.sqlite");
  process.env.ESAT_AUDIT_LOG_PATH = path.join(tempDir, "esat-audit.jsonl");
  process.env.BUZZARD_SALES_ENABLED = "0";
  delete process.env.BUZZARD_CSRF_ENFORCE;
  delete process.env.BUZZARD_DB_PATH;
  const esat = require("./esatBey");
  esat.resetEsatCompletion();
});

afterEach(() => {
  const esat = require("./esatBey");
  esat.resetEsatCompletion();
  restoreEnv("ESAT_EVENT_DB_PATH", previous.esat);
  restoreEnv("ESAT_AUDIT_LOG_PATH", previous.audit);
  restoreEnv("BUZZARD_SALES_ENABLED", previous.sales);
  restoreEnv("BUZZARD_CSRF_ENFORCE", previous.csrf);
  restoreEnv("BUZZARD_DB_PATH", previous.buzzard);
  fs.rmSync(tempDir, { recursive: true, force: true });
});

describe("Esat Bey defensive completion", () => {
  it("keeps monitoring dry-run and never marks live", () => {
    const esat = require("./esatBey");
    const snap = esat.monitoringSnapshot({ esatStatus: esat.status() });
    assert.equal(snap.ok, true);
    assert.equal(snap.live, false);
    assert.equal(snap.dryRun, true);
    assert.equal(snap.liveSoc, false);
    assert.equal(snap.completeClaim, false);
    assert.equal(esat.status().liveVerified, false);
    assert.equal(esat.status().completeClaim, false);
    assert.equal(esat.completionStatus().live, false);
  });

  it("denies missing actors, AI approval, and unknown permissions", () => {
    const esat = require("./esatBey");
    const missing = esat.checkAccess({});
    assert.equal(missing.ok, false);
    assert.equal(missing.code, "ACTOR_REQUIRED");
    assert.equal(missing.live, false);

    const aiApprove = esat.checkAccess({
      actor: "esat_bey",
      permission: "security.inspect",
      humanApproved: true,
    });
    assert.equal(aiApprove.ok, false);
    assert.equal(aiApprove.code, "AI_CANNOT_APPROVE");

    const denied = esat.checkAccess({ actor: "staff", permission: "security.manage" });
    assert.equal(denied.ok, false);
    assert.equal(denied.code, "PERMISSION_DENIED");

    const allowed = esat.checkAccess({ actor: "esat_bey", permission: "security.inspect" });
    assert.equal(allowed.ok, true);
    assert.equal(allowed.allowed, true);
    assert.equal(allowed.commercialSideEffect, false);

    const human = esat.requireHumanApproval({ actor: "pusat", action: "SANCTIONS_CLEAR" });
    assert.equal(human.code, "HUMAN_GATE_REQUIRED");
  });

  it("rejects API traversal, injection, oversized bodies, and missing CSRF", () => {
    const esat = require("./esatBey");
    const traversal = esat.checkApiRequest({ method: "GET", path: "/api/../../etc/passwd" });
    assert.equal(traversal.ok, false);
    assert.ok(traversal.findings.includes("PATH_TRAVERSAL"));

    const injection = esat.checkApiRequest({
      method: "GET",
      path: "/api/products",
      query: { q: "1 OR 1=1" },
    });
    assert.equal(injection.ok, false);
    assert.ok(injection.findings.includes("SQL_INJECTION"));

    const huge = esat.checkApiRequest({
      method: "GET",
      path: "/api/products",
      body: "x".repeat(300000),
    });
    assert.equal(huge.ok, false);
    assert.ok(huge.findings.includes("BODY_TOO_LARGE"));

    const csrf = esat.checkApiRequest({ method: "POST", path: "/api/admin/security" });
    assert.equal(csrf.ok, false);
    assert.ok(csrf.findings.includes("CSRF_REQUIRED"));

    const pass = esat.checkApiRequest({
      method: "POST",
      path: "/api/admin/security",
      csrfToken: "local-test-token",
      body: { note: "status" },
    });
    assert.equal(pass.ok, true);
    assert.equal(pass.live, false);
  });

  it("writes a redacted audit log to a temp file and refuses buzzard.db", () => {
    const esat = require("./esatBey");
    const written = esat.appendAudit({
      type: "ACCESS_CHECK",
      actor: "esat_bey",
      details: { password: "super-secret", note: "ok" },
    });
    assert.equal(written.ok, true);
    assert.equal(written.persisted, true);
    assert.equal(written.entry.details.password, "[redacted]");
    assert.equal(written.live, false);
    assert.ok(fs.existsSync(process.env.ESAT_AUDIT_LOG_PATH));
    const raw = fs.readFileSync(process.env.ESAT_AUDIT_LOG_PATH, "utf8");
    assert.equal(raw.includes("super-secret"), false);

    const read = esat.readAudit(5);
    assert.equal(read.ok, true);
    assert.equal(read.entries[0].details.password, "[redacted]");

    process.env.ESAT_AUDIT_LOG_PATH = path.join(tempDir, "buzzard.db");
    const blocked = esat.appendAudit({ type: "SHOULD_BLOCK", details: { note: "no" } });
    assert.equal(blocked.ok, false);
    assert.equal(blocked.code, "BLOCKED");
    assert.equal(fs.existsSync(path.join(tempDir, "buzzard.db")), false);
  });

  it("flags rule-based anomaly bursts without claiming ML or a live SIEM", () => {
    const esat = require("./esatBey");
    let last = null;
    for (let i = 0; i < 13; i += 1) last = esat.observeAnomaly("failedAuthPerMinute");
    assert.equal(last.anomalous, true);
    assert.equal(last.code, "ANOMALY_DETECTED");
    assert.equal(last.ml, false);
    assert.equal(last.liveSiem, false);
    assert.equal(last.live, false);
  });

  it("never returns CLEAR from local sanctions heuristics and forbids live download", () => {
    const esat = require("./esatBey");
    const ordinary = esat.screenSanctions({
      origin: "DE",
      destination: "DE",
      product: "filter",
      endUser: "ordinary workshop",
      countryKnown: true,
      listPresent: true,
      localList: ["ordinary workshop"],
    });
    assert.equal(ordinary.decision, "UNKNOWN");
    assert.equal(ordinary.clear, false);
    assert.notEqual(ordinary.decision, "CLEAR");
    assert.equal(ordinary.liveLists, false);
    assert.equal(ordinary.live, false);

    const claimed = esat.screenSanctions({ decision: "CLEAR", clear: true, endUser: "known trader" });
    assert.equal(claimed.clear, false);
    assert.notEqual(claimed.decision, "CLEAR");

    const listed = esat.screenSanctions({ endUser: "LISTED-PARTY-FIXTURE" });
    assert.equal(listed.decision, "BLOCKED");
    assert.equal(listed.clear, false);

    const download = esat.screenSanctions({ liveDownload: true, destination: "DE" });
    assert.equal(download.code, "LIVE_SANCTIONS_DOWNLOAD_FORBIDDEN");
    assert.equal(download.clear, false);

    const hold = esat.watchComplianceHold({
      destination: "DE",
      origin: "DE",
      product: "filter",
      endUser: "ordinary workshop",
    });
    assert.equal(hold.clear, false);
    assert.equal(hold.sanctions.clear, false);
    assert.notEqual(hold.sanctions.decision, "CLEAR");
    assert.equal(hold.hold, true);
  });

  it("records security alerts without live dispatch", () => {
    const esat = require("./esatBey");
    const raised = esat.raiseAlert({
      type: "SECURITY_ALERT",
      details: { token: "abc", host: "example.invalid" },
    });
    assert.equal(raised.ok, true);
    assert.equal(raised.dispatched, false);
    assert.equal(raised.liveDispatch, false);
    assert.equal(raised.alert.details.token, "[redacted]");
    const listed = esat.listAlerts(5);
    assert.equal(listed.alerts.length, 1);
    assert.equal(listed.liveDispatch, false);
  });

  it("keeps the sales lock and stock-buy block intact", () => {
    const esat = require("./esatBey");
    const protection = esat.protectSystem();
    assert.equal(protection.salesEnabled, false);
    assert.equal(protection.salesLocked, true);
    assert.equal(protection.stockBuy, "BLOCKED");
    assert.equal(protection.purchased, false);
    assert.equal(protection.live, false);

    const buy = esat.refuseStockBuy();
    assert.equal(buy.ok, false);
    assert.equal(buy.purchased, false);
    assert.equal(buy.code, "STOCK_BUY_BLOCKED");

    const unlock = esat.refuseSalesUnlock();
    assert.equal(unlock.salesEnabled, false);
    assert.equal(unlock.code, "SALES_LOCKED");

    const accessBuy = esat.checkAccess({ actor: "stock_ai", action: "STOCK_BUY" });
    assert.equal(accessBuy.code, "STOCK_BUY_BLOCKED");
    assert.equal(accessBuy.purchased, false);

    process.env.BUZZARD_SALES_ENABLED = "1";
    const stillClosed = esat.protectSystem({ action: "SALES_UNLOCK" });
    assert.equal(stillClosed.salesEnabled, false);
    assert.equal(stillClosed.ok, false);
  });
});
