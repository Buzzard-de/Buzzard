import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { createWorkforce } = require("../lib/workforce");
const { translate } = require("../lib/workforce/translation/engine");
const { createLocalModelAdapter, defaultRunner } = require("../lib/workforce/translation/localAdapter");
const { evaluate } = require("../lib/workforce/translation/quality");
const { createCatalogWriter, productionWrite, REAL_CATALOG } = require("../lib/workforce/catalogWriter");
const { startApprovalServer } = require("../lib/workforce/approvalHttp");

const root = path.resolve(import.meta.dirname, "../..");
const protectedFiles = [
  "lib/categories/translations/catalog-locale.json",
  "docs/software-completion/C-01-human-label-review.json",
];
const before = Object.fromEntries(protectedFiles.map((file) => [file, hash(file)]));

function hash(relative) {
  return createHash("sha256").update(readFileSync(path.join(root, relative))).digest("hex");
}

function approvedItem(id = "apr_test") {
  return { id, locale: "en", nextText: "Oil filter", humanDecision: "ONAYLANDI" };
}

describe("workforce phase 2", () => {
  it("reports host limits and keeps translation speed unmeasured", () => {
    const workforce = createWorkforce();
    expect(workforce.translation.host.cpuCount).toBeGreaterThan(0);
    expect(workforce.translation.host.gpu).toBe(false);
    expect(workforce.translation.host.translationSpeed).toBeNull();
    expect(workforce.translation.host.translationAccuracy).toBeNull();
    expect(workforce.translation.comparison.find((item) => item.id.startsWith("nllb")).commercialUse).toBe(false);
    expect(workforce.translation.comparison.find((item) => item.id.startsWith("madlad")).commercialUse).toBe(true);
    expect(workforce.translation.coverage.filter((item) => !item.source)).toHaveLength(29);
    expect(workforce.translation.coverage.every((item) => item.documentedInNllb)).toBe(true);
  });

  it("does not produce text when the local model is absent", () => {
    const probed = defaultRunner({
      text: "Ölfilter",
      sourceLocale: "de",
      targetLocale: "en",
      sourceCode: "deu_Latn",
      targetCode: "eng_Latn",
      modelDir: "",
    });
    expect(probed).toMatchObject({ performed: false, code: "MODEL_NOT_INSTALLED", text: null });

    const adapter = createLocalModelAdapter();
    const access = adapter.access();
    expect(access).toHaveLength(29);
    expect(access.every((row) => row.runtimeAvailable === false)).toBe(true);
    expect(access.find((row) => row.locale === "mt").code).toBe("NO_QUALIFIED_PROVIDER");
    expect(access.find((row) => row.locale === "en").code).toBe("MODEL_NOT_INSTALLED");
    expect(access.filter((row) => row.code === "MODEL_NOT_INSTALLED")).toHaveLength(28);

    const missing = translate({ text: "Ölfilter", sourceLocale: "de", targetLocale: "en" }, adapter);
    expect(missing).toMatchObject({ performed: false, ok: false, code: "MODEL_NOT_INSTALLED", text: null });
  });

  it("rejects a crashed adapter, an empty response, and a placeholder", () => {
    const crashed = translate({ text: "Ölfilter", targetLocale: "en" }, {
      id: "crash",
      translate() {
        throw new Error("model process exited");
      },
    });
    expect(crashed).toMatchObject({ performed: false, code: "TRANSLATION_ADAPTER_FAILED", text: null });

    const empty = translate({ text: "Ölfilter", targetLocale: "en" }, {
      id: "empty",
      translate: () => ({ performed: true, text: "   " }),
    });
    expect(empty).toMatchObject({ performed: false, code: "TRANSLATION_NOT_PERFORMED" });

    const placeholder = translate({ text: "Ölfilter", targetLocale: "en" }, {
      id: "placeholder",
      translate: () => ({ performed: true, text: "[translated]" }),
    });
    expect(placeholder.code).toBe("PLACEHOLDER_OUTPUT");
  });

  it("keeps a missing meaning comparison from becoming PASS", () => {
    const held = evaluate({
      sourceText: "Ölfilter",
      candidate: { performed: true, text: "Oil filter" },
      locale: "en",
      categoryId: "cat-99-01",
    });
    expect(held.status).toBe("HUMAN_APPROVAL_REQUIRED");
    expect(held.humanApprovalRequired).toBe(true);
    expect(held.scoreIsHumanDecision).toBe(false);
    expect(held.catalogWrite).toBe(false);

    const weak = evaluate({
      sourceText: "Ölfilter",
      candidate: { performed: true, text: "Scagaire" },
      locale: "ga",
      categoryId: "cat-99-01",
      categoryTerms: ["Scagaire"],
      requiredTerms: ["Scagaire"],
      backTranslation: { performed: true, text: "Ölfilter", provider: "ctranslate2" },
    });
    expect(weak.status).toBe("EXPERT_REVIEW");
    expect(weak.code).toBe("WEAK_LOCALE_NO_AUTO_PASS");

    const rejected = evaluate({
      sourceText: "Ölfilter",
      candidate: { performed: false, code: "MODEL_NOT_INSTALLED", text: null },
      locale: "en",
    });
    expect(rejected.status).toBe("REJECTED");
  });

  it("reassigns a translation task when the model does not run", () => {
    const workforce = createWorkforce();
    const submitted = workforce.command.submit(workforce.human, {
      department: "translation",
      payload: { text: "Filtre", sourceLocale: "de", targetLocale: "en" },
    });
    const agent = workforce.factory.pick("translation");
    const worked = workforce.command.work(agent);
    expect(worked.result.code).toBe("MODEL_NOT_INSTALLED");
    expect(worked.result.performed).toBe(false);
    const moved = workforce.command.reassign(workforce.human, submitted.task.id);
    expect(moved.ok).toBe(true);
    expect(moved.task.assignee).not.toBe(agent.id);
  });

  it("writes only a separate test catalog and rolls a bad publish back", () => {
    const directory = mkdtempSync(path.join(tmpdir(), "buzzard-catalog-"));
    const filePath = path.join(directory, "test-catalog.json");
    try {
      const denied = createCatalogWriter({ filePath: REAL_CATALOG });
      expect(denied.write({ actor: { id: "human_operator", kind: "human" } }).code).toBe("CATALOG_WRITE_NOT_ARMED");
      expect(productionWrite().performed).toBe(false);

      const writer = createCatalogWriter({
        filePath,
        hooks: {
          afterPublish() {
            const nested = writer.write({
              actor: { id: "human_operator", kind: "human" },
              approval: approvedItem(),
              sourceLocale: "de",
              targetLocale: "en",
              categoryId: "cat-99-01",
              categoryActive: true,
              text: "Oil filter",
            });
            expect(nested.code).toBe("WRITE_IN_PROGRESS");
          },
        },
      });
      const agentWrite = writer.write({ actor: { id: "translator_1", kind: "agent" } });
      expect(agentWrite.code).toBe("HUMAN_ACTOR_REQUIRED");

      const written = writer.write({
        actor: { id: "human_operator", kind: "human" },
        approval: approvedItem(),
        sourceLocale: "de",
        targetLocale: "en",
        categoryId: "cat-99-01",
        categoryActive: true,
        text: "Oil filter",
      });
      expect(written).toMatchObject({ performed: true, code: "TEST_CATALOG_WRITTEN" });
      const duplicate = createCatalogWriter({ filePath }).write({
        actor: { id: "human_operator", kind: "human" },
        approval: approvedItem(),
        sourceLocale: "de",
        targetLocale: "en",
        categoryId: "cat-99-01",
        categoryActive: true,
        text: "Oil filter",
      });
      expect(duplicate.code).toBe("DUPLICATE_WRITE");
      const overwrite = createCatalogWriter({ filePath }).write({
        actor: { id: "human_operator", kind: "human" },
        approval: { ...approvedItem("apr_other"), nextText: "Fuel filter" },
        sourceLocale: "de",
        targetLocale: "en",
        categoryId: "cat-99-01",
        categoryActive: true,
        text: "Fuel filter",
      });
      expect(overwrite.code).toBe("EXISTING_HUMAN_RECORD");
      const inactive = createCatalogWriter({ filePath }).write({
        actor: { id: "human_operator", kind: "human" },
        approval: { id: "apr_idle", locale: "tr", nextText: "Fren", humanDecision: "ONAYLANDI" },
        sourceLocale: "de",
        targetLocale: "tr",
        categoryId: "cat-99-08",
        categoryActive: false,
        text: "Fren",
      });
      expect(inactive.code).toBe("CATEGORY_INACTIVE");
      const retired = createCatalogWriter({ filePath }).write({
        actor: { id: "human_operator", kind: "human" },
        approval: { id: "apr_ret", locale: "en", nextText: "Retired", humanDecision: "ONAYLANDI" },
        sourceLocale: "de",
        targetLocale: "en",
        categoryId: "cat-25-01",
        categoryActive: true,
        text: "Retired",
      });
      expect(retired.code).toBe("RETIRED_EXCLUDED");
      const redPath = path.join(directory, "red.json");
      writeFileSync(redPath, JSON.stringify({ slots: { "cat-99-04::en": { text: "Keep", humanDecision: "RED" } } }));
      const red = createCatalogWriter({ filePath: redPath }).write({
        actor: { id: "human_operator", kind: "human" },
        approval: { id: "apr_red", locale: "en", nextText: "Changed", humanDecision: "ONAYLANDI" },
        sourceLocale: "de",
        targetLocale: "en",
        categoryId: "cat-99-04",
        categoryActive: true,
        text: "Changed",
      });
      expect(red.code).toBe("EXISTING_HUMAN_RECORD");

      const rollbackPath = path.join(directory, "rollback.json");
      const rollback = createCatalogWriter({
        filePath: rollbackPath,
        hooks: { afterPublish: (target) => require("node:fs").writeFileSync(target, "corrupt") },
      });
      const rolled = rollback.write({
        actor: { id: "human_operator", kind: "human" },
        approval: approvedItem(),
        sourceLocale: "de",
        targetLocale: "en",
        categoryId: "cat-99-02",
        categoryActive: true,
        text: "Oil filter",
      });
      expect(rolled.code).toBe("ROLLED_BACK");
      expect(JSON.parse(readFileSync(rollbackPath, "utf8")).slots).toEqual({});
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it("runs a 200-record denial pilot without calling it translation speed", () => {
    const adapter = createLocalModelAdapter();
    const locales = adapter.access().map((row) => row.locale);
    const started = Date.now();
    const results = Array.from({ length: 200 }, (_, index) => translate({
      text: `Testteil ${index}`,
      sourceLocale: "de",
      targetLocale: locales[index % locales.length],
    }, adapter));
    const elapsedMs = Date.now() - started;
    expect(results).toHaveLength(200);
    expect(results.every((result) => result.performed === false && result.text == null)).toBe(true);
    expect(new Set(results.map((result) => result.code))).toEqual(new Set(["MODEL_NOT_INSTALLED", "NO_QUALIFIED_PROVIDER"]));
    expect(results.some((result) => result.code === "NO_QUALIFIED_PROVIDER")).toBe(true);
    expect(elapsedMs).toBeGreaterThanOrEqual(0);
    expect(adapter.weightsLoaded).toBe(false);
  });

  it("serves the approval screen and records a human decision without catalog write", async () => {
    const workforce = createWorkforce();
    const started = await startApprovalServer({ workforce, port: 0 });
    try {
      const page = await fetch(started.url);
      const html = await page.text();
      expect(html).toContain("İnsan onay merkezi");
      expect(html).toContain("ONAYLA");
      expect(html).toContain("REDDET");
      expect(html).toContain("DÜZELTME İSTE");
      expect(html).toContain("UZMAN İNCELEMESİNE GÖNDER");
      expect(html).toContain("Ölfilter");
      expect(html).toContain("Gerçek katalog yazma kapısı kapalı");

      const filtered = await fetch(`${started.url}?locale=tr`);
      const turkish = await filtered.text();
      expect(turkish).toContain("Fren balatası");
      expect(turkish).not.toContain("Oil filter");

      const waiting = workforce.approval.list({ status: "BEKLIYOR" })[0];
      const body = new URLSearchParams({
        itemId: waiting.id,
        decision: "RED",
        actorId: "human_operator",
        note: "Test kaydı reddedildi.",
      });
      const decision = await fetch(`${started.url}decide`, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body,
        redirect: "manual",
      });
      expect(decision.status).toBe(303);
      expect(workforce.approval.items.find((item) => item.id === waiting.id).humanDecision).toBe("RED");
      expect(workforce.approval.items.find((item) => item.id === waiting.id).history[0]).toMatchObject({
        actor: "human_operator",
        recordId: waiting.id,
        note: "Test kaydı reddedildi.",
      });
      expect(workforce.approval.requestCatalogWrite(waiting.id).code).not.toBe("TEST_CATALOG_WRITTEN");

      const stranger = await fetch(`${started.url}decide`, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ itemId: waiting.id, decision: "ONAYLANDI", actorId: "stranger", note: "Hayır" }),
        redirect: "manual",
      });
      expect(stranger.headers.get("location")).toContain("UNKNOWN_HUMAN");
    } finally {
      await new Promise((resolve) => started.server.close(resolve));
    }
  });

  it("leaves the approved catalog and C-01 file unchanged", () => {
    for (const file of protectedFiles) expect(hash(file)).toBe(before[file]);
  });
});
