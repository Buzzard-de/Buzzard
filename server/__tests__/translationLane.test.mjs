import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { createWorkforce } = require("../lib/workforce");
const { createTranslationLane, censusLocaleFile } = require("../lib/workforce/translation/continuous");

const catalogPath = path.resolve(import.meta.dirname, "../../lib/categories/translations/catalog-locale.json");
const german = "Ölfilter für Motoren";

function fixture() {
  return [{
    id: "oil-filter",
    category: "automotive",
    slots: {
      de: { text: german, status: "ONAYLANDI" },
      tr: { text: german },
      el: { text: "Filter" },
      ar: { text: "Φίλτρο" },
      en: { text: "" },
    },
  }];
}

describe("translation lane", () => {
  it("keeps working after one agent fails and does not approve meaning", () => {
    const workforce = createWorkforce({ maxConcurrent: 6 });
    const before = workforce.factory.definedCount();
    const lane = createTranslationLane({
      queue: workforce.queue,
      factory: workforce.factory,
      handlers: {
        translator() {
          throw new Error("translator down");
        },
      },
    });
    const first = lane.run(fixture());
    const second = lane.run(fixture());
    expect(first.ok).toBe(true);
    expect(first.code).toBe("MEANING_HELD");
    expect(first.translationComplete).toBe(false);
    expect(first.catalogWrite).toBe(false);
    expect(first.counts.approvedTranslations).toBe(0);
    expect(first.counts.hold).toBe(4);
    expect(first.counts.waveCap).toBe(4);
    expect(first.counts.agentsCreated).toBe(0);
    expect(first.errors.some((error) => error.stage === "translator" && error.code === "AGENT_ERROR")).toBe(true);
    expect(first.counts.completedAudits).toBeGreaterThan(0);
    expect(first.counts.failed).toBeGreaterThan(0);
    expect(workforce.factory.definedCount()).toBe(before);
    expect(second.ingested.created).toBe(0);
    expect(second.ingested.duplicates).toBeGreaterThan(0);
    expect(second.ingested.skippedApproved).toBe(1);
    const grammar = workforce.factory.list().find((agent) => agent.id === "grammar_1");
    const meaning = workforce.factory.list().find((agent) => agent.id === "meaning_1");
    expect(grammar.performance.completed).toBeGreaterThan(0);
    expect(meaning.performance.completed).toBe(0);
    expect(lane.reviewQueues.hold.every((item) => item.status === "MODEL_NOT_INSTALLED" && item.approved === false)).toBe(true);
  });

  it("resumes only leased translation work and leaves another department leased", () => {
    const workforce = createWorkforce({ maxConcurrent: 6 });
    const lane = createTranslationLane({ queue: workforce.queue, factory: workforce.factory });
    lane.ingest(fixture());
    const leased = workforce.queue.lease({ agentId: "translator_1" });
    expect(leased.ok).toBe(true);
    workforce.queue.enqueue({
      id: "stock-hold",
      kind: "stock",
      department: "stock",
      assignee: "stock_profile",
      idempotencyKey: "stock-hold",
    });
    const stock = workforce.queue.lease({ agentId: "stock_profile" });
    expect(stock.ok).toBe(true);
    const recovered = lane.resume();
    expect(recovered.recovered).toBe(1);
    expect(workforce.queue.get(leased.task.id).state).toBe("QUEUED");
    expect(workforce.queue.get("stock-hold").state).toBe("LEASED");
    const drained = lane.run([]);
    expect(drained.translationComplete).toBe(false);
    expect(drained.counts.queued).toBe(0);
    expect(drained.counts.leased).toBe(0);
    expect(workforce.queue.get("stock-hold").state).toBe("LEASED");
    expect(drained.counts.approvedTranslations).toBe(0);
  });

  it("counts category slots from the catalog file without writing it", () => {
    const before = createHash("sha256").update(readFileSync(catalogPath)).digest("hex");
    const census = censusLocaleFile(catalogPath);
    const after = createHash("sha256").update(readFileSync(catalogPath)).digest("hex");
    expect(after).toBe(before);
    expect(census.catalogWrite).toBe(false);
    expect(census.slots).toBeGreaterThan(1000);
    expect(census.approved + census.missing + census.wrongLanguage + census.meaningUnverified).toBe(census.slots);
    expect(census.translationComplete).toBe(false);
    expect(census.percent).toBe(Number(((census.approved / census.slots) * 100).toFixed(1)));
    expect(census.meaningWaiting).toBe(census.slots - census.approved);
  });
});
