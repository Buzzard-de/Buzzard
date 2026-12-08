import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { createWorkforce } = require("../lib/workforce");
const { translate } = require("../lib/workforce/translation/engine");

const root = path.resolve(import.meta.dirname, "../..");
const protectedFiles = [
  "lib/categories/translations/catalog-locale.json",
  "docs/software-completion/C-01-human-label-review.json",
];

function sha(relative) {
  return createHash("sha256").update(readFileSync(path.join(root, relative))).digest("hex");
}

const before = Object.fromEntries(protectedFiles.map((file) => [file, sha(file)]));

function humanOf(workforce) {
  return workforce.human;
}

describe("Buzzard workforce", () => {
  it("keeps the contract and the 29 locales without a live model", () => {
    const workforce = createWorkforce();
    expect(workforce.contract.targetLocaleCount).toBe(29);
    expect(workforce.languages.targetCount()).toBe(29);
    expect(workforce.languages.weakLocales()).toEqual(["lb", "ga", "mt", "eu"]);
    expect(workforce.phaseReport().find((phase) => phase.phase === 7).state).toBe("ADAPTER_READY_MODEL_ABSENT");
    expect(workforce.phaseReport().find((phase) => phase.phase === 10).state).toBe("WORKING");
  });

  it("does not treat a stub adapter as a successful translation", () => {
    const stub = translate({ text: "Ölfilter", targetLocale: "en" }, { id: "stub", kind: "stub", ok: true });
    expect(stub.performed).toBe(false);
    expect(stub.ok).toBe(false);
    expect(stub.code).toBe("TRANSLATION_NOT_PERFORMED");
    expect(stub.text).toBeNull();

    const falseSuccess = translate({ text: "Ölfilter", targetLocale: "en" }, {
      id: "false",
      translate: () => ({ ok: true, text: "" }),
    });
    expect(falseSuccess.performed).toBe(false);
    expect(falseSuccess.ok).toBe(false);
  });

  it("proposes text only from an adapter that actually performed the work", () => {
    const proposed = translate({ text: "Ölfilter", sourceLocale: "de", targetLocale: "en" }, {
      id: "local-fixture",
      translate: () => ({ performed: true, text: "Oil filter" }),
    });
    expect(proposed).toMatchObject({
      performed: true,
      code: "TRANSLATION_PROPOSED",
      text: "Oil filter",
      catalogWrite: false,
      humanApproved: false,
    });
  });

  it("refuses self-review and automatic PASS for weak locales", () => {
    const workforce = createWorkforce();
    const candidate = { performed: true, text: "Scagaire ola" };
    const reviews = [
      { role: "grammar", agentId: "grammar_1", verdict: "PASS" },
      { role: "meaning", agentId: "meaning_1", verdict: "PASS" },
      { role: "category", agentId: "category_1", verdict: "PASS" },
      { role: "terminology", agentId: "local_1", verdict: "PASS" },
      { role: "quality", agentId: "quality_1", verdict: "PASS" },
    ];
    const weak = workforce.command.audit(humanOf(workforce), {
      producerId: "translator_1",
      candidate,
      locale: "ga",
      reviews,
      categoryId: "cat-05-02",
    });
    expect(weak.quality.status).toBe("EXPERT_REVIEW");
    expect(weak.quality.code).toBe("WEAK_LOCALE_NO_AUTO_PASS");
    expect(weak.quality.agentConsensusIsHumanApproval).toBe(false);
    expect(weak.approval.humanDecision).toBeNull();
    expect(weak.approval.catalogWrite).toBe(false);

    const self = workforce.command.audit(humanOf(workforce), {
      producerId: "translator_1",
      candidate,
      locale: "en",
      reviews: reviews.map((review) => ({ ...review, agentId: "translator_1" })),
    });
    expect(self.quality.status).toBe("REJECTED");
    expect(self.quality.code).toBe("SELF_REVIEW_FORBIDDEN");
  });

  it("requires a human for approval and does not arm catalog writes", () => {
    const workforce = createWorkforce();
    const submitted = workforce.approval.submit({
      categoryId: "cat-05-02",
      locale: "en",
      previousText: "",
      nextText: "Oil filter",
      quality: { status: "PASS" },
    });
    expect(submitted.autoApproved).toBe(false);
    expect(submitted.item.humanDecision).toBeNull();

    const agentDecision = workforce.approval.decide(
      { id: "translator_1", kind: "agent" },
      { itemId: submitted.item.id, decision: "ONAYLANDI" }
    );
    expect(agentDecision.code).toBe("HUMAN_ACTOR_REQUIRED");

    const humanDecision = workforce.approval.decide(humanOf(workforce), {
      itemId: submitted.item.id,
      decision: "ONAYLANDI",
      note: "Reviewed as a new empty slot.",
    });
    expect(humanDecision.ok).toBe(true);
    expect(humanDecision.catalogWrite).toBe(false);
    const write = workforce.approval.requestCatalogWrite(submitted.item.id);
    expect(write).toMatchObject({ performed: false, code: "CATALOG_WRITE_NOT_ARMED" });
    expect(workforce.approval.diff(submitted.item.id).changed).toBe(true);
  });

  it("preserves RED, BEKLEMEDE, and retired categories", () => {
    const workforce = createWorkforce();
    const red = workforce.approval.protect({ categoryId: "cat-05-04", locale: "mt", mevcutMetin: "Batterija u sistema elettrika" });
    const change = workforce.approval.decide(humanOf(workforce), { itemId: red.item.id, decision: "ONAYLANDI" });
    expect(change.code).toBe("EXISTING_HUMAN_RECORD");

    const waiting = workforce.approval.protect({ categoryId: "cat-04-06", locale: "fr", humanDecision: "BEKLEMEDE" });
    expect(workforce.approval.decide(humanOf(workforce), { itemId: waiting.item.id, decision: "ONAYLANDI" }).code).toBe("EXISTING_HUMAN_RECORD");

    const retired = workforce.approval.submit({ categoryId: "cat-25-01", locale: "en", nextText: "Retired" });
    expect(workforce.approval.decide(humanOf(workforce), { itemId: retired.item.id, decision: "ONAYLANDI" }).code).toBe("RETIRED_EXCLUDED");
  });

  it("caps concurrency while allowing hundreds of defined agents", () => {
    const workforce = createWorkforce({ maxDefined: 500, maxConcurrent: 6 });
    const started = Date.now();
    let created = 0;
    while (workforce.factory.definedCount() < 500) {
      const result = workforce.factory.create(humanOf(workforce), {
        specialty: "translation",
        department: "translation",
        permissions: ["task.execute"],
        temporary: true,
        expiresAt: Date.now() + 60_000,
      });
      expect(result.ok).toBe(true);
      created += 1;
    }
    const overflow = workforce.factory.create(humanOf(workforce), {
      specialty: "translation",
      department: "translation",
      permissions: ["task.execute"],
    });
    expect(overflow.code).toBe("DEFINED_LIMIT");
    expect(created).toBeGreaterThan(100);
    expect(Date.now() - started).toBeLessThan(5_000);

    const human = humanOf(workforce);
    for (let index = 0; index < 7; index += 1) {
      workforce.command.submit(human, {
        department: "translation",
        payload: { text: "Filtre", targetLocale: "en" },
        idempotencyKey: `slot-${index}`,
      });
    }
    const agent = workforce.factory.list({ specialty: "translation", activeOnly: true })[0];
    let leased = 0;
    let blocked = null;
    for (let index = 0; index < 7; index += 1) {
      const result = workforce.queue.lease({ agentId: agent.id, now: 1_000, ttlMs: 50 });
      if (result.ok) leased += 1;
      else blocked = result.code;
    }
    expect(leased).toBe(6);
    expect(blocked).toBe("CAPACITY");
    expect(workforce.factory.planConcurrency(15)).toBe(6);
  });

  it("resumes after a crashed lease and blocks two owners of one file", () => {
    const workforce = createWorkforce();
    const human = humanOf(workforce);
    const first = workforce.queue.enqueue({
      kind: "translation",
      assignee: "translator_1",
      ownedFiles: ["lib/categories/translations/catalog-locale.json"],
    });
    const second = workforce.queue.enqueue({
      kind: "translation",
      assignee: "translator_1",
      ownedFiles: ["lib/categories/translations/catalog-locale.json"],
      dependsOn: [first.task.id],
    });
    const leased = workforce.queue.lease({ agentId: "translator_1", now: 10, ttlMs: 5 });
    expect(leased.task.id).toBe(first.task.id);
    const blocked = workforce.queue.lease({ agentId: "translator_2", now: 10, ttlMs: 5 });
    expect(blocked.ok).toBe(false);
    const recovered = workforce.queue.recover(20);
    expect(recovered.recovered).toBe(1);
    expect(workforce.queue.get(first.task.id).state).toBe("QUEUED");
    workforce.queue.complete("translator_1", workforce.queue.lease({ agentId: "translator_1", now: 30, ttlMs: 50 }).task.id, { ok: true });
    const dependent = workforce.queue.lease({ agentId: "translator_1", now: 40, ttlMs: 50 });
    expect(dependent.task.id).toBe(second.task.id);
  });

  it("versions memory and refuses agent self-escalation", () => {
    const workforce = createWorkforce();
    const human = humanOf(workforce);
    const agent = { id: "translator_1", kind: "agent" };
    const draft = workforce.memory.write(agent, { scope: "translation.glossary", key: "Ölfilter", value: "Oil filter" });
    expect(draft.ok).toBe(true);
    expect(workforce.memory.publish(agent, draft.entry.id).code).toBe("HUMAN_PUBLISH_REQUIRED");
    expect(workforce.memory.publish(human, draft.entry.id).ok).toBe(true);
    const replacement = workforce.memory.write(human, { scope: "translation.glossary", key: "Ölfilter", value: "Engine oil filter" });
    workforce.memory.publish(human, replacement.entry.id);
    expect(workforce.memory.read(agent, { scope: "translation.glossary", key: "Ölfilter" }).entry.value).toBe("Engine oil filter");
    expect(workforce.memory.read(agent, { scope: "translation.glossary", key: "Ölfilter", version: 1 }).entry.status).toBe("SUPERSEDED");
    expect(workforce.memory.read({ id: "price_profile", kind: "agent" }, { scope: "translation.glossary", key: "Ölfilter" }).code).toBe("SCOPE_DENIED");

    expect(workforce.security.grant(agent, "translator_1", "memory.publish").code).toBe("SELF_ESCALATION_DENIED");
    expect(workforce.security.grant(agent, "translator_1", "agent.elevate").code).toBe("GRANT_FORBIDDEN");
    expect(workforce.security.grant(human, "translator_1", "catalog.write").code).toBe("GRANT_FORBIDDEN");
    expect(workforce.security.authorize(agent, "sales.start").code).toBe("PERMISSION_DENIED");
    expect(workforce.security.authorize(agent, "sales.start").code).toBe("PERMISSION_DENIED");
    expect(workforce.security.authorize(agent, "sales.start").code).toBe("PERMISSION_DENIED");
    expect(workforce.security.isDisabled("translator_1")).toBe(true);
  });

  it("adds a language and a region without rewriting the engine", () => {
    const workforce = createWorkforce();
    const added = workforce.languages.add({ id: "sw", name: "Swahili" });
    expect(added.ok).toBe(true);
    expect(workforce.languages.targetCount()).toBe(30);
    expect(workforce.languages.addRegion("es", { id: "es-CO", name: "Colombia" }).ok).toBe(true);
    expect(workforce.languages.get("es").regions.map((region) => region.id)).toContain("es-MX");
    expect(workforce.languages.get("pt").regions.map((region) => region.id)).toEqual(["pt-PT", "pt-BR"]);
    expect(workforce.languages.get("ar").regions.map((region) => region.id)).toContain("ar-EG");
  });

  it("routes work to departments without starting commerce", () => {
    const workforce = createWorkforce();
    const human = humanOf(workforce);
    const routed = workforce.command.submit(human, {
      department: "price",
      payload: { text: "Do not buy" },
    });
    expect(routed.executedByCommander).toBe(false);
    const agent = workforce.factory.list({ specialty: "price", activeOnly: true })[0];
    const finished = workforce.command.work(agent);
    expect(finished.result).toMatchObject({ executed: true, commercialStarted: false, code: "PRICE_INPUT_REQUIRED" });
    const registered = workforce.departments.register({ id: "research", specialty: "research" });
    expect(registered.ok).toBe(true);
    expect(workforce.departments.handle("research", { payload: {} }).commercialStarted).toBe(false);
  });

  it("compares independent proposals and can reassign a failed task", () => {
    const workforce = createWorkforce();
    const compared = workforce.command.compare({ text: "Oil filter" }, { text: "Fuel filter" });
    expect(compared).toMatchObject({ agreement: false, status: "EXPERT_REVIEW", catalogWrite: false });
    const human = humanOf(workforce);
    const submitted = workforce.command.submit(human, {
      department: "translation",
      payload: { text: "Filtre", targetLocale: "en" },
      idempotencyKey: "same-filter",
    });
    const duplicate = workforce.command.submit(human, {
      department: "translation",
      payload: { text: "Filtre", targetLocale: "en" },
      idempotencyKey: "same-filter",
    });
    expect(duplicate.duplicate).toBe(true);
    expect(duplicate.task.id).toBe(submitted.task.id);
    const agent = workforce.factory.pick("translation");
    const worked = workforce.command.work(agent, { id: "stub", kind: "stub" });
    expect(worked.result.code).toBe("TRANSLATION_NOT_PERFORMED");
    const moved = workforce.command.reassign(human, submitted.task.id);
    expect(moved.ok).toBe(true);
    expect(moved.task.assignee).not.toBe(agent.id);
  });

  it("holds text that Esat marks unsafe", () => {
    const workforce = createWorkforce({
      esat: { scanText: () => ({ safe: false, action: "ISOLATE_AND_HOLD" }) },
    });
    const submitted = workforce.command.submit(humanOf(workforce), {
      department: "customer",
      payload: { text: "drop table customers" },
    });
    expect(submitted.code).toBe("ESAT_HOLD");
  });

  it("replaces an agent without letting the old version stay active", () => {
    const workforce = createWorkforce();
    const replaced = workforce.factory.replace(workforce.human, "translator_2", {
      permissions: ["task.execute", "translation.propose"],
      scopes: ["translation.glossary"],
    });
    expect(replaced.ok).toBe(true);
    expect(replaced.agent.version).toBe(2);
    expect(replaced.previous.active).toBe(false);
    expect(workforce.security.isDisabled("translator_2")).toBe(true);
    expect(workforce.factory.pick("translation", { exclude: ["translator_1"] }).id).toBe(replaced.agent.id);
  });

  it("does not lease two tasks that own the same file", () => {
    const workforce = createWorkforce();
    workforce.queue.enqueue({ kind: "review", assignee: "grammar_1", ownedFiles: ["shared-contract.json"] });
    workforce.queue.enqueue({ kind: "review", assignee: "meaning_1", ownedFiles: ["shared-contract.json"] });
    expect(workforce.queue.lease({ agentId: "grammar_1", now: 1, ttlMs: 1000 }).ok).toBe(true);
    expect(workforce.queue.lease({ agentId: "meaning_1", now: 1, ttlMs: 1000 }).code).toBe("EMPTY");
    expect(workforce.queue.runningCount()).toBe(1);
  });

  it("does not change the approved catalog or C-01 file", () => {
    for (const file of protectedFiles) expect(sha(file)).toBe(before[file]);
  });
});
