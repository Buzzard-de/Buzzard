import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { reviewTranslation } = require("../lib/workforce/translation/authority");
const { createLocalModelAdapter } = require("../lib/workforce/translation/localAdapter");
const { planGaps } = require("../lib/workforce/autonomy/scanner");
const { backupHome, restoreHome } = require("../lib/workforce/runtime/rollback");
const { LIVE_HOME } = require("../lib/workforce/runtime/autonomyBridge");
const { staleAction } = require("../lib/workforce/runtime/watchdog");
const { REAL_CATALOG } = require("../lib/workforce/catalogWriter");

const root = path.resolve(import.meta.dirname, "../..");
const protectedFiles = [
  "lib/categories/translations/catalog-locale.json",
  "docs/software-completion/C-01-human-label-review.json",
  "docs/software-completion/C-01-closeout.md",
  "docs/software-completion/C-01-open-approval-list.md",
  "docs/software-completion/C-01-final-human-approval.md",
  "docs/software-completion/C-01-human-decision-table.md",
];
const before = Object.fromEntries(protectedFiles.map((file) => [file, hash(file)]));

function hash(relative) {
  return createHash("sha256").update(readFileSync(path.join(root, relative))).digest("hex");
}

function reviews() {
  return [
    { role: "grammar", agentId: "grammar_1", verdict: "PASS" },
    { role: "meaning", agentId: "meaning_1", verdict: "PASS" },
    { role: "category", agentId: "category_1", verdict: "PASS" },
    { role: "terminology", agentId: "terms_1", verdict: "PASS" },
    { role: "regional", agentId: "region_1", verdict: "PASS" },
    { role: "quality", agentId: "quality_1", verdict: "PASS" },
  ];
}

describe("translation authority and isolated recovery", () => {
  it("approves a passing chain without a human prompt or a catalog write", () => {
    const decision = reviewTranslation({
      producerId: "translator_1",
      locale: "en",
      candidate: { performed: true, text: "Oil filter", code: "TRANSLATION_PROPOSED" },
      reviews: reviews(),
      now: "2026-12-08T15:40:00.000Z",
    });
    expect(decision).toMatchObject({
      decision: "ONAYLANDI",
      approvalSource: "QUALITY_AUTHORITY",
      humanDecision: null,
      autoApproved: true,
      catalogWrite: false,
    });
  });

  it("refuses a producer self-approval, a weak locale, and a missing model", () => {
    const own = reviews();
    own[5] = { role: "quality", agentId: "translator_1", verdict: "PASS" };
    expect(reviewTranslation({
      producerId: "translator_1",
      locale: "en",
      candidate: { performed: true, text: "Oil filter" },
      reviews: own,
    }).code).toBe("SELF_REVIEW_FORBIDDEN");

    expect(reviewTranslation({
      producerId: "translator_1",
      locale: "ga",
      candidate: { performed: true, text: "Scagaire ola" },
      reviews: reviews(),
    }).code).toBe("WEAK_LOCALE_NO_AUTO_PASS");

    const missing = createLocalModelAdapter({ runner() { throw new Error("must not run"); } });
    const model = missing.translate({ text: "Ölfilter", sourceLocale: "de", targetLocale: "en" });
    expect(model.code).toBe("MODEL_NOT_INSTALLED");
    expect(reviewTranslation({
      producerId: "translator_1",
      locale: "en",
      candidate: model,
      reviews: reviews(),
    }).decision).toBeNull();
  });

  it("stops a failing translation after three attempts and keeps other work moving", () => {
    const failing = reviews();
    failing[0] = { role: "grammar", agentId: "grammar_1", verdict: "CORRECTION_REQUIRED" };
    const input = {
      producerId: "translator_1",
      locale: "en",
      candidate: { performed: true, text: "Oil filter" },
      reviews: failing,
    };
    expect(reviewTranslation({ ...input, attempts: 0 }).stopped).not.toBe(true);
    expect(reviewTranslation({ ...input, attempts: 1 }).stopped).not.toBe(true);
    const stopped = reviewTranslation({ ...input, attempts: 2 });
    expect(stopped).toMatchObject({ status: "EXPERT_REVIEW", code: "ATTEMPTS_EXHAUSTED", stopped: true, autoApproved: false });
    const other = reviewTranslation({
      producerId: "translator_1",
      locale: "fr",
      candidate: { performed: true, text: "Filtre a huile" },
      reviews: reviews(),
    });
    expect(other.decision).toBe("ONAYLANDI");
  });

  it("copies task acceptance fields and restores an isolated queue", () => {
    const planned = planGaps([
      {
        id: "gap-seo",
        title: "SEO kaydı",
        priority: 4,
        acceptance: "Taslak kayıt oluşur",
        testPlan: "unit:side-effect",
        risk: "low",
        owner: "seo",
      },
    ], () => false);
    expect(planned.created[0]).toMatchObject({
      id: "gap-seo",
      acceptance: "Taslak kayıt oluşur",
      owner: "seo",
    });

    const home = mkdtempSync(path.join(tmpdir(), "buzzard-rollback-"));
    try {
      writeFileSync(path.join(home, "queue.json"), "{\"tasks\":[\"t1\"]}\n");
      expect(backupHome(home).ok).toBe(true);
      writeFileSync(path.join(home, "queue.json"), "{\"tasks\":[]}\n");
      expect(restoreHome(home).restored).toContain("queue.json");
      expect(readFileSync(path.join(home, "queue.json"), "utf8")).toContain("t1");
      expect(backupHome(LIVE_HOME).code).toBe("LIVE_HOME_LOCKED");
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });

  it("does not kill a living runner on the first stale heartbeat", () => {
    const grace = staleAction({ heartAt: 0, now: 5000, staleMs: 1000, graceMs: 1000, staleSince: null, pidAlive: true });
    expect(grace).toMatchObject({ kill: false, reason: "GRACE" });
    const dead = staleAction({ heartAt: 0, now: 5000, staleMs: 1000, graceMs: 1000, staleSince: null, pidAlive: false });
    expect(dead).toMatchObject({ kill: true, reason: "PID_DEAD" });
  });

  it("leaves the catalog and C-01 records unchanged", () => {
    expect(path.basename(REAL_CATALOG)).toBe("catalog-locale.json");
    for (const file of protectedFiles) expect(hash(file)).toBe(before[file]);
  });
});
