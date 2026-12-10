import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { createWorkforce } = require("../lib/workforce");
const { createPipeline } = require("../lib/workforce/pipeline");
const { REAL_CATALOG } = require("../lib/workforce/catalogWriter");
const { programDay, writeDayRecord, DAY_MS } = require("../lib/workforce/runtime/dayRecord");
const { staleAction } = require("../lib/workforce/runtime/watchdog");

const root = path.resolve(import.meta.dirname, "../..");
const protectedFiles = [
  "lib/categories/translations/catalog-locale.json",
  "docs/software-completion/C-01-human-label-review.json",
];
const before = Object.fromEntries(protectedFiles.map((file) => [file, hash(file)]));

function hash(relative) {
  return createHash("sha256").update(readFileSync(path.join(root, relative))).digest("hex");
}

function pipelineFor(storePath) {
  const workforce = createWorkforce();
  return {
    workforce,
    pipeline: createPipeline({
      departments: workforce.departments,
      security: workforce.security,
      approval: workforce.approval,
      storePath,
    }),
  };
}

const input = {
  dossierId: "dos-1",
  categoryId: "cat-05-02",
  sourceText: "Ölfilter",
  sku: "OF-1",
  currency: "EUR",
  cost: 10,
  marginPercent: 20,
  onHand: 2,
  reorderPoint: 5,
};

describe("department pipeline", () => {
  it("links category through customs and keeps a second call from opening another approval", () => {
    const home = mkdtempSync(path.join(tmpdir(), "buzzard-pipeline-"));
    try {
      const { workforce, pipeline } = pipelineFor(path.join(home, "dossiers.json"));
      const first = pipeline.build(workforce.human, input);
      expect(first.ok).toBe(true);
      expect(first.dossier.catalogWrite).toBe(false);
      expect(first.dossier.commercialStarted).toBe(false);
      expect(first.dossier.purchaseStarted).toBe(false);
      expect(first.dossier.steps.map((step) => step.code)).toEqual([
        "CATEGORY_CLASSIFIED",
        "PRODUCT_DRAFT_READY",
        "SEO_DRAFT_READY",
        "PRICE_PROPOSAL_READY",
        "STOCK_SUGGESTION_READY",
        "CUSTOMS_HINT_READY",
      ]);
      expect(first.dossier.proposals.product.title).toBe("Ölfilter");
      expect(first.dossier.proposals.price.amount).toBe(12);
      expect(first.dossier.proposals.price.charged).toBe(false);
      expect(first.dossier.proposals.stock.purchaseStarted).toBe(false);
      expect(first.dossier.proposals.customs.hint).toBe("8421");
      expect(first.dossier.proposals.customs.filed).toBe(false);
      const second = pipeline.build(workforce.human, input);
      expect(second.duplicate).toBe(true);
      expect(second.dossier.approvalId).toBe(first.dossier.approvalId);
      expect(workforce.approval.list().filter((item) => item.origin === "PIPELINE")).toHaveLength(1);
      const decided = workforce.approval.decide(workforce.human, {
        itemId: first.dossier.approvalId,
        decision: "ONAYLANDI",
        note: "Pipeline test. Catalog stays closed.",
      });
      expect(decided.ok).toBe(true);
      expect(workforce.approval.requestCatalogWrite(first.dossier.approvalId).code).toBe("CATALOG_WRITE_NOT_ARMED");
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });

  it("stops a commercial sentence before any department runs", () => {
    const { workforce, pipeline } = pipelineFor(null);
    const blocked = pipeline.build(workforce.human, { ...input, sourceText: "place purchase order" });
    expect(blocked).toMatchObject({ ok: false, code: "COMMERCIAL_BLOCKED", commercialStarted: false, catalogWrite: false });
    expect(blocked.steps).toEqual([]);
  });

  it("refuses to store a dossier on the production catalog path", () => {
    const workforce = createWorkforce();
    const pipeline = createPipeline({
      departments: workforce.departments,
      security: workforce.security,
      approval: workforce.approval,
      storePath: REAL_CATALOG,
    });
    const result = pipeline.build(workforce.human, input);
    expect(result.code).toBe("CATALOG_WRITE_NOT_ARMED");
    expect(result.catalogWrite).toBe(false);
  });

  it("counts the program day and writes a status without repeating completions", () => {
    const start = Date.parse("2026-12-07T19:58:00.000Z");
    expect(programDay(start + 11 * 60 * 60 * 1000, "2026-12-07T19:58:00.000Z")).toBe(1);
    expect(programDay(start + DAY_MS, "2026-12-07T19:58:00.000Z")).toBe(2);
    const home = mkdtempSync(path.join(tmpdir(), "buzzard-day-"));
    try {
      const written = writeDayRecord({
        home,
        fileName: "status.md",
        now: start + 11 * 60 * 60 * 1000,
        clock: { startedAt: "2026-12-07T19:58:00.000Z", deadlineAt: "2026-12-15T19:58:00.000Z" },
        journalText: `${JSON.stringify({ event: "TASK_COMPLETED", planId: "d8-category" })}\n${JSON.stringify({ event: "TASK_COMPLETED", planId: "d8-category" })}\n`,
        service: { pid: 1, runnerPid: 2, crashes: 2 },
      });
      expect(written.day).toBe(1);
      const text = readFileSync(written.path, "utf8");
      expect(text).toContain("Program günü 1");
      expect(text).toContain("Tekrarlanan tamamlanma: 1");
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });

  it("gives a living runner one grace interval after a stale heartbeat", () => {
    const fresh = staleAction({ heartAt: 1000, now: 1500, staleMs: 1000, graceMs: 1000, staleSince: null, pidAlive: true });
    expect(fresh).toMatchObject({ kill: false, reason: "FRESH" });
    const grace = staleAction({ heartAt: 1000, now: 2500, staleMs: 1000, graceMs: 1000, staleSince: null, pidAlive: true });
    expect(grace).toMatchObject({ kill: false, reason: "GRACE", staleSince: 2500 });
    const stop = staleAction({ heartAt: 1000, now: 3600, staleMs: 1000, graceMs: 1000, staleSince: 2500, pidAlive: true });
    expect(stop).toMatchObject({ kill: false, action: "REQUEST_STOP", reason: "STALE" });
    const last = staleAction({ heartAt: 1000, now: 5000, staleMs: 1000, graceMs: 1000, lastResortMs: 1000, staleSince: 2500, stopRequestedAt: 3600, pidAlive: true });
    expect(last).toMatchObject({ kill: true, action: "LAST_RESORT", reason: "LAST_RESORT" });
    const dead = staleAction({ heartAt: 1000, now: 1100, staleMs: 1000, graceMs: 1000, staleSince: null, pidAlive: false });
    expect(dead).toMatchObject({ kill: true, reason: "PID_DEAD" });
  });

  it("does not change the approved catalog or C-01 file", () => {
    for (const file of protectedFiles) expect(hash(file)).toBe(before[file]);
  });
});
