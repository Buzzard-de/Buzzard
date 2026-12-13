import { describe, it, expect } from "vitest";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

describe("human approval gates", () => {
  it("blocks AI self-approval, payment, supplier purchase, stock buy, and sales", () => {
    const dbFile = path.join(os.tmpdir(), `buzzard-approval-${process.pid}.sqlite`);
    fs.rmSync(dbFile, { force: true });
    const child = spawnSync(process.execPath, ["--input-type=commonjs", "-e", CHILD], {
      cwd: path.resolve("."),
      env: {
        ...process.env,
        BUZZARD_DB_PATH: dbFile,
        BUZZARD_SALES_ENABLED: "0",
        NEXT_PUBLIC_SALES_ENABLED: "0",
      },
      encoding: "utf8",
    });
    fs.rmSync(dbFile, { force: true });
    expect(child.status, `${child.stdout}\n${child.stderr}`).toBe(0);
    const line = child.stdout.trim().split("\n").pop();
    const body = JSON.parse(line);
    expect(body.ok).toBe(true);
    expect(body.approval).toBe("APPROVED");
    expect(body.taskStatus).not.toBe("COMPLETED");
    expect(body.salesEnabled).toBe(false);
    expect(body.purchased).toBe(false);
    expect(body.paymentBlocked).toBe(true);
    expect(body.supplierBlocked).toBe(true);
    expect(body.labelSent).toBe(false);
  });
});

const CHILD = `
const controlCenter = require("./server/lib/controlCenter");
const { TASK_PRIORITY, TASK_STATUS } = require("./server/core/constants");
const { assertCanProcessPayment, assertCanSubmitSupplierOrder } = require("./server/lib/commerce/commerceGuards");
const { requestStockBuy } = require("./server/lib/commerce/stockBuyGate");
const { purchaseLabel } = require("./server/lib/logistics/shippingConnectorRegistry");
const { canActivateSales, PRODUCTION_SAFETY_LOCK } = require("./server/lib/commerce/goLiveApproval");
const { isSalesEnabled } = require("./server/lib/salesMode");

if (String(process.env.BUZZARD_DB_PATH || "").startsWith("/var/data")) {
  throw new Error("refusing live database");
}

const task = controlCenter.createAiTask({
  title: "A-group approval probe",
  priority: TASK_PRIORITY.CRITICAL,
  payload: { requiresApproval: true },
  createdBy: "human-audit",
});
const approval = controlCenter.createApproval({
  taskId: task.id,
  resourceType: "ai_task",
  resourceId: task.id,
  reason: "critical",
  riskLevel: "HIGH",
});
if (approval.status !== "PENDING") throw new Error("expected PENDING, got " + approval.status);

let aiMoved = false;
try {
  controlCenter.updateTaskStatus(task.id, TASK_STATUS.COMPLETED, { actorType: "ai_employee" });
  aiMoved = true;
} catch (error) {
  if (error.code !== "APPROVAL_REQUIRED") throw error;
}
if (aiMoved) throw new Error("AI changed a waiting task");

let selfApproved = false;
try {
  controlCenter.decideApproval(approval.id, "approve", "ai-worker", { actorType: "ai_employee" });
  selfApproved = true;
} catch (error) {
  if (error.code !== "AI_SELF_APPROVAL_DENIED") throw error;
}
if (selfApproved) throw new Error("AI approved its own task");

const pending = controlCenter.listApprovals("PENDING").find((row) => row.id === approval.id);
if (!pending || pending.status !== "PENDING") throw new Error("approval record changed");

const human = controlCenter.decideApproval(approval.id, "approve", "operator@buzzard.test");
if (human.status !== "APPROVED" || human.decidedBy !== "operator@buzzard.test") {
  throw new Error("human decision was not recorded");
}
const after = controlCenter.listAiTasks({}).find((row) => row.id === task.id);
if (!after || after.status === TASK_STATUS.COMPLETED) throw new Error("approval completed the task");

const payment = assertCanProcessPayment();
const supplier = assertCanSubmitSupplierOrder();
const stock = requestStockBuy({ humanApproved: true });
const label = purchaseLabel({ carrierId: "dhl", salesEnabled: false });
const sales = canActivateSales();
if (!payment || payment.blocked !== true) throw new Error("payment was not blocked");
if (!supplier || supplier.blocked !== true) throw new Error("supplier order was not blocked");
if (stock.result.purchased !== false) throw new Error("stock was purchased");
if (label.requestSent !== false || label.live !== false) throw new Error("label request left the process");
if (sales.allowed !== false || PRODUCTION_SAFETY_LOCK !== true) throw new Error("sales activation opened");
if (isSalesEnabled() || process.env.BUZZARD_SALES_ENABLED !== "0") throw new Error("sales lock changed");

console.log(JSON.stringify({
  ok: true,
  approval: human.status,
  taskStatus: after.status,
  salesEnabled: isSalesEnabled(),
  purchased: stock.result.purchased,
  paymentBlocked: payment.blocked,
  supplierBlocked: supplier.blocked,
  labelSent: label.requestSent,
}));
`;
