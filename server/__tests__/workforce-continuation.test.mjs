import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { createWorkforce } = require("../lib/workforce");
const { createQueue } = require("../lib/workforce/queue");
const { REAL_CATALOG } = require("../lib/workforce/catalogWriter");

const root = path.resolve(import.meta.dirname, "../..");
const protectedFiles = [
  "lib/categories/translations/catalog-locale.json",
  "docs/software-completion/C-01-human-label-review.json",
];
const before = Object.fromEntries(protectedFiles.map((file) => [file, hash(file)]));

function hash(relative) {
  return createHash("sha256").update(readFileSync(path.join(root, relative))).digest("hex");
}

describe("workforce continuation", () => {
  it("restores a leased task after the process state is gone", () => {
    const directory = mkdtempSync(path.join(tmpdir(), "buzzard-queue-"));
    const store = path.join(directory, "queue.json");
    try {
      const first = createQueue({ maxConcurrent: 6, storePath: store });
      const queued = first.enqueue({ kind: "category", idempotencyKey: "same-job", payload: { n: 1 } });
      const leased = first.lease({ agentId: "worker", now: 10, ttlMs: 5 });
      expect(leased.task.id).toBe(queued.task.id);
      const restored = createQueue({ maxConcurrent: 6, storePath: store });
      expect(restored.get(queued.task.id).state).toBe("LEASED");
      expect(restored.enqueue({ kind: "category", idempotencyKey: "same-job" }).duplicate).toBe(true);
      expect(restored.recover(20).recovered).toBe(1);
      const again = restored.lease({ agentId: "worker", now: 30, ttlMs: 50 });
      expect(again.task.id).toBe(queued.task.id);
      expect(restored.complete("worker", again.task.id, { ok: true }).ok).toBe(true);
      const third = createQueue({ maxConcurrent: 6, storePath: store });
      expect(third.get(queued.task.id).state).toBe("COMPLETED");
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it("reopens the workforce queue from its store", () => {
    const directory = mkdtempSync(path.join(tmpdir(), "buzzard-workforce-queue-"));
    const store = path.join(directory, "queue.json");
    try {
      const first = createWorkforce({ queueStore: store });
      const submitted = first.command.submit(first.human, {
        department: "stock",
        payload: { onHand: 1, reorderPoint: 4 },
      });
      const second = createWorkforce({ queueStore: store });
      expect(second.queue.get(submitted.task.id).state).toBe("QUEUED");
      expect(second.queue.get(submitted.task.id).department).toBe("stock");
      expect(second.queue.runningCount()).toBeLessThanOrEqual(second.queue.maxConcurrent);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it("refuses to store the queue on the production catalog path", () => {
    const queue = createQueue({ storePath: REAL_CATALOG });
    expect(queue.persistence.code).toBe("CATALOG_WRITE_NOT_ARMED");
    expect(queue.enqueue({ kind: "memory" }).ok).toBe(true);
  });

  it("checks locale rules and keeps weak languages from an automatic pass", () => {
    const workforce = createWorkforce();
    expect(workforce.languages.get("de").rulesState).toBe("RULES_ACTIVE");
    const irish = workforce.languages.inspect("ga", { text: "Scagaire" });
    expect(irish).toMatchObject({ autoPass: false, weak: true, code: "WEAK_LOCALE_NO_AUTO_PASS" });
    const greek = workforce.languages.inspect("el", { text: "Φίλτρο" });
    expect(greek.code).toBe("LOCALE_CHECK_PASSED");
    const wrongScript = workforce.languages.inspect("el", { text: "Filter" });
    expect(wrongScript.code).toBe("LOCALE_CHECK_FAILED");
    expect(workforce.languages.inspect("en", { text: "Oil", region: "es-MX" }).code).toBe("REGION_MISMATCH");
    const mexico = workforce.languages.inspect("es", { text: "vosotros venís", region: "es-MX" });
    expect(mexico.passed).toBe(false);
    expect(mexico.autoPass).toBe(false);
  });

  it("uses a published glossary inside a proposal and does not write the catalog", () => {
    const workforce = createWorkforce();
    const agent = { id: "translator_1", kind: "agent" };
    const draft = workforce.memory.write(agent, { scope: "translation.glossary", key: "en", value: ["Oil"] });
    expect(workforce.memory.publish(workforce.human, draft.entry.id).ok).toBe(true);
    const corrected = workforce.command.propose(agent, {
      locale: "en",
      sourceText: "Ölfilter",
      categoryId: "cat-99-01",
      categoryTerms: ["filter"],
      useGlossary: true,
      candidate: { performed: true, text: "Engine filter" },
      backTranslation: { performed: true, text: "Ölfilter", provider: "opus-mt" },
    });
    expect(corrected.quality.status).toBe("CORRECTION_REQUIRED");
    expect(corrected.catalogWrite).toBe(false);
    expect(corrected.approval.humanDecision).toBeNull();
    expect(workforce.command.propose({ id: "price_profile", kind: "agent" }, {
      locale: "en",
      candidate: { performed: true, text: "Oil" },
    }).code).toBe("PERMISSION_DENIED");
  });

  it("stops a task after three failed attempts and records the failure", () => {
    const workforce = createWorkforce();
    const submitted = workforce.command.submit(workforce.human, {
      department: "translation",
      payload: { text: "Ölfilter", sourceLocale: "de", targetLocale: "en" },
    });
    const agent = workforce.factory.pick("translation");
    let last = null;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      last = workforce.command.work(agent);
      expect(last.result.code).toBe("MODEL_NOT_INSTALLED");
    }
    expect(last.task.state).toBe("FAILED");
    expect(last.attempts).toBe(3);
    const fourth = workforce.command.work(agent);
    expect(fourth.code).toBe("EMPTY");
    const failed = workforce.registry.entries.filter((entry) => entry.status === "failed");
    expect(failed).toHaveLength(1);
    expect(failed[0].task).toBe(`attempts-exhausted:${submitted.task.id}`);
  });

  it("does not change the approved catalog or C-01 file", () => {
    for (const file of protectedFiles) expect(hash(file)).toBe(before[file]);
  });
});
