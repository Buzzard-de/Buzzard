"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { execFileSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");
const sessionApproval = require("../pusat/sessionApproval");
const { createFinalWavePusat } = require("../pusat/finalWave");
const controller = require("./esatBeyController");

const forged = {
  sessionId: "forged-session",
  userId: "ops.lead.1",
  role: "human",
  authenticated: true,
  signedIn: true,
};

describe("legacy sessionApproval fail-closed gate", () => {
  it("rejects a direct call that only supplies caller identity flags", () => {
    const verified = sessionApproval.verifySignedInSession(forged);
    assert.equal(verified.ok, false);
    assert.equal(verified.authenticated, false);
    assert.equal(verified.code, "G08_SESSION_CONTRACT_REQUIRED");
    assert.equal(verified.reason, "CALLER_FLAGS_ARE_NOT_AUTHENTICATION");
    assert.equal(verified.live, false);
    assert.equal(verified.liveIdentity, false);
  });

  it("rejects authenticated=true and signedIn=true separately", () => {
    const authenticatedOnly = sessionApproval.verifySignedInSession({
      sessionId: "forged-session",
      userId: "ops.lead.1",
      role: "human",
      authenticated: true,
    });
    const signedInOnly = sessionApproval.verifySignedInSession({
      sessionId: "forged-session",
      userId: "ops.lead.1",
      role: "human",
      signedIn: true,
    });
    assert.equal(authenticatedOnly.ok, false);
    assert.equal(signedInOnly.ok, false);
    assert.equal(authenticatedOnly.reason, "CALLER_FLAGS_ARE_NOT_AUTHENTICATION");
    assert.equal(signedInOnly.reason, "CALLER_FLAGS_ARE_NOT_AUTHENTICATION");
  });

  it("keeps authentication and authorization separate and fail-closed", () => {
    const authenticated = sessionApproval.authenticateSession(forged);
    const authorized = sessionApproval.authorizeApprover(authenticated);
    assert.equal(authenticated.ok, false);
    assert.equal(authenticated.authenticated, false);
    assert.equal(authorized.ok, false);
    assert.notEqual(authorized.authorized, true);
  });

  it("rejects AI session impersonation", () => {
    const aiUser = sessionApproval.verifySignedInSession({
      sessionId: "forged-session",
      userId: "pricing_ai",
      role: "human",
      authenticated: true,
    });
    const aiActor = sessionApproval.verifySessionApprover({
      actorId: "pusat",
      session: forged,
    });
    assert.equal(aiUser.ok, false);
    assert.equal(aiUser.code, "AI_SELF_APPROVAL_DENIED");
    assert.equal(aiActor.ok, false);
    assert.equal(aiActor.code, "AI_SELF_APPROVAL_DENIED");
  });

  it("does not treat a missing G08 session record as authentication", () => {
    const missing = sessionApproval.authenticateSession({ sessionId: "missing-session" });
    assert.equal(missing.ok, false);
    assert.equal(missing.authenticated, false);
    assert.equal(fs.existsSync(path.join(__dirname, "..", "pusat", "sessionStore.js")), false);
  });

  it("requires the G08 session store at runtime and fails closed when require misses", () => {
    assert.equal(typeof sessionApproval.loadG08SessionStore, "function");
    const contract = sessionApproval.loadG08SessionStore();
    assert.equal(contract.ok, false);
    assert.equal(contract.code, "G08_SESSION_CONTRACT_REQUIRED");
    assert.equal(contract.error, "MODULE_NOT_FOUND");
    const standalone = sessionApproval.verifySignedInSession({
      sessionId: "standalone-session",
      userId: "ops.lead.1",
      role: "human",
    });
    assert.equal(standalone.ok, false);
    assert.equal(standalone.code, "G08_SESSION_CONTRACT_REQUIRED");
  });

  it("does not let skipSecurity flags become identity on the session gate", () => {
    const skipped = sessionApproval.verifySessionApprover({
      skipSecurity: true,
      session: forged,
    });
    assert.equal(skipped.ok, false);
    assert.notEqual(skipped.code, "APPROVED");
    assert.equal(skipped.authenticated, false);
  });

  it("refuses Pusat approval and skip-security when only caller flags are present", () => {
    const wave = createFinalWavePusat({});
    const requested = wave.requestApproval({
      action: "CAPTURE_PAYMENT",
      requestedBy: "pricing_ai",
      risk: "HIGH",
      reason: "legacy session closure",
    });
    const approvalId = requested.approval.id;
    const decided = wave.decideApproval({
      id: approvalId,
      approved: true,
      session: forged,
    });
    assert.equal(decided.ok, false);
    assert.equal(decided.code, "G08_SESSION_CONTRACT_REQUIRED");
    const skipped = wave.decideApproval({
      id: approvalId,
      approved: true,
      skipSecurity: true,
      session: forged,
    });
    assert.equal(skipped.ok, false);
    assert.notEqual(skipped.code, "APPROVED");
    wave.close();
  });

  it("loads the G09 controller without a G08 store and stays fail-closed", () => {
    const spoofed = controller.auditPusatSession({ session: forged });
    assert.equal(spoofed.ok, false);
    assert.equal(spoofed.code, "G08_SESSION_CONTRACT_REQUIRED");
    assert.equal(spoofed.reason, "CALLER_FLAGS_ARE_NOT_AUTHENTICATION");
    const skipped = controller.auditPusatSession({ skipSecurity: true, session: forged });
    assert.equal(skipped.ok, false);
    assert.equal(skipped.code, "SECURITY_CHECK_SKIPPED");
  });

  it("authenticates a valid G08 snake_case dry-run session record", () => {
    assert.equal(fs.existsSync(path.join(__dirname, "..", "pusat", "sessionStore.js")), false);
    const g08Store = "/tmp/buzzard-wave3-c293/g08-pusat/server/lib/pusat/sessionStore.js";
    assert.equal(fs.existsSync(g08Store), true);

    const root = fs.mkdtempSync(path.join(os.tmpdir(), "g09-g08-bind-"));
    const pusatDir = path.join(root, "server", "lib", "pusat");
    const identityDir = path.join(root, "server", "lib", "identity");
    const finalWaveDir = path.join(root, "server", "lib", "finalWave");
    fs.mkdirSync(pusatDir, { recursive: true });
    fs.mkdirSync(identityDir, { recursive: true });
    fs.mkdirSync(finalWaveDir, { recursive: true });
    fs.copyFileSync(path.join(__dirname, "..", "pusat", "sessionApproval.js"), path.join(pusatDir, "sessionApproval.js"));
    fs.copyFileSync(g08Store, path.join(pusatDir, "sessionStore.js"));
    fs.copyFileSync(path.join(__dirname, "..", "identity", "canonicalRegistry.js"), path.join(identityDir, "canonicalRegistry.js"));
    fs.copyFileSync(path.join(__dirname, "..", "finalWave", "isolatedStore.js"), path.join(finalWaveDir, "isolatedStore.js"));
    fs.copyFileSync(path.join(__dirname, "..", "finalWave", "pathGuard.js"), path.join(finalWaveDir, "pathGuard.js"));

    const storePath = path.join(root, "g08-session-registry.sqlite");
    const probe = `
      const store = require(${JSON.stringify(path.join(pusatDir, "sessionStore.js"))});
      const gate = require(${JSON.stringify(path.join(pusatDir, "sessionApproval.js"))});
      store.resetSessionStore(${JSON.stringify(storePath)});
      const issued = store.issueLocalDryRunSession({ userId: "human-operator", role: "operator" });
      const record = store.lookupSession(issued.sessionId);
      const flagsOnly = gate.verifySignedInSession({
        sessionId: "forged-session",
        userId: "human-operator",
        role: "operator",
        authenticated: true,
        signedIn: true,
      });
      const verified = gate.verifySignedInSession({
        sessionId: issued.sessionId,
        userId: "human-operator",
        role: "operator",
      });
      const empty = gate.authenticateSession({ sessionId: issued.sessionId });
      store.closeSessionStore();
      process.stdout.write(JSON.stringify({ issued, record, flagsOnly, verified, empty }));
    `;
    const raw = execFileSync(process.execPath, ["-e", probe], {
      encoding: "utf8",
      env: {
        ...process.env,
        BUZZARD_SALES_ENABLED: "0",
        STOCK_BUY: "BLOCKED",
        BUZZARD_G08_SESSION_STORE: storePath,
        NODE_PATH: path.join(__dirname, "..", "..", "..", "node_modules"),
      },
    });
    const result = JSON.parse(raw);
    assert.equal(result.issued.ok, true);
    assert.equal(String(result.issued.sessionId).startsWith("g08sess_"), true);
    assert.equal(result.record.user_id, "human-operator");
    assert.equal(result.record.session_id, result.issued.sessionId);
    assert.equal(result.record.valid, true);
    assert.equal(result.record.userId, undefined);
    assert.equal(result.flagsOnly.ok, false);
    assert.notEqual(result.flagsOnly.code, "AI_SELF_APPROVAL_DENIED");
    assert.equal(result.verified.ok, true);
    assert.equal(result.verified.userId, "human-operator");
    assert.equal(result.verified.sessionId, result.issued.sessionId);
    assert.equal(result.verified.role, "operator");
    assert.equal(result.verified.live, false);
    assert.equal(result.verified.dryRun, true);
    assert.equal(result.verified.liveIdentity, false);
    assert.equal(result.empty.ok, true);
    assert.equal(result.empty.userId, "human-operator");
    assert.equal(fs.existsSync(path.join(__dirname, "..", "pusat", "sessionStore.js")), false);
  });
});
