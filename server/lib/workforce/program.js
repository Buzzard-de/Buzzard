"use strict";

const { evaluate } = require("./translation/quality");
const { createCatalogWriter } = require("./catalogWriter");

function record(registry, team, task, ok, code, detail) {
  return registry.record({ team, task, status: ok ? "done" : "failed", code, detail: detail || null });
}

function runProgram(workforce, { catalogFile } = {}) {
  const registry = workforce.registry;
  const human = workforce.human;
  const adapter = workforce.translation.adapter;

  const english = adapter.translate({ text: "Ölfilter", sourceLocale: "de", targetLocale: "en" });
  record(registry, "translation", "opus-en-without-weights", english.code === "MODEL_NOT_INSTALLED" && english.performed === false, english.code);

  const irish = adapter.translate({ text: "Ölfilter", sourceLocale: "de", targetLocale: "ga" });
  record(registry, "translation", "m2m-ga-without-weights", irish.code === "MODEL_NOT_INSTALLED" && irish.provider === "m2m100-418M", irish.code);

  const maltese = adapter.translate({ text: "Ölfilter", sourceLocale: "de", targetLocale: "mt" });
  record(registry, "translation", "mt-no-qualified-provider", maltese.code === "NO_QUALIFIED_PROVIDER" && maltese.performed === false, maltese.code);

  const coverage = workforce.translation.coverage.filter((item) => !item.source);
  const qualified = coverage.filter((item) => item.qualifiedProvider).length;
  record(registry, "translation", "qualified-provider-count", qualified === 28 && coverage.length === 29, "COVERAGE", `${qualified}/29`);

  const weak = evaluate({
    sourceText: "Ölfilter",
    candidate: { performed: true, text: "Iragazki" },
    locale: "eu",
    categoryId: "cat-99-01",
    categoryTerms: ["Iragazki"],
    requiredTerms: ["Iragazki"],
    backTranslation: { performed: true, text: "Ölfilter", provider: "opus-mt" },
  });
  workforce.reviewQueues.accept(weak);
  record(registry, "quality", "weak-eu-no-auto-pass", weak.status === "EXPERT_REVIEW" && weak.code === "WEAK_LOCALE_NO_AUTO_PASS", weak.code);

  const regional = evaluate({
    sourceText: "Ihr kommt",
    candidate: { performed: true, text: "vosotros venís" },
    locale: "es",
    region: "es-MX",
    categoryId: "cat-99-01",
    categoryTerms: ["venís"],
    requiredTerms: ["venís"],
    backTranslation: { performed: true, text: "Ihr kommt", provider: "opus-mt" },
  });
  workforce.reviewQueues.accept(regional);
  record(registry, "quality", "regional-marker", regional.status === "CORRECTION_REQUIRED", regional.status);

  const approval = workforce.approval.submit({
    categoryId: "cat-99-01",
    locale: "en",
    previousText: "",
    nextText: "Oil filter",
    quality: weak,
  });
  const decided = workforce.approval.decide(human, {
    itemId: approval.item.id,
    decision: "ONAYLANDI",
    note: "Program test approval. Catalog remains disarmed.",
  });
  const catalogGate = workforce.approval.requestCatalogWrite(approval.item.id);
  record(registry, "approval", "human-decision-no-catalog", decided.ok === true && catalogGate.code === "CATALOG_WRITE_NOT_ARMED", catalogGate.code);

  if (catalogFile) {
    const writer = createCatalogWriter({ filePath: catalogFile });
    const pending = writer.write({
      actor: human,
      approval: { id: "apr_wait", locale: "en", nextText: "Oil filter", humanDecision: "BEKLEMEDE" },
      sourceLocale: "de",
      targetLocale: "en",
      categoryId: "cat-99-09",
      categoryActive: true,
      text: "Oil filter",
    });
    const written = writer.write({
      actor: human,
      approval: { id: decided.item.id, locale: "en", nextText: "Oil filter", humanDecision: "ONAYLANDI" },
      sourceLocale: "de",
      targetLocale: "en",
      categoryId: "cat-99-09",
      categoryActive: true,
      text: "Oil filter",
    });
    record(registry, "catalog", "pending-not-written", pending.performed === false, pending.code);
    record(registry, "catalog", "approved-test-file", written.performed === true && written.catalogWrite === true, written.code);
  }

  const samples = [
    ["category", { categoryId: "cat-05-02", sourceText: "Ölfilter", active: true }, "CATEGORY_CLASSIFIED"],
    ["product", { sku: "OF-1", title: "Ölfilter", categoryId: "cat-05-02" }, "PRODUCT_DRAFT_READY"],
    ["seo", { title: "Ölfilter für Motoren" }, "SEO_DRAFT_READY"],
    ["marketing", { text: "Filtre kampanyası taslağı" }, "MARKETING_DRAFT_READY"],
    ["customer", { text: "Filtre uyumu nedir?" }, "CUSTOMER_DRAFT_READY"],
    ["supplier", { name: "Nord Filter", country: "DE", categoryId: "cat-05-02" }, "SUPPLIER_REVIEW_ONLY"],
    ["price", { cost: 10, marginPercent: 20, currency: "EUR" }, "PRICE_PROPOSAL_READY"],
    ["stock", { onHand: 2, reorderPoint: 5 }, "STOCK_SUGGESTION_READY"],
    ["customs", { description: "Ölfilter" }, "CUSTOMS_HINT_READY"],
    ["analytics", { events: [{ department: "price" }, { department: "stock" }] }, "ANALYTICS_REPORT_READY"],
  ];
  for (const [department, payload, code] of samples) {
    const result = workforce.departments.handle(department, { payload });
    const blocked = workforce.departments.handle(department, { payload: { ...payload, action: "purchase" } });
    record(
      registry,
      department,
      "working-function",
      result.performed === true && result.commercialStarted === false && result.code === code && blocked.code === "COMMERCIAL_BLOCKED" && blocked.commercialStarted === false,
      result.code
    );
  }

  const secret = workforce.memory.write(human, { scope: "security.notes", key: "token", value: "Bearer super-secret-token" });
  record(registry, "security", "secret-rejected", secret.code === "SECRET_REJECTED", secret.code);
  const commerce = workforce.security.intent("please charge the card");
  record(registry, "security", "commercial-intent", commerce.code === "COMMERCIAL_BLOCKED" && commerce.commercialStarted === false, commerce.code);

  const lesson = workforce.memory.recordFailure({ id: "translator_1", kind: "agent" }, {
    scope: "translation.glossary",
    key: "mt",
    reason: "No qualified provider",
  });
  const published = workforce.memory.publish(human, lesson.entry.id, { shareWith: ["category"] });
  const repeat = workforce.memory.repeatBlocked({ id: "translator_1", kind: "agent" }, { scope: "translation.glossary", key: "mt" });
  workforce.security.grant(human, "category_profile", "memory.read");
  const shared = workforce.memory.readShared(
    { id: "category_profile", kind: "agent", department: "category" },
    { key: "failure:mt" }
  );
  record(registry, "memory", "published-lesson", published.ok === true && repeat.blocked === true, repeat.code);
  record(registry, "memory", "shared-with-category", shared.ok === true && shared.entry.value === "No qualified provider", shared.code || "SHARED");

  const report = workforce.reviewQueues.report([weak, regional]);
  record(registry, "quality", "report", report.weakLocaleAutoPass === 0 && report.expertQueue === 1 && report.correctionQueue === 1, "QUALITY_REPORT");

  const irishRule = workforce.languages.inspect("ga", { text: "Scagaire" });
  record(registry, "language", "weak-locale-rule", irishRule.autoPass === false && irishRule.code === "WEAK_LOCALE_NO_AUTO_PASS", irishRule.code);

  const proposed = workforce.command.propose(workforce.human, {
    locale: "en",
    sourceText: "Ölfilter",
    categoryId: "cat-99-01",
    categoryTerms: ["Oil"],
    requiredTerms: ["Oil"],
    producerId: "translator_1",
    candidate: { performed: true, text: "Oil filter" },
    backTranslation: { performed: true, text: "Ölfilter", provider: "opus-mt" },
  });
  record(
    registry,
    "quality",
    "proposal-to-approval",
    proposed.ok === true && proposed.catalogWrite === false && proposed.approval.humanDecision == null && proposed.quality.status === "PASS",
    proposed.quality?.status || proposed.code
  );

  const classified = workforce.command.submit(workforce.human, {
    department: "category",
    payload: { categoryId: "cat-05-02", sourceText: "Ölfilter", active: true },
  });
  const categoryAgent = workforce.factory.pick("category");
  const categoryWork = workforce.command.work(categoryAgent);
  const handed = workforce.command.handoff(workforce.human, {
    taskId: classified.task.id,
    department: "product",
    payload: { sku: "OF-1", title: "Ölfilter", categoryId: "cat-05-02" },
  });
  record(
    registry,
    "command",
    "category-to-product-handoff",
    categoryWork.result.code === "CATEGORY_CLASSIFIED" && handed.ok === true && handed.task.dependsOn[0] === classified.task.id,
    handed.code || "HANDOFF"
  );

  return registry.summary();
}

module.exports = { runProgram };
