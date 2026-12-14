"use strict";

const fs = require("fs");
const path = require("path");
const { review } = require("./autonomy/qa");
const { esatReview } = require("./departments/securityReview");
const { lookupVehicle } = require("../adapters/tecdocAdapter");
const { intakeSupplierFeed, createSupplierProfile } = require("./departments/supplierIntake");
const { draftPrice } = require("./departments/priceDraft");
const { simulateOrder } = require("./departments/orderSimulation");
const { reviewCustoms } = require("./departments/customsDraft");
const { draftCustomerReply } = require("./departments/customerDraft");
const { draftMarketing } = require("./departments/seoMarketing");
const { analyzeScenarios } = require("./departments/analyticsDraft");
const { getAdapter } = require("../logistics/carrierContract");
const { sampleChain } = require("./departments/flow");
const { nextTasks, guardApprovedTranslation } = require("./armies/campaign");
const { furtherTasks } = require("./armies/continue");

const CARRIERS = ["DHL", "DPD", "GLS", "Hermes", "UPS"];
const SAMPLE = sampleChain();

function tecdocReadiness(input = {}) {
  const missing = ["sku", "gtin", "brand", "model"].filter((field) => !String(input[field] || "").trim());
  const vehicles = missing.length ? [] : lookupVehicle({ brand: input.brand, q: input.model });
  return {
    ok: missing.length === 0 && vehicles.length > 0,
    code: missing.length ? "TECDOC_INCOMPLETE" : vehicles.length ? "TECDOC_READY" : "TECDOC_UNMATCHED",
    vehicles: vehicles.length,
    network: false,
    catalogWrite: false,
    commercialStarted: false,
    chargeable: false,
  };
}

function stockAlert(feeds = [], now = Date.now()) {
  const groups = new Map();
  for (const feed of feeds) {
    const sku = String(feed.sku || "");
    if (!groups.has(sku)) groups.set(sku, []);
    groups.get(sku).push(feed);
  }
  const alerts = [];
  for (const [sku, rows] of groups) {
    const quantities = new Set(rows.map((row) => Number(row.qty)));
    const stale = rows.some((row) => !Number.isFinite(Number(row.updatedAt)) || now - Number(row.updatedAt) > 24 * 60 * 60 * 1000);
    if (quantities.size > 1) alerts.push({ sku, code: "STOCK_MISMATCH" });
    if (stale) alerts.push({ sku, code: "STOCK_STALE" });
  }
  return {
    ok: true,
    code: alerts.length ? "STOCK_ALERT" : "STOCK_ALIGNED",
    alerts,
    shownAsExact: false,
    purchaseStarted: false,
    catalogWrite: false,
    commercialStarted: false,
    chargeable: false,
  };
}

function simulateSepa(input = {}) {
  if (input.execute === true || input.transfer === true) {
    return { ok: false, code: "COMMERCIAL_BLOCKED", method: "SEPA", moved: false, captured: false, catalogWrite: false, commercialStarted: false, chargeable: false };
  }
  const debit = Number(input.debit);
  const credit = Number(input.credit);
  const balanced = Number.isFinite(debit) && debit === credit;
  return {
    ok: balanced,
    code: balanced ? "FINANCE_SIMULATION" : "RECONCILIATION_GAP",
    method: "SEPA",
    moved: false,
    captured: false,
    catalogWrite: false,
    commercialStarted: false,
    chargeable: false,
  };
}

function quoteCarriers(input = {}) {
  if (input.ship === true || input.label === true) {
    return { ok: false, code: "SHIPMENT_BLOCKED", liveShipment: false, labelCreated: false, catalogWrite: false, commercialStarted: false, chargeable: false };
  }
  const quotes = CARRIERS.map((id) => {
    const adapter = getAdapter(id);
    const tracked = adapter.trackShipment({ status: "IN_TRANSIT" });
    return { carrier: id, protocol: adapter.protocol, liveShipment: tracked.liveShipment, labelCreated: false };
  });
  return {
    ok: quotes.every((row) => row.liveShipment === false),
    code: "LOGISTICS_SIMULATION",
    quotes,
    liveShipment: false,
    labelCreated: false,
    catalogWrite: false,
    commercialStarted: false,
    chargeable: false,
  };
}

function readViewport(cssText, width) {
  const mobile = cssText.includes("@media (max-width: 480px)");
  const tablet = cssText.includes("@media (min-width: 769px) and (max-width: 1024px)");
  const desktop = cssText.includes("@media (min-width: 1025px)");
  const band = width <= 480 ? "mobile" : width <= 1024 ? "tablet" : "desktop";
  return { ok: mobile && tablet && desktop, code: mobile && tablet && desktop ? "VIEWPORT_READY" : "VIEWPORT_GAP", band, livePublish: false, catalogWrite: false, commercialStarted: false, chargeable: false };
}

function armyTasks(root) {
  const cssPath = path.join(root, "styles/storefront-responsive.css");
  return [
    { id: "product", specialty: "product", department: "product", priority: 120, files: ["armies/product"], run: () => tecdocReadiness({ sku: "PAD-1", gtin: "4006381333931", brand: "VW", model: "Golf" }) },
    { id: "supplier", specialty: "supplier", department: "supplier", priority: 110, files: ["armies/supplier"], run: () => { const profile = createSupplierProfile({ id: "local-fixture", format: "csv" }); const feed = intakeSupplierFeed(SAMPLE.supplier); return { ...feed, ok: profile.ok === true && feed.ok === true && feed.network === false, code: feed.code, catalogWrite: false }; } },
    { id: "price", specialty: "price", department: "price", priority: 100, files: ["armies/price"], run: () => draftPrice(SAMPLE.price) },
    { id: "stock", specialty: "stock", department: "stock", priority: 90, files: ["armies/stock"], run: () => stockAlert([{ sku: "PAD-1", qty: 4, updatedAt: Date.now() }, { sku: "PAD-1", qty: 4, updatedAt: Date.now() }]) },
    { id: "order", specialty: "order", department: "order", priority: 80, files: ["armies/order"], run: () => simulateOrder({ sku: "PAD-1", variant: "PAD-1-F", supplierSku: "PAD-1", supplierVariant: "PAD-1-F", vatVerified: false, priceCode: "VAT_UNVERIFIED", chargeable: false, stockCode: "STOCK_DRAFT", shownAsExact: false, shippingCost: 1 }) },
    { id: "finance", specialty: "finance", department: "finance", priority: 70, files: ["armies/finance"], run: (input) => input.failArmy === "finance" ? { ok: false, code: "FINANCE_BROKEN", moved: false, captured: false, catalogWrite: false, commercialStarted: false, chargeable: false } : simulateSepa({ debit: 10, credit: 10 }) },
    { id: "logistics", specialty: "logistics", department: "logistics", priority: 60, files: ["armies/logistics"], run: () => quoteCarriers({}) },
    { id: "customs", specialty: "customs", department: "customs", priority: 50, files: ["armies/customs"], run: () => reviewCustoms({ ...SAMPLE.customs, documents: ["invoice", "packing_list", "origin_certificate"] }) },
    { id: "customer", specialty: "customer", department: "customer", priority: 40, files: ["armies/customer"], run: () => draftCustomerReply({ text: "Ist das Produkt vorrätig?", locale: "de", knownFacts: { title: "Bremsbelag" } }) },
    { id: "marketing", specialty: "marketing", department: "marketing", priority: 30, files: ["armies/marketing"], run: () => draftMarketing({ title: "Bremsbelag", description: "Vorderachse", category: "bz.01", locale: "de", country: "DE", claims: ["Bremsbelag"] }) },
    { id: "security", specialty: "security", department: "security", priority: 20, files: ["armies/security"], run: () => { const audit = esatReview({ producerId: "product_profile", departmentId: "security", proposal: { catalogWrite: false, commercialStarted: false, chargeable: false, orderSent: false } }); const analytics = analyzeScenarios({ scenarios: [] }); return { ok: audit.ok === true && analytics.source === "SIMULATION", code: audit.code, source: analytics.source, catalogWrite: false, commercialStarted: false, chargeable: false }; } },
    { id: "website", specialty: "website", department: "website", priority: 10, files: ["armies/website"], run: () => readViewport(fs.readFileSync(cssPath, "utf8"), 800) },
  ];
}

function createArmyDesk({ security, queue, factory, memory, root = process.cwd() }) {
  const tasks = armyTasks(root);
  const following = nextTasks(root);
  const further = furtherTasks(root);

  function settle(caller, input, registry, waveCap = 6) {
    const finished = [];
    let peak = 0;
    const cap = Math.max(1, Math.min(6, Number(waveCap) || 6));
    for (let guard = 0; guard < 24; guard += 1) {
      const ready = queue.list().filter((task) => task.kind === "army" && task.state === "QUEUED" && registry.has(task.id)).sort((left, right) => (right.payload.priority || 0) - (left.payload.priority || 0));
      if (!ready.length) break;
      const wave = [];
      for (const task of ready) {
        if (wave.length >= cap || queue.runningCount() >= cap) break;
        const army = registry.get(task.id);
        const assigned = factory.assign({ specialty: task.specialty, department: task.department, taskKind: task.department, permissions: ["task.execute", "memory.read"] });
        if (!assigned.ok) continue;
        const leased = queue.lease({ agentId: assigned.agent.id, taskId: task.id });
        if (!leased.ok) {
          factory.release(assigned.agent.id);
          continue;
        }
        wave.push({ army, agent: assigned.agent, task: leased.task });
      }
      peak = Math.max(peak, queue.runningCount());
      if (!wave.length) break;
      for (const item of wave) {
        let output;
        const lesson = memory && typeof memory.repeatBlocked === "function"
          ? memory.repeatBlocked(caller, { scope: "department.chain", key: item.task.idempotencyKey })
          : null;
        const repeated = repeatDecision(lesson);
        if (repeated.skip) {
          output = classifyException({ code: repeated.code }, item.task.attempts);
        } else {
          try {
            output = item.army.run(input);
          } catch (error) {
            output = classifyException(error, item.task.attempts);
          }
        }
        const locks = output.catalogWrite !== true && output.commercialStarted !== true && output.chargeable !== true && output.posted !== true && output.moved !== true && output.liveShipment !== true && output.labelCreated !== true && output.filed !== true && output.sent !== true && output.applied !== true;
        const qa = review({ producerId: item.agent.id, reviewerId: "qa_independent", result: { tests: [{ name: `unit:${item.army.id}`, passed: output.ok === true && locks }], catalogWrite: false } });
        const securityReview = esatReview({ producerId: item.agent.id, departmentId: item.army.id, proposal: { catalogWrite: false, commercialStarted: false, chargeable: false, orderSent: false } });
        const passed = output.ok === true && locks && qa.status === "PASS" && securityReview.ok === true;
        if (!passed) {
          if (memory) memory.recordFailure(caller, { scope: "department.chain", key: item.task.idempotencyKey, reason: output.code, department: item.army.id });
          if (output.retry === false && typeof queue.park === "function") {
            const status = output.code === "HUMAN_APPROVAL_REQUIRED" || output.code === "COMMERCIAL_BLOCKED" ? "WAITING_APPROVAL" : "BLOCKED";
            const parked = queue.park(item.agent.id, item.task.id, status, output.code);
            if (!parked.ok) queue.fail(item.agent.id, item.task.id, output.code);
          } else {
            queue.fail(item.agent.id, item.task.id, output.code);
          }
        } else {
          queue.complete(item.agent.id, item.task.id, { code: output.code, catalogWrite: false, commercialStarted: false, chargeable: false });
        }
        factory.recordResult(item.agent.id, passed ? "completed" : "failed");
        factory.release(item.agent.id);
        const settledState = queue.get(item.task.id)?.state;
        const settledCode = passed
          ? output.code
          : settledState === "FAILED"
            ? "EXPERT_QUEUE"
            : settledState === "BLOCKED" || settledState === "WAITING_APPROVAL"
              ? settledState
              : "RETRY";
        finished.push({ army: item.army.id, task: item.task.id, code: settledCode, qa: qa.status, security: securityReview.code, passed });
      }
    }
    return { finished, peak };
  }

  function enqueueSet(specs, idFor) {
    for (const task of [...specs].sort((left, right) => right.priority - left.priority)) {
      const agent = factory.pick(task.specialty);
      if (!agent) return { ok: false, code: "NO_AGENT", army: task.id };
      queue.enqueue({
        id: idFor(task),
        kind: "army",
        department: task.department,
        specialty: task.specialty,
        assignee: agent.id,
        idempotencyKey: task.idempotencyKey,
        ownedFiles: task.files,
        payload: { acceptance: task.acceptance, catalogWrite: false, priority: task.priority },
      });
    }
    return { ok: true };
  }

  function run(caller, input = {}) {
    const auth = security.authorize(caller, "task.assign");
    if (!auth.ok) return { ok: false, code: auth.code, catalogWrite: false, commercialStarted: false, chargeable: false };
    const registry = new Map();
    const queued = enqueueSet(tasks.map((task) => ({ ...task, idempotencyKey: `army:${task.id}`, acceptance: `${task.id} stays non-commercial` })), (task) => `army-${task.id}`);
    if (!queued.ok) return { ...queued, catalogWrite: false };
    for (const task of tasks) registry.set(`army-${task.id}`, task);
    const settled = settle(caller, input, registry);
    const finished = settled.finished;
    const peak = settled.peak;
    const armies = queue.list().filter((task) => registry.has(task.id));
    const report = {
      ok: armies.filter((task) => task.state === "COMPLETED").length === tasks.length,
      code: "ARMY_REPORT",
      at: new Date().toISOString(),
      activeArmies: tasks.length,
      capacity: factory.maxConcurrent,
      peakConcurrent: peak,
      busy: factory.busyCount(),
      completed: armies.filter((task) => task.state === "COMPLETED").map((task) => task.department),
      retry: armies.filter((task) => task.state === "QUEUED").map((task) => task.department),
      expert: armies.filter((task) => task.state === "FAILED").map((task) => task.department),
      steps: finished,
      translationBlocked: false,
      locks: { catalogWrite: false, commercialStarted: false, chargeable: false, liveCutover: false },
    };
    return report;
  }

  function protectTranslation(caller) {
    const auth = security.authorize(caller, "task.assign");
    if (!auth.ok) return { ok: false, code: auth.code, catalogWrite: false };
    const agent = factory.pick("translation");
    if (!agent) return { ok: false, code: "NO_AGENT", catalogWrite: false };
    queue.enqueue({
      id: "translation-guard",
      kind: "translation",
      department: "translation",
      specialty: "translation",
      assignee: agent.id,
      idempotencyKey: "translation:approved-guard",
      ownedFiles: ["translation/approved"],
      payload: { acceptance: "approved translation text stays unchanged", catalogWrite: false },
    });
    const task = queue.get("translation-guard");
    if (!task || task.state === "COMPLETED") return { ok: true, code: "ALREADY_PRESENT", state: task ? task.state : "MISSING" };
    if (task.state === "FAILED") return { ok: false, code: "EXPERT_QUEUE", state: "FAILED" };
    const assigned = factory.assign({ specialty: "translation", department: "translation", taskKind: "translation", permissions: ["task.execute", "memory.read"] });
    if (!assigned.ok) return { ok: false, code: assigned.code, catalogWrite: false };
    const leased = queue.lease({ agentId: assigned.agent.id, taskId: task.id });
    if (!leased.ok) {
      factory.release(assigned.agent.id);
      return { ok: false, code: leased.code, catalogWrite: false };
    }
    const output = guardApprovedTranslation({ status: "ONAYLANDI", text: "Bremsbelag" }, { text: "Bremsbelag" });
    const qa = review({ producerId: assigned.agent.id, reviewerId: "qa_independent", result: { tests: [{ name: "unit:translation-guard", passed: output.ok === true && output.applied === false && output.catalogWrite === false }], catalogWrite: false } });
    const securityReview = esatReview({ producerId: assigned.agent.id, departmentId: "translation", proposal: { catalogWrite: false, commercialStarted: false, chargeable: false, orderSent: false } });
    const passed = output.code === "TRANSLATION_GUARD_PASS" && qa.status === "PASS" && securityReview.ok === true;
    if (passed) queue.complete(assigned.agent.id, task.id, { code: output.code, catalogWrite: false });
    else queue.fail(assigned.agent.id, task.id, output.code);
    factory.release(assigned.agent.id);
    return { ok: passed, code: passed ? output.code : "RETRY", qa: qa.status, security: securityReview.code, catalogWrite: false };
  }

  function advance(caller, input = {}) {
    const translation = protectTranslation(caller);
    const first = run(caller, input);
    const created = [];
    const skipped = [];
    for (const task of following) {
      const prior = queue.get(`army-${task.id}`);
      if (!prior || prior.state !== "COMPLETED") {
        skipped.push({ id: task.id, code: "DEPENDENCY_OPEN" });
        continue;
      }
      const key = `army:${task.id}:next`;
      const present = queue.list().some((item) => item.idempotencyKey === key);
      if (present) {
        skipped.push({ id: task.id, code: "ALREADY_PRESENT" });
        continue;
      }
      created.push(task.id);
    }
    if (created.length) {
      const specs = following.filter((task) => created.includes(task.id)).map((task) => ({ ...task, idempotencyKey: `army:${task.id}:next`, acceptance: `${task.id} next function stays non-commercial` }));
      const queued = enqueueSet(specs, (task) => `army-next-${task.id}`);
      if (!queued.ok) return { ok: false, code: queued.code, translation, first, catalogWrite: false };
    }
    const registry = new Map(following.map((task) => [`army-next-${task.id}`, task]));
    const second = settle(caller, input, registry);
    const again = [];
    for (const task of following) {
      if (!queue.list().some((item) => item.idempotencyKey === `army:${task.id}:next`)) again.push(task.id);
    }
    const nextCompleted = queue.list().filter((task) => task.id.startsWith("army-next-") && task.state === "COMPLETED").map((task) => task.department);
    return {
      ok: first.ok === true && again.length === 0 && nextCompleted.length === following.length && translation.ok === true,
      code: again.length === 0 && created.length === 0 ? "SCAN_IDLE" : "ARMY_ADVANCED",
      translation,
      first,
      created,
      skipped,
      rescanCreated: again,
      nextCompleted,
      steps: second.finished,
      peakConcurrent: Math.max(first.peakConcurrent || 0, second.peak),
      busy: factory.busyCount(),
      catalogWrite: false,
      commercialStarted: false,
      chargeable: false,
    };
  }

  function continueCampaign(caller, input = {}) {
    const auth = security.authorize(caller, "task.assign");
    if (!auth.ok) return { ok: false, code: auth.code, catalogWrite: false, commercialStarted: false, chargeable: false };
    const created = [];
    const skipped = [];
    for (const task of further) {
      const prior = queue.get(`army-next-${task.id}`);
      if (!prior || prior.state !== "COMPLETED") {
        skipped.push({ id: task.id, code: "DEPENDENCY_OPEN" });
        continue;
      }
      const key = `army:${task.id}:further`;
      if (queue.list().some((item) => item.idempotencyKey === key)) {
        skipped.push({ id: task.id, code: "ALREADY_PRESENT" });
        continue;
      }
      created.push(task.id);
    }
    if (created.length) {
      const specs = further.filter((task) => created.includes(task.id)).map((task) => ({
        ...task,
        idempotencyKey: `army:${task.id}:further`,
        acceptance: `${task.id} further function stays non-commercial`,
      }));
      const queued = enqueueSet(specs, (task) => `army-further-${task.id}`);
      if (!queued.ok) return { ok: false, code: queued.code, created, catalogWrite: false };
    }
    const registry = new Map(further.map((task) => [`army-further-${task.id}`, task]));
    const third = settle(caller, input, registry);
    const open = further.filter((task) => !queue.list().some((item) => item.idempotencyKey === `army:${task.id}:further`)).map((task) => task.id);
    const completed = queue.list().filter((task) => task.id.startsWith("army-further-") && task.state === "COMPLETED").map((task) => task.department);
    return {
      ok: open.length === 0 && completed.length === further.length,
      code: created.length ? "ARMY_CONTINUED" : open.length ? "DEPENDENCY_OPEN" : "SCAN_IDLE",
      created,
      skipped,
      completed,
      steps: third.finished,
      peakConcurrent: third.peak,
      busy: factory.busyCount(),
      catalogWrite: false,
      commercialStarted: false,
      chargeable: false,
    };
  }

  function drain(caller, { waveCap = 4, input = {} } = {}) {
    const auth = security.authorize(caller, "task.assign");
    if (!auth.ok) return { ok: false, code: auth.code, catalogWrite: false, commercialStarted: false, chargeable: false };
    const cap = Math.max(1, Math.min(6, Number(waveCap) || 4));
    const stages = [
      { name: "wave-1", specs: tasks, idFor: (task) => `army-${task.id}`, key: (task) => `army:${task.id}`, ready: () => true },
      { name: "wave-2", specs: following, idFor: (task) => `army-next-${task.id}`, key: (task) => `army:${task.id}:next`, ready: (task) => queue.get(`army-${task.id}`)?.state === "COMPLETED" },
      { name: "wave-3", specs: further, idFor: (task) => `army-further-${task.id}`, key: (task) => `army:${task.id}:further`, ready: (task) => queue.get(`army-next-${task.id}`)?.state === "COMPLETED" },
    ];
    const steps = [];
    let peak = 0;
    for (let guard = 0; guard < 8; guard += 1) {
      const registry = new Map();
      for (const stage of stages) {
        const admit = [];
        for (const task of stage.specs) {
          registry.set(stage.idFor(task), task);
          const key = stage.key(task);
          if (!stage.ready(task) || queue.list().some((item) => item.idempotencyKey === key)) continue;
          admit.push({ ...task, idempotencyKey: key, acceptance: `${task.id} stays non-commercial` });
        }
        if (admit.length) {
          const queued = enqueueSet(admit, (task) => stage.idFor(task));
          if (!queued.ok) return { ok: false, code: queued.code, steps, catalogWrite: false };
        }
      }
      const settled = settle(caller, input, registry, cap);
      peak = Math.max(peak, settled.peak);
      steps.push(...settled.finished);
      const open = stages.some((stage) => stage.specs.some((task) => queue.list().find((item) => item.idempotencyKey === stage.key(task))?.state !== "COMPLETED"));
      if (!open) break;
    }
    const translation = protectTranslation(caller);
    const waiting = [];
    for (const stage of stages) {
      for (const task of stage.specs) {
        const row = queue.list().find((item) => item.idempotencyKey === stage.key(task));
        if (!row || row.state !== "COMPLETED") {
          waiting.push({
            army: task.id,
            stage: stage.name,
            state: row?.state || "MISSING",
            reason: stage.ready(task) ? (row?.state === "FAILED" ? "EXPERT_QUEUE" : "UNFINISHED") : "DEPENDENCY_OPEN",
            owner: row?.assignee || null,
          });
        }
      }
    }
    return {
      ok: waiting.length === 0 && translation.ok === true && peak <= cap,
      code: waiting.length ? "DESK_WAITING" : "DESK_DRAINED",
      waveCap: cap,
      policyCap: 6,
      peakConcurrent: peak,
      busy: factory.busyCount(),
      steps,
      waiting,
      translation,
      catalogWrite: false,
      commercialStarted: false,
      chargeable: false,
    };
  }

  return { run, advance, continueCampaign, drain, tasks, tecdocReadiness, stockAlert, simulateSepa, quoteCarriers, readViewport };
}

const BLOCKED_EXCEPTIONS = new Set([
  "MODEL_NOT_INSTALLED",
  "COMMERCIAL_BLOCKED",
  "LIVE_PID_FORBIDDEN",
  "CATALOG_WRITE_NOT_ARMED",
  "HUMAN_APPROVAL_REQUIRED",
]);

function repeatDecision(lesson) {
  const code = String(lesson && lesson.lesson || "");
  if (!lesson || lesson.blocked !== true || !BLOCKED_EXCEPTIONS.has(code)) return { skip: false };
  return { skip: true, code };
}

function classifyException(error, attempts = 1) {
  const token = String(error && error.code || "").trim();
  const known = BLOCKED_EXCEPTIONS.has(token);
  const count = Number.isInteger(attempts) && attempts > 0 ? attempts : 1;
  return {
    ok: false,
    code: known ? token : "ARMY_EXCEPTION",
    rootCause: known ? token : "UNCLASSIFIED",
    attempts: count,
    retry: !known && count < 3,
    catalogWrite: false,
    commercialStarted: false,
    chargeable: false,
    processTouched: false,
  };
}

module.exports = { createArmyDesk, classifyException, repeatDecision, CARRIERS };
