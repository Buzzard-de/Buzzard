import { describe, it, expect } from "vitest";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

describe("controlCenter G08 session approval", () => {
  it("fails closed without a verified G08 session and keeps dry-run approval live:false", () => {
    const dbFile = path.join(os.tmpdir(), `buzzard-cc-g08-${process.pid}.sqlite`);
    const sessionStore = path.join(os.tmpdir(), `buzzard-g08-cc-${process.pid}.sqlite`);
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
    expect(body.fakeIdentity).toBe("RED");
    expect(body.aiSelfApproval).toBe("RED");
    expect(body.skipSecurity).toBe("RED");
    expect(body.validSession).toBe("APPROVED");
    expect(body.decidedBy).toBe("ops.lead.1");
    expect(body.live).toBe(false);
    expect(body.dryRun).toBe(true);
    expect(body.managerNoSession).toBe("RED");
    expect(body.pluginForwardsSession).toBe(true);
  });
});

const CHILD = `
const fs = require("fs");
const path = require("path");
const controlCenter = require("./server/lib/controlCenter");
const approvalManager = require("./server/lib/orchestrator/approvalManager");
const { issueLocalDryRunSession } = require("./server/lib/pusat/sessionApproval");

const dbPath = String(process.env.BUZZARD_DB_PATH || "");
if (!dbPath.startsWith("/tmp/") || dbPath.endsWith("buzzard.db") || dbPath.includes("/workspace/")) {
  throw new Error("refusing live database");
}
if (process.env.BUZZARD_SALES_ENABLED !== "0") throw new Error("sales lock changed");
if (process.env.STOCK_BUY !== "BLOCKED") throw new Error("stock buy lock changed");

function pendingApproval() {
  return controlCenter.createApproval({
    resourceType: "ai_task",
    resourceId: "probe",
    reason: "g08 session gate",
    riskLevel: "HIGH",
  });
}

function expectDenied(label, fn, codes) {
  let threw = false;
  try {
    fn();
  } catch (error) {
    threw = true;
    if (codes && !codes.includes(error.code)) {
      throw new Error(label + " unexpected code " + error.code);
    }
  }
  if (!threw) throw new Error(label + " was accepted");
}

const noSessionApproval = pendingApproval();
expectDenied("no session", () => {
  controlCenter.decideApproval(noSessionApproval.id, "approve", "operator@buzzard.test");
});
expectDenied("humanActorId only", () => {
  controlCenter.decideApproval(noSessionApproval.id, "approve", "ops.lead.1", { humanActorId: "ops.lead.1" });
});
const stillPending = controlCenter.listApprovals("PENDING").find((row) => row.id === noSessionApproval.id);
if (!stillPending || stillPending.status !== "PENDING") throw new Error("no-session call mutated approval");

const fakeApproval = pendingApproval();
expectDenied("fake flags", () => {
  controlCenter.decideApproval(fakeApproval.id, "approve", "ops.lead.1", {
    session: {
      sessionId: "sess-human-1",
      userId: "ops.lead.1",
      role: "human",
      authenticated: true,
      signedIn: true,
    },
  });
}, ["SESSION_NOT_VERIFIED", "NEEDS HUMAN APPROVAL"]);
expectDenied("authenticated option", () => {
  controlCenter.decideApproval(fakeApproval.id, "approve", "ops.lead.1", {
    authenticated: true,
    signedIn: true,
    humanActorId: "ops.lead.1",
  });
});
const fakePending = controlCenter.listApprovals("PENDING").find((row) => row.id === fakeApproval.id);
if (!fakePending || fakePending.status !== "PENDING") throw new Error("fake identity mutated approval");

const aiApproval = pendingApproval();
expectDenied("AI actorType", () => {
  controlCenter.decideApproval(aiApproval.id, "approve", "ai-worker", { actorType: "ai_employee" });
}, ["AI_SELF_APPROVAL_DENIED"]);
const issuedForAi = issueLocalDryRunSession({ userId: "ops.lead.1", role: "human" });
if (!issuedForAi.ok) throw new Error("could not issue session for AI probe");
expectDenied("AI with session", () => {
  controlCenter.decideApproval(aiApproval.id, "approve", "ops.lead.1", {
    actorType: "ai_employee",
    session: { sessionId: issuedForAi.sessionId },
  });
}, ["AI_SELF_APPROVAL_DENIED"]);
const aiPending = controlCenter.listApprovals("PENDING").find((row) => row.id === aiApproval.id);
if (!aiPending || aiPending.status !== "PENDING") throw new Error("AI approval mutated record");

const skipApproval = pendingApproval();
const issuedForSkip = issueLocalDryRunSession({ userId: "ops.lead.1", role: "human" });
expectDenied("skipSecurity", () => {
  controlCenter.decideApproval(skipApproval.id, "approve", "ops.lead.1", {
    skipSecurity: true,
    session: { sessionId: issuedForSkip.sessionId },
  });
}, ["SECURITY_CHECK_SKIPPED"]);
const skipPending = controlCenter.listApprovals("PENDING").find((row) => row.id === skipApproval.id);
if (!skipPending || skipPending.status !== "PENDING") throw new Error("skipSecurity mutated approval");

const validApproval = pendingApproval();
const issued = issueLocalDryRunSession({ userId: "ops.lead.1", role: "human" });
if (!issued.ok || issued.live !== false) throw new Error("dry-run session missing");
const decided = controlCenter.decideApproval(validApproval.id, "approve", "caller@buzzard.test", {
  session: { sessionId: issued.sessionId, authenticated: false },
});
if (decided.status !== "APPROVED") throw new Error("valid G08 session was not approved");
if (decided.decidedBy !== "ops.lead.1") throw new Error("decided_by was not the G08 session user");
if (decided.decidedBy === "caller@buzzard.test") throw new Error("caller email was stored as decided_by");
if (decided.live !== false || decided.dryRun !== true) throw new Error("approval claimed LIVE");

const managerApproval = pendingApproval();
expectDenied("manager no session", () => {
  approvalManager.decide({ approvalId: managerApproval.id, approved: true, actor: "operator@buzzard.test" });
});
const managerPending = controlCenter.listApprovals("PENDING").find((row) => row.id === managerApproval.id);
if (!managerPending || managerPending.status !== "PENDING") throw new Error("session-less manager mutated approval");

const pluginSource = fs.readFileSync(path.resolve("server/plugins/controlCenterPlugin.js"), "utf8");
if (!pluginSource.includes("session") || !pluginSource.includes("decideApproval(req.params.id, decision, req.adminUser.email, {")) {
  throw new Error("plugin does not forward G08 session");
}
if (pluginSource.includes("decideApproval(req.params.id, decision, req.adminUser.email);")) {
  throw new Error("plugin still decides from admin email alone");
}

console.log(JSON.stringify({
  ok: true,
  noSession: "RED",
  fakeIdentity: "RED",
  aiSelfApproval: "RED",
  skipSecurity: "RED",
  validSession: decided.status,
  decidedBy: decided.decidedBy,
  live: decided.live,
  dryRun: decided.dryRun,
  managerNoSession: "RED",
  pluginForwardsSession: true,
}));
`;
