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
const tempDb = createIsolatedDatabasePath("sw12");

const script = `
  const cc = require(process.env.BUZZARD_CC_MODULE);
  function denied(run) {
    try {
      run();
      return null;
    } catch (error) {
      return error.code || error.message;
    }
  }
  const task = cc.createAiTask({ title: "local shelf count", createdBy: "operator" });
  const approval = cc.createApproval({
    taskId: task.id,
    resourceType: "ai_task",
    resourceId: task.id,
    reason: "review before any write",
    riskLevel: "HIGH",
  });
  const waiting = cc.listAiTasks({ limit: 20 }).find((row) => row.id === task.id);
  const aiDecision = denied(() => cc.decideApproval(approval.id, "approve", "ai-worker", { actorType: "ai" }));
  const missingHuman = denied(() => cc.decideApproval(approval.id, "approve", "", { actorType: "human" }));
  const stillPending = cc.listApprovals("PENDING").some((row) => row.id === approval.id);
  const aiComplete = denied(() => cc.updateTaskStatus(task.id, "COMPLETED", { actorType: "ai" }));
  const human = cc.decideApproval(approval.id, "approve", "operator", { actorType: "human" });
  const escalation = cc.createEscalation({
    sourceType: "ai_task",
    sourceId: task.id,
    title: "shipment has no tracking",
    message: "hold for a person",
    riskLevel: "HIGH",
  });
  const open = cc.listEscalations("OPEN").some((row) => row.id === escalation.id);
  console.log(JSON.stringify({
    sales: process.env.BUZZARD_SALES_ENABLED,
    taskStatus: task.status,
    waitingStatus: waiting && waiting.status,
    approvalStatus: approval.status,
    aiDecision,
    missingHuman,
    stillPending,
    aiComplete,
    humanStatus: human.status,
    humanDecidedBy: human.decidedBy,
    escalationStatus: escalation.status,
    open,
  }));
`;

afterAll(() => {
  removeIsolatedDatabase(tempDb);
  for (const filePath of livePaths) {
    expect(fileStamp(filePath)).toBe(liveAtStart[filePath]);
  }
});

describe("SW-12 approval gate", () => {
  it("keeps a local task in the human queue and refuses an AI decision", () => {
    const env = isolatedChildEnv(tempDb, {
      BUZZARD_CC_MODULE: path.join(root, "server", "lib", "controlCenter.js"),
    });
    const child = spawnSync(process.execPath, ["-e", script], { cwd: root, env, encoding: "utf8" });
    expect(child.status).toBe(0);
    const report = JSON.parse(child.stdout.trim().split("\n").pop());
    expect(report.sales).toBe("0");
    expect(report.taskStatus).toBe("PENDING");
    expect(report.waitingStatus).toBe("WAITING_APPROVAL");
    expect(report.approvalStatus).toBe("PENDING");
    expect(report.aiDecision).toBe("AI_SELF_APPROVAL_DENIED");
    expect(report.missingHuman).toBe("HUMAN_APPROVER_REQUIRED");
    expect(report.stillPending).toBe(true);
    expect(report.aiComplete).toBe("APPROVAL_REQUIRED");
    expect(report.humanStatus).toBe("APPROVED");
    expect(report.humanDecidedBy).toBe("operator");
    expect(report.escalationStatus).toBe("OPEN");
    expect(report.open).toBe(true);
  });
});
