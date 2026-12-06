import { describe, expect, it } from "vitest";
import fs from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { runLocalRehearsal } = require("../lib/commerce/productionRehearsalGate.js");

describe("local production rehearsal", () => {
  it("runs the isolated checklist, queue, approval, and backup without a production run", () => {
    const directory = "/tmp/buzzard-test-sqlite/rehearsal";
    fs.rmSync(directory, { recursive: true, force: true });
    const result = runLocalRehearsal({ directory });
    expect(result).toMatchObject({
      ok: true,
      code: "local_rehearsal_not_production",
      productionRun: false,
      live: false,
      networkAttempted: false,
      duplicate: true,
      childWaited: true,
      acceptanceRequired: true,
      parentCompleted: true,
      timeoutRecovered: true,
      fragileState: "DEAD_LETTER",
      approvalBlocked: true,
      workerApproval: "PERMISSION_DENIED",
      humanApproved: true,
      released: true,
      salesEnabled: false,
    });
    expect(result.checklist.salesLocked).toBe(true);
    expect(result.checklist.egressDenied).toBe(true);
    expect(result.checklist.humanApprovalRequired).toBe(true);
    expect(result.healthAfter.deadLetter).toBe(1);
    expect(result.healthAfter.completed).toBe(1);
    expect(result.backup.ok).toBe(true);
    expect(result.backup.integrity).toBe("ok");
    expect(result.restored.ok).toBe(true);
    expect(result.restored.tasks).toBe(4);
    expect(result.restored.auditEvents).toBeGreaterThan(0);
    expect(result.rollbackPlan).toContain("leave ports 3000 and 3001 untouched");
  });
});
