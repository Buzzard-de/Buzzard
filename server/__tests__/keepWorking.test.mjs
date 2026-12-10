import { mkdtempSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { createWorkforce } = require("../lib/workforce");
const { findRunnableRecords } = require("../lib/workforce/translation/continuous");
const { continuousRollout } = require("../lib/workforce/runtime/cutoverPlan");
const { LIVE_HOME } = require("../lib/workforce/runtime/autonomyBridge");

const root = path.resolve(import.meta.dirname, "../..");
const catalogPath = path.join(root, "lib/categories/translations/catalog-locale.json");

describe("continuous army work", () => {
  it("keeps the other armies and the translation lane moving when one army fails", () => {
    const workforce = createWorkforce({ maxConcurrent: 6 });
    const defined = workforce.factory.definedCount();
    workforce.queue.enqueue({
      id: "dep-stock",
      kind: "note",
      department: "stock",
      assignee: "stock_profile",
      dependsOn: ["missing-parent"],
      idempotencyKey: "dep-stock",
    });
    const reportFile = path.join(mkdtempSync(path.join(tmpdir(), "buzzard-progress-")), "progress.json");
    const first = workforce.continuous({
      root,
      waveCap: 8,
      reportPath: reportFile,
      armyInput: { failArmy: "finance" },
      records: [{ id: "oil-filter", category: "textile", slots: { el: { text: "Premium" } } }],
    });
    const second = workforce.continuous({
      root,
      waveCap: 8,
      armyInput: { failArmy: "finance" },
      records: [{ id: "oil-filter", category: "textile", slots: { el: { text: "Premium" } } }],
    });
    expect(first.ok).toBe(true);
    expect(first.catalogWrite).toBe(false);
    expect(first.commercialStarted).toBe(false);
    expect(first.processTouched).toBe(false);
    expect(first.invented).toBe(false);
    expect(first.running).toBe(0);
    expect(first.translation.translationComplete).toBe(false);
    expect(first.translation.counts.approvedTranslations).toBe(0);
    expect(first.armies.peakConcurrent).toBeLessThanOrEqual(4);
    expect(first.armies.waiting.some((row) => row.army === "finance")).toBe(true);
    expect(first.armies.waiting.some((row) => row.army === "stock")).toBe(false);
    expect(first.routed).toBe(1);
    expect(workforce.queue.messages.some((message) => message.to === "category" && message.body.catalogWrite === false)).toBe(true);
    expect(workforce.queue.get("dep-stock").state).toBe("QUEUED");
    expect(first.byStatus.ASSIGNED).toBeGreaterThan(0);
    expect(first.blockedCommercial.every((row) => row.status === "BLOCKED" && row.runnable === false)).toBe(true);
    expect(workforce.queue.list().some((task) => task.result && task.result.code === "REAL_ORDER")).toBe(false);
    expect(workforce.factory.definedCount()).toBe(defined);
    expect(second.translation.ingested.created).toBe(0);
    expect(second.routed).toBe(0);
    expect(second.invented).toBe(false);
    const saved = JSON.parse(readFileSync(reportFile, "utf8"));
    expect(saved.liveReadinessPercent).toBe(0);
    expect(saved.translationComplete).toBe(false);
    expect(workforce.continuous({ reportPath: path.join(LIVE_HOME, "progress.json") }).code).toBe("LIVE_HOME_LOCKED");
    expect(existsSync(path.join(LIVE_HOME, "progress.json"))).toBe(false);
  });

  it("finds the real wrong-script slots and does not invent work when the scan is empty", () => {
    const tree = JSON.parse(readFileSync(catalogPath, "utf8"));
    const found = findRunnableRecords(tree, 8);
    expect(found.invented).toBe(false);
    expect(found.catalogWrite).toBe(false);
    expect(found.records.map((record) => record.id).sort()).toEqual([
      "textile.cat-01-06-02",
      "textile.cat-01-07-02",
      "textile.cat-01-08-02",
      "textile.cat-01-09-02",
    ]);
    expect(found.approvalOnly).toBeGreaterThan(1000);
    const workforce = createWorkforce({ maxConcurrent: 6 });
    const idle = workforce.continuous({ root, records: [] });
    const again = workforce.continuous({ root, records: [] });
    expect(idle.invented).toBe(false);
    expect(again.translation.ingested.created).toBe(0);
    expect(again.discovered).toBe(0);
    expect(again.code).toBe("IDLE_SCANNED");
    const rollout = continuousRollout();
    expect(rollout).toMatchObject({ applied: false, processTouched: false, signal: false, restart: false });
  });

  it("refuses to mark an unverified translation complete", () => {
    const workforce = createWorkforce({ maxConcurrent: 6 });
    const queued = workforce.queue.enqueue({
      id: "meaning-check",
      department: "translation",
      assignee: "translator_1",
      idempotencyKey: "meaning-check",
    });
    const leased = workforce.queue.lease({ agentId: "translator_1", taskId: queued.task.id });
    const refused = workforce.queue.complete("translator_1", leased.task.id, { translationComplete: true, verified: false, approved: true });
    expect(refused).toMatchObject({ ok: false, code: "UNVERIFIED" });
    expect(workforce.queue.get("meaning-check").state).toBe("LEASED");
    const parked = workforce.queue.park("translator_1", leased.task.id, "WAITING_APPROVAL", "MODEL_NOT_INSTALLED");
    expect(parked.ok).toBe(true);
    expect(parked.task.state).toBe("WAITING_APPROVAL");
    expect(parked.task.progress).toBe(0);
    expect(parked.task.result.approved).toBe(false);
  });
});
