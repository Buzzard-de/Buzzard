import { describe, it, expect, afterAll } from "vitest";
import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  createIsolatedDatabasePath,
  isolatedChildEnv,
  lockSalesForTests,
  removeIsolatedDatabase,
} from "./helpers/isolatedDatabase.mjs";

lockSalesForTests();

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const livePaths = ["/var/data/buzzard.db", path.join(root, "server", "data", "buzzard.db")];

function fileStamp(filePath) {
  if (!fs.existsSync(filePath)) return "absent";
  const stat = fs.statSync(filePath);
  const hash = crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex");
  return `${stat.size}:${stat.mtimeMs}:${hash}`;
}

const liveAtStart = Object.fromEntries(livePaths.map((filePath) => [filePath, fileStamp(filePath)]));
const tempDb = createIsolatedDatabasePath("sw13");

const script = `
  global.fetch = () => { throw new Error("NETWORK"); };
  const http = require("http");
  const https = require("https");
  http.request = () => { throw new Error("NETWORK"); };
  https.request = () => { throw new Error("NETWORK"); };
  const cc = require(process.env.BUZZARD_CC_MODULE);
  const orch = require(process.env.BUZZARD_ORCH_MODULE);
  function wait() {
    return new Promise((resolve) => setTimeout(resolve, 30));
  }
  (async () => {
    const critical = cc.createAiTask({
      title: "critical shelf review",
      priority: "CRITICAL",
      permissionsRequired: ["products.read"],
      createdBy: "operator",
    });
    orch.enqueueTaskProcessing(critical.id);
    const blocked = cc.createAiTask({
      title: "capture payment",
      permissionsRequired: ["payments.capture"],
      createdBy: "operator",
    });
    const blockedResult = await orch.processTask(blocked.id);
    const local = cc.createAiTask({
      title: "count local skus",
      permissionsRequired: ["products.read"],
      createdBy: "operator",
    });
    const localResult = await orch.processTask(local.id);
    await wait();
    const criticalRow = cc.listAiTasks({ limit: 20 }).find((row) => row.id === critical.id);
    const approvals = cc.listApprovals("PENDING").filter((row) => row.taskId === critical.id);
    const escalation = cc.listEscalations("OPEN").find((row) => row.sourceId === blocked.id);
    let aiClose = "NO_CLOSE_FUNCTION";
    if (typeof cc.resolveEscalation === "function" || typeof cc.closeEscalation === "function") {
      aiClose = "CLOSE_FUNCTION_PRESENT";
    }
    console.log(JSON.stringify({
      sales: process.env.BUZZARD_SALES_ENABLED,
      provider: process.env.BUZZARD_AI_PROVIDER || "stub",
      aiAgent: cc.approvalActorType("ai_agent"),
      administrator: cc.approvalActorType("administrator"),
      criticalStatus: criticalRow && criticalRow.status,
      approvalCount: approvals.length,
      blockedStatus: blockedResult && blockedResult.status,
      escalationStatus: escalation && escalation.status,
      aiClose,
      localStatus: localResult && localResult.status,
      localSummary: localResult && localResult.result && localResult.result.summary,
    }));
  })().catch((error) => {
    console.error(error && error.stack || error);
    process.exit(1);
  });
`;

afterAll(() => {
  removeIsolatedDatabase(tempDb);
  for (const filePath of livePaths) {
    expect(fileStamp(filePath)).toBe(liveAtStart[filePath]);
  }
});

describe("SW-13 task loop and SW-15 escalation", () => {
  it("keeps a critical task for a human and records an open escalation", () => {
    const env = isolatedChildEnv(tempDb, {
      BUZZARD_CC_MODULE: path.join(root, "server", "lib", "controlCenter.js"),
      BUZZARD_ORCH_MODULE: path.join(root, "server", "lib", "aiOrchestrator.js"),
    });
    delete env.BUZZARD_AI_PROVIDER;
    const child = spawnSync(process.execPath, ["-e", script], { cwd: root, env, encoding: "utf8" });
    expect(child.status, child.stderr).toBe(0);
    const report = JSON.parse(child.stdout.trim().split("\n").pop());
    expect(report.sales).toBe("0");
    expect(report.provider).toBe("stub");
    expect(report.aiAgent).toBe("ai");
    expect(report.administrator).toBe("human");
    expect(report.criticalStatus).toBe("WAITING_APPROVAL");
    expect(report.approvalCount).toBeGreaterThan(0);
    expect(report.blockedStatus).toBe("FAILED");
    expect(report.escalationStatus).toBe("OPEN");
    expect(report.aiClose).toBe("NO_CLOSE_FUNCTION");
    expect(report.localStatus).toBe("COMPLETED");
    expect(report.localSummary).toBe("Stub provider — no external AI call");
  });
});
