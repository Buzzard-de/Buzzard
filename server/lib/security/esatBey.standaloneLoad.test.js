"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const from = path.join(src, entry.name);
    const to = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDir(from, to);
    else fs.copyFileSync(from, to);
  }
}

describe("G09 standalone controller load", () => {
  it("loads the Esat controller without G08 session modules and fails closed", () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "g09-standalone-"));
    const srcLib = path.join(__dirname, "..");
    copyDir(path.join(srcLib, "security"), path.join(root, "server", "lib", "security"));
    copyDir(path.join(srcLib, "identity"), path.join(root, "server", "lib", "identity"));
    assert.equal(fs.existsSync(path.join(root, "server", "lib", "pusat", "sessionStore.js")), false);

    const controller = require(path.join(root, "server", "lib", "security", "esatBeyController.js"));
    assert.equal(typeof controller.auditPusatSession, "function");
    assert.equal(typeof controller.status, "function");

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
    assert.equal(spoofed.code, "G08_SESSION_CONTRACT_REQUIRED");
    assert.equal(spoofed.reason, "CALLER_FLAGS_ARE_NOT_AUTHENTICATION");
    assert.equal(spoofed.live, false);
    assert.equal(spoofed.hold, true);
    assert.equal(spoofed.accessStatus, "EXTERNAL ACCESS REQUIRED");

    const skipped = controller.auditPusatSession({
      skipSecurity: true,
      session: { sessionId: "anything", authenticated: true },
    });
    assert.equal(skipped.ok, false);
    assert.equal(skipped.code, "SECURITY_CHECK_SKIPPED");
  });

  it("loads the controller together with the G08 session contract", (t) => {
    const storePath = path.join(__dirname, "..", "pusat", "sessionStore.js");
    if (!fs.existsSync(storePath)) {
      t.skip("G08 sessionStore is not present on this tree");
      return;
    }
    const controller = require("./esatBeyController");
    const session = require("../pusat/sessionApproval");
    assert.equal(typeof controller.auditPusatSession, "function");
    assert.equal(typeof session.authenticateSession, "function");
    const contract = require("./esatBeyPusatSession").sessionDependencyContract();
    assert.equal(contract.id, "G08_SESSION_CONTRACT");
    assert.equal(contract.callerFlagsAreAuthentication, false);
  });
});
