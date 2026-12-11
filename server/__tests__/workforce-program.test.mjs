import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { createWorkforce } = require("../lib/workforce");
const { runProgram } = require("../lib/workforce/program");
const { selectProvider, tokenPlan, LICENSES } = require("../lib/workforce/translation/providers");
const { createLocalModelAdapter } = require("../lib/workforce/translation/localAdapter");
const { createApprovalCenter } = require("../lib/workforce/approvalCenter");
const { createCatalogWriter } = require("../lib/workforce/catalogWriter");
const { createQueue } = require("../lib/workforce/queue");

const root = path.resolve(import.meta.dirname, "../..");
const protectedFiles = [
  "lib/categories/translations/catalog-locale.json",
  "docs/software-completion/C-01-human-label-review.json",
];
const before = Object.fromEntries(protectedFiles.map((file) => [file, hash(file)]));

function hash(file) {
  const target = file.startsWith("/") ? file : path.join(root, file);
  return createHash("sha256").update(readFileSync(target)).digest("hex");
}

describe("workforce program", () => {
  it("selects OPUS first, M2M only for the holes, and no provider for Maltese", () => {
    expect(selectProvider("en")).toMatchObject({ provider: "opus-mt", role: "primary" });
    expect(selectProvider("eu")).toMatchObject({ provider: "opus-mt" });
    expect(selectProvider("lb")).toMatchObject({ provider: "opus-mt" });
    expect(selectProvider("ga")).toMatchObject({ provider: "m2m100-418M", role: "fallback" });
    expect(selectProvider("lv").provider).toBe("m2m100-418M");
    expect(selectProvider("sk").provider).toBe("m2m100-418M");
    expect(selectProvider("gl").provider).toBe("m2m100-418M");
    expect(selectProvider("sl").provider).toBe("m2m100-418M");
    expect(selectProvider("mt")).toMatchObject({ provider: null, code: "NO_QUALIFIED_PROVIDER" });
    expect(tokenPlan("opus-mt", "de", "en", "Ölfilter").sourcePrefix).toBe(">>en<<");
    expect(tokenPlan("m2m100-418M", "de", "ga", "Ölfilter").forcedBos).toBe("__ga__");
    expect(LICENSES["opus-mt"].commercialUse).toBe(true);
    expect(LICENSES["opus-mt"].attributionRequired).toBe(true);
    expect(LICENSES["m2m100-418M"].license).toBe("MIT");
    expect(LICENSES["opus-mt"].downloadApproved).toBe(false);
  });

  it("uses the same token plan in the Python process and still refuses a missing model", () => {
    const script = path.join(root, "server/lib/workforce/translation/local_mt.py");
    const probe = spawnSync("python3", ["-c", `
import importlib.util, json
spec = importlib.util.spec_from_file_location("local_mt", ${JSON.stringify(script)})
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)
print(json.dumps({
  "opus": mod.token_plan("opus-mt", "de", "en", "Ölfilter"),
  "m2m": mod.token_plan("m2m100-418M", "de", "ga", "Ölfilter"),
  "missing": mod.translate({"provider": "opus-mt", "text": "Ölfilter", "sourceLocale": "de", "targetLocale": "en", "modelDir": ""})
}))
`]);
    expect(probe.status).toBe(0);
    const parsed = JSON.parse(probe.stdout);
    expect(parsed.opus.sourcePrefix).toBe(">>en<<");
    expect(parsed.m2m.targetPrefix).toBe("__ga__");
    expect(parsed.missing).toMatchObject({ performed: false, code: "MODEL_NOT_INSTALLED", text: null });
  });

  it("passes the selected token plan to a test runner and does not invent the translation", () => {
    const seen = [];
    const adapter = createLocalModelAdapter({
      modelDirs: { "opus-mt": "/tmp/buzzard-opus-not-a-weight", "m2m100-418M": "/tmp/buzzard-m2m-not-a-weight" },
      runner(request) {
        seen.push(request);
        return { performed: false, code: "MODEL_NOT_INSTALLED", text: null };
      },
    });
    const result = adapter.translate({ text: "Ölfilter", sourceLocale: "de", targetLocale: "en" });
    expect(result.performed).toBe(false);
    expect(seen[0].sourcePrefix).toBe(">>en<<");
    expect(seen[0].provider).toBe("opus-mt");
    expect(adapter.weightsLoaded).toBe(false);
  });

  it("reloads a human decision from a file that is not the catalog", () => {
    const directory = mkdtempSync(path.join(tmpdir(), "buzzard-approval-"));
    const store = path.join(directory, "approvals.json");
    try {
      const first = createApprovalCenter({ storePath: store });
      const submitted = first.submit({ categoryId: "cat-99-01", locale: "en", nextText: "Oil filter" });
      first.decide({ id: "human_operator", kind: "human" }, {
        itemId: submitted.item.id,
        decision: "RED",
        note: "Kalıcı red kaydı.",
      });
      const second = createApprovalCenter({ storePath: store });
      expect(second.items[0].humanDecision).toBe("RED");
      expect(second.items[0].history[0].note).toBe("Kalıcı red kaydı.");
      expect(second.requestCatalogWrite(submitted.item.id).code).toBe("HUMAN_APPROVAL_REQUIRED");
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it("journals a test-catalog write and refuses a pending record", () => {
    const directory = mkdtempSync(path.join(tmpdir(), "buzzard-journal-"));
    const filePath = path.join(directory, "slots.json");
    try {
      const writer = createCatalogWriter({ filePath });
      const pending = writer.write({
        actor: { id: "human_operator", kind: "human" },
        approval: { id: "apr_wait", locale: "en", nextText: "Oil filter", humanDecision: "BEKLEMEDE" },
        sourceLocale: "de",
        targetLocale: "en",
        categoryId: "cat-99-01",
        categoryActive: true,
        text: "Oil filter",
      });
      expect(pending.code).toBe("HUMAN_APPROVAL_REQUIRED");
      const written = writer.write({
        actor: { id: "human_operator", kind: "human" },
        approval: { id: "apr_ok", locale: "en", nextText: "Oil filter", humanDecision: "ONAYLANDI" },
        sourceLocale: "de",
        targetLocale: "en",
        categoryId: "cat-99-01",
        categoryActive: true,
        text: "Oil filter",
      });
      expect(written.performed).toBe(true);
      const lines = readFileSync(`${filePath}.journal.jsonl`, "utf8").trim().split("\n").map((line) => JSON.parse(line));
      expect(lines.map((line) => line.code)).toEqual(["HUMAN_APPROVAL_REQUIRED", "TEST_CATALOG_WRITTEN"]);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it("keeps leased work inside the concurrency cap and recovers the rest", () => {
    const queue = createQueue({ maxConcurrent: 6 });
    for (let index = 0; index < 100; index += 1) queue.enqueue({ kind: "load", payload: { index } });
    const leased = [];
    for (let index = 0; index < 100; index += 1) {
      const result = queue.lease({ agentId: "worker", now: 1, ttlMs: 10 });
      if (result.ok) leased.push(result.task.id);
    }
    expect(leased).toHaveLength(6);
    expect(queue.runningCount()).toBe(6);
    expect(queue.recover(20).recovered).toBe(6);
    let finished = 0;
    while (finished < 100) {
      const result = queue.lease({ agentId: "worker", now: 100 + finished, ttlMs: 50 });
      expect(result.ok).toBe(true);
      expect(queue.runningCount()).toBeLessThanOrEqual(6);
      queue.complete("worker", result.task.id, { ok: true });
      finished += 1;
    }
    expect(queue.list({ state: "COMPLETED" })).toHaveLength(100);
  });

  it("runs the integrated program and records every team without a catalog or commerce start", () => {
    const directory = mkdtempSync(path.join(tmpdir(), "buzzard-program-"));
    const workforce = createWorkforce();
    try {
      const summary = runProgram(workforce, { catalogFile: path.join(directory, "test-catalog.json") });
      expect(summary.failed).toBe(0);
      expect(summary.open).toBe(0);
      expect(summary.weightsInstalled).toBe(false);
      expect(summary.productionCatalogArmed).toBe(false);
      expect(summary.commercialExecution).toBe("BLOCKED");
      expect(summary.teams.translation.done).toBeGreaterThan(0);
      expect(summary.teams.price.failed).toBe(0);
      const recordPath = path.join(directory, "program-status.json");
      const permanentReport = path.join(root, "server/lib/workforce/records/day-1.md");
      const permanentStatus = path.join(root, "server/lib/workforce/records/program-status.json");
      const reportBefore = hash(permanentReport);
      const statusBefore = hash(permanentStatus);
      const flushed = workforce.registry.flush(recordPath);
      expect(flushed.ok).toBe(true);
      const stored = JSON.parse(readFileSync(recordPath, "utf8"));
      expect(stored.summary.failed).toBe(0);
      expect(stored.summary.blockedGates).toBe(4);
      expect(stored.blocked.map((gate) => gate.status)).toEqual(["blocked", "blocked", "blocked", "blocked"]);
      expect(stored.entries.every((entry) => entry.status === "done")).toBe(true);
      const report = readFileSync(path.join(directory, "day-1.md"), "utf8");
      expect(report).toContain("Blokeli onay kapıları");
      expect(report).toContain("CATALOG_WRITE_NOT_ARMED");
      expect(hash(permanentReport)).toBe(reportBefore);
      expect(hash(permanentStatus)).toBe(statusBefore);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it("does not change the approved catalog or C-01 file", () => {
    for (const file of protectedFiles) expect(hash(file)).toBe(before[file]);
  });
});
