"use strict";

const { suggestPlacement } = require("../../buzzardNative/core/specialists/categoryEngine");
const { review } = require("../autonomy/qa");
const { createProductDraft } = require("./productDraft");
const { draftPrice } = require("./priceDraft");
const { draftStock } = require("./stockDraft");
const { draftCustomerReply } = require("./customerDraft");
const { reviewCustoms } = require("./customsDraft");
const { checkLocaleSlots } = require("./localeSlots");
const { esatReview } = require("./securityReview");
const { draftSeo, draftMarketing } = require("./seoMarketing");
const { intakeSupplierFeed, matchSupplierPrice } = require("./supplierIntake");
const { simulateOrder } = require("./orderSimulation");
const { analyzeScenarios } = require("./analyticsDraft");
const { sampleChain } = require("./flow");

const OPEN_GAPS = Object.freeze([
  {
    id: "gap-order-execution",
    priority: 1,
    human: true,
    commercial: true,
    department: "security",
    specialty: "security",
    acceptance: "Sales, payment, purchase, and shipping stay closed",
  },
  {
    id: "gap-tablet-layout",
    priority: 2,
    department: "product",
    specialty: "product",
    acceptance: "A viewport test covers the changed tablet layout",
  },
]);

function createOrchestratedChain({ security, queue, factory, memory }) {
  function remember(caller, chainId, department, value, source) {
    return memory.write(caller, {
      scope: "department.chain",
      key: `${chainId}:${department}`,
      value,
      retention: "VERIFIED",
      department,
      source,
      confidence: 0.9,
    });
  }

  function settle(agent, caller, chainId, department, accepted, priorId) {
    const queued = queue.enqueue({
      kind: department,
      department: agent.department,
      specialty: agent.specialty,
      assignee: agent.id,
      idempotencyKey: `${chainId}:${department}`,
      dependsOn: priorId ? [priorId] : [],
      maxAttempts: 3,
      payload: { acceptance: accepted.acceptance, catalogWrite: false },
    });
    if (queued.duplicate && queued.task.state === "COMPLETED") return { ok: true, skipped: true, task: queued.task };
    if (queued.duplicate && queued.task.state === "FAILED") return { ok: false, code: "EXPERT_QUEUE", task: queued.task };
    const leased = queue.lease({ agentId: agent.id, taskId: queued.task.id });
    if (!leased.ok) return { ok: false, code: leased.code, task: queued.task };
    if (!accepted.ok) {
      memory.recordFailure(caller, { scope: "department.chain", key: `${chainId}:${department}`, reason: accepted.code, department });
      const failed = queue.fail(agent.id, leased.task.id, accepted.code);
      return { ok: false, code: failed.task.state === "FAILED" ? "EXPERT_QUEUE" : "CHAIN_STOPPED", task: failed.task };
    }
    const done = queue.complete(agent.id, leased.task.id, {
      code: accepted.code,
      catalogWrite: false,
      commercialStarted: false,
      chargeable: false,
    });
    return { ok: true, skipped: false, task: done.task };
  }

  function run(caller, input = {}) {
    const auth = security.authorize(caller, "task.assign");
    if (!auth.ok) return { ok: false, code: auth.code, catalogWrite: false, commercialStarted: false, chargeable: false };
    const chainId = input.chainId || "department-chain";
    const data = input.chain || sampleChain();
    const carried = {};
    const steps = [];
    const held = [];
    let priorId = null;
    let stopped = null;

    function step(spec) {
      if (stopped) return;
      const existing = queue.list().find((task) => task.idempotencyKey === `${chainId}:${spec.department}`) || null;
      if (existing && existing.state === "COMPLETED") {
        steps.push({
          department: spec.department,
          agentId: existing.assignee,
          code: existing.output?.code || "COMPLETED",
          taskId: existing.id,
          skipped: true,
        });
        if (spec.department === "product") carried.productAgentId = existing.assignee;
        if (spec.department === "security") carried.security = { code: existing.output?.code || "ESAT_PASS", independent: true };
        priorId = existing.id;
        return;
      }
      if (existing && existing.state === "FAILED") {
        stopped = { code: "EXPERT_QUEUE", department: spec.department };
        steps.push({ department: spec.department, agentId: existing.assignee, code: "EXPERT_QUEUE", taskId: existing.id });
        return;
      }
      const assigned = factory.assign({
        specialty: spec.specialty,
        department: spec.agentDepartment,
        taskKind: spec.department,
        permissions: ["task.execute", "memory.read"],
      });
      if (!assigned.ok) {
        stopped = { code: assigned.code, department: spec.department };
        return;
      }
      held.push(assigned.agent.id);
      const output = spec.run(assigned.agent);
      const accepted = spec.accept(output);
      const settled = settle(assigned.agent, caller, chainId, spec.department, accepted, priorId);
      factory.recordResult(assigned.agent.id, settled.ok ? "completed" : "failed");
      factory.release(assigned.agent.id);
      steps.push({
        department: spec.department,
        agentId: assigned.agent.id,
        code: settled.ok ? accepted.code : settled.code,
        taskId: settled.task ? settled.task.id : null,
      });
      if (!settled.ok) {
        stopped = { code: settled.code, department: spec.department };
        return;
      }
      if (!settled.skipped) {
        const stored = remember(caller, chainId, spec.department, spec.memory(output), spec.source);
        if (!stored.ok) {
          stopped = { code: stored.code, department: spec.department };
          return;
        }
      }
      spec.keep(output, assigned.agent);
      priorId = settled.task.id;
    }

    try {
      if (input.beside) {
        const assignee = factory.pick(input.beside.specialty || "product");
        queue.enqueue({
          id: input.beside.id,
          kind: input.beside.kind || "work",
          department: input.beside.department || "product",
          specialty: input.beside.specialty || "product",
          assignee: assignee ? assignee.id : null,
          idempotencyKey: input.beside.id,
          dependsOn: [],
          payload: input.beside.payload || {},
        });
      }
      step({
        department: "category",
        specialty: "category",
        agentDepartment: "category",
        source: "categoryEngine",
        run: () => suggestPlacement({ actorId: "category_ai", sku: data.product.sku, hint: data.product.categoryId }),
        accept: (output) => ({
          ok: output.ok === true && Boolean(output.suggested) && output.applyLive === false && output.catalogWrite !== true,
          code: output.rejectedRetired ? "CATEGORY_RETIRED" : output.suggested ? "CATEGORY_MATCHED" : "CATEGORY_UNMATCHED",
          acceptance: "Active category suggestion with applyLive false",
        }),
        memory: (output) => ({ categoryId: output.suggested, applyLive: false }),
        keep: (output) => { carried.categoryId = output.suggested; },
      });
      step({
        department: "product",
        specialty: "product",
        agentDepartment: "product",
        source: "productDraft",
        run: (agent) => {
          const remembered = memory.recall(agent, { scope: "department.chain", key: `${chainId}:category`, minConfidence: 0.5 });
          if (!remembered.ok || remembered.entry.status === "DRAFT") return { ok: false, code: remembered.code || "STALE_MEMORY", catalogWrite: false };
          return createProductDraft({ ...data.product, categoryId: remembered.entry.value.categoryId });
        },
        accept: (output) => ({
          ok: output.ok === true && output.code === "PRODUCT_DRAFT_READY" && output.catalogWrite === false,
          code: output.code || "PRODUCT_DRAFT_INCOMPLETE",
          acceptance: "Draft product matches the verified category and writes no catalog",
        }),
        memory: (output) => ({ sku: output.draft.sku, title: output.draft.title, categoryId: output.draft.categorySuggestion }),
        keep: (output, agent) => { carried.product = output.draft; carried.productAgentId = agent.id; },
      });
      step({
        department: "supplier",
        specialty: "supplier",
        agentDepartment: "supplier",
        source: "supplierIntake",
        run: (agent) => {
          const remembered = memory.recall(agent, { scope: "department.chain", key: `${chainId}:product`, minConfidence: 0.5 });
          if (!remembered.ok) return { ok: false, code: remembered.code, catalogWrite: false, orderSent: false, network: false, shownAsExact: false };
          const feed = intakeSupplierFeed(data.supplier || {});
          const matched = (feed.normalized || []).find((row) => row.sku === remembered.entry.value.sku);
          if (!matched) return { ...feed, ok: false, code: "SUPPLIER_SKU_MISMATCH" };
          return { ...feed, matched };
        },
        accept: (output) => ({
          ok: output.ok === true && output.code === "SUPPLIER_FEED_DRAFT" && output.catalogWrite === false && output.orderSent === false && output.network === false && output.shownAsExact === false && output.matched && output.matched.stale === false,
          code: output.code,
          acceptance: "Local supplier rows match the product SKU and stay out of the catalog",
        }),
        memory: (output) => ({
          sku: output.matched.sku,
          variant: output.matched.variant,
          gtin: output.matched.gtin,
          currency: output.matched.currency,
          updatedAt: output.matched.updatedAt,
          stale: false,
          shownAsExact: false,
        }),
        keep: (output) => { carried.supplier = output.matched; },
      });
      step({
        department: "seo",
        specialty: "seo",
        agentDepartment: "seo",
        source: "seoEngine",
        run: () => draftSeo({
          sku: carried.product.sku,
          title: carried.product.title,
          description: carried.product.description,
          locales: carried.product.locales,
        }),
        accept: (output) => ({
          ok: output.ok === true && output.livePublish === false && output.chargeable === false,
          code: output.code,
          acceptance: "SEO draft stays unpublished and non-chargeable",
        }),
        memory: (output) => ({ code: output.code, canonical: output.canonical, livePublish: false }),
        keep: (output) => { carried.seo = output; },
      });
      step({
        department: "marketing",
        specialty: "marketing",
        agentDepartment: "marketing",
        source: "marketingDraft",
        run: () => draftMarketing({
          title: carried.product.title,
          description: carried.product.description,
          category: carried.categoryId,
          locale: "de",
          country: "DE",
          seoCode: carried.seo.code,
          claims: [carried.product.title],
        }),
        accept: (output) => ({
          ok: output.ok === true && output.spend === false && output.published === false && output.accountLinked === false && output.pieces.length === 4 && new Set(output.pieces.map((piece) => piece.role)).size === 2 && output.pieces.every((piece) => piece.locale === "de" && piece.country === "DE" && piece.brand === "black-gold"),
          code: output.code,
          acceptance: "Marketing drafts keep persona roles apart and spend nothing",
        }),
        memory: (output) => ({ code: output.code, locale: output.locale, country: output.country, spend: false, published: false }),
        keep: () => {},
      });
      step({
        department: "price",
        specialty: "price",
        agentDepartment: "price",
        source: "pricingEngine",
        run: (agent) => {
          const remembered = memory.recall(agent, { scope: "department.chain", key: `${chainId}:supplier`, minConfidence: 0.5 });
          if (!remembered.ok) return { ok: false, code: remembered.code, chargeable: false, salesEnabled: false };
          const matched = matchSupplierPrice(remembered.entry.value, data.price);
          if (!matched.ok) return { ok: false, code: matched.code, chargeable: false, salesEnabled: false };
          return draftPrice(data.price);
        },
        accept: (output) => ({
          ok: output.ok === true && output.chargeable === false && output.salesEnabled === false && output.code === "VAT_UNVERIFIED",
          code: output.code,
          acceptance: "Unverified VAT is not chargeable and sales stay closed",
        }),
        memory: (output) => ({ code: output.code, chargeable: false, currency: output.currency, sku: data.price.sku, variant: data.price.variant }),
        keep: () => {},
      });
      step({
        department: "stock",
        specialty: "stock",
        agentDepartment: "stock",
        source: "stockEngine",
        run: () => draftStock(data.stock),
        accept: (output) => ({
          ok: output.code === "STOCK_DRAFT" && output.purchaseStarted === false && output.shownAsExact === false && output.buy && output.buy.ok === false,
          code: output.code,
          acceptance: "Fresh stock stays a draft and is not purchased",
        }),
        memory: (output) => ({ code: output.code, shownAsExact: false, purchaseStarted: false }),
        keep: () => {},
      });
      step({
        department: "customs",
        specialty: "customs",
        agentDepartment: "customs",
        source: "customsDraft",
        run: () => reviewCustoms(data.customs),
        accept: (output) => ({
          ok: output.filed === false && output.sanctions === "SANCTIONS_UNVERIFIED" && output.compliant === false && output.missing.length === 0 && output.missingDocuments.length === 0,
          code: output.code,
          acceptance: "Customs hint is not a filing and sanctions stay unverified",
        }),
        memory: (output) => ({ code: output.code, filed: false, sanctions: output.sanctions }),
        keep: () => {},
      });
      step({
        department: "customer",
        specialty: "customer",
        agentDepartment: "customer",
        source: "customerDraft",
        run: () => draftCustomerReply(data.customer),
        accept: (output) => ({
          ok: output.code === "CUSTOMER_DRAFT" && output.sent === false && output.actionPerformed === false,
          code: output.code,
          acceptance: "Customer reply stays a draft and performs no action",
        }),
        memory: (output) => ({ kind: output.kind, code: output.code, sent: false }),
        keep: () => {},
      });
      step({
        department: "locale",
        specialty: "translation",
        agentDepartment: "translation",
        source: "localeSlots",
        run: () => checkLocaleSlots(data.locales),
        accept: (output) => ({
          ok: output.ok === true && output.localeCount === 30 && output.targetCount === 29 && output.slots.lb && output.slots.lb.autoPass === false && output.c01Write === false,
          code: output.code,
          acceptance: "Thirty locale slots stay checked and weak locales do not auto-pass",
        }),
        memory: (output) => ({ localeCount: output.localeCount, rtl: output.rtl, c01Write: false }),
        keep: () => {},
      });
      step({
        department: "order_simulation",
        specialty: "order",
        agentDepartment: "order",
        source: "orderSimulation",
        run: (agent) => {
          const supplier = memory.recall(agent, { scope: "department.chain", key: `${chainId}:supplier`, minConfidence: 0.5 });
          const price = memory.recall(agent, { scope: "department.chain", key: `${chainId}:price`, minConfidence: 0.5 });
          const stock = memory.recall(agent, { scope: "department.chain", key: `${chainId}:stock`, minConfidence: 0.5 });
          if (!supplier.ok || !price.ok || !stock.ok) {
            return { ok: false, code: "MEMORY_CONTRACT_MISSING", realOrder: false, chargeable: false, orderSent: false, purchaseStarted: false, paymentStarted: false, shipmentCreated: false, catalogWrite: false, commercialStarted: false };
          }
          return simulateOrder({
            sku: carried.product.sku,
            variant: data.price.variant,
            supplierSku: supplier.entry.value.sku,
            supplierVariant: supplier.entry.value.variant,
            vatVerified: false,
            priceCode: price.entry.value.code,
            chargeable: price.entry.value.chargeable,
            stockCode: stock.entry.value.code,
            shownAsExact: stock.entry.value.shownAsExact,
            stale: supplier.entry.value.stale,
            shippingCost: data.price.shippingCost,
          });
        },
        accept: (output) => ({
          ok: output.ok === true && output.code === "ORDER_SIMULATION" && output.realOrder === false && output.chargeable === false && output.vat === "VAT_UNVERIFIED" && output.orderSent === false && output.purchaseStarted === false && output.paymentStarted === false && output.shipmentCreated === false && output.catalogWrite === false,
          code: output.code,
          acceptance: "Order simulation never charges, buys, ships, or files a supplier order",
        }),
        memory: (output) => ({ code: output.code, realOrder: false, chargeable: false, vat: output.vat }),
        keep: () => {},
      });
      step({
        department: "security",
        specialty: "security",
        agentDepartment: "security",
        source: "esatReview",
        run: () => esatReview({
          producerId: carried.productAgentId,
          departmentId: "product",
          taskIds: steps.map((item) => item.taskId).filter(Boolean),
          proposal: { catalogWrite: false, commercialStarted: false, chargeable: false, orderSent: false },
        }),
        accept: (output) => ({
          ok: output.ok === true && output.code === "ESAT_PASS" && output.independent === true,
          code: output.code,
          acceptance: "Esat reviews the chain independently of the producing agent",
        }),
        memory: (output) => ({ code: output.code, independent: true }),
        keep: (output) => { carried.security = output; },
      });
      step({
        department: "analytics",
        specialty: "analytics",
        agentDepartment: "analytics",
        source: "analyticsDraft",
        run: () => analyzeScenarios(data.analytics),
        accept: (output) => ({
          ok: output.source === "SIMULATION" && output.realSalesConnected === false,
          code: output.code,
          acceptance: "Analytics without real sales stay labeled SIMULATION",
        }),
        memory: (output) => ({ source: output.source, realSalesConnected: false }),
        keep: () => {},
      });
      if (stopped) {
        return { ok: false, code: stopped.code, stopped, steps, catalogWrite: false, commercialStarted: false, chargeable: false };
      }
      const qa = review({
        producerId: carried.productAgentId,
        reviewerId: "qa_independent",
        result: {
          tests: steps.map((item) => ({ name: `unit:${item.department}`, passed: true })),
          catalogWrite: false,
          commercial: false,
        },
      });
      if (qa.status !== "PASS") {
        return { ok: false, code: "QA_FAIL", qa, steps, catalogWrite: false, commercialStarted: false, chargeable: false };
      }
      return {
        ok: true,
        code: "CHAIN_READY",
        steps,
        qa,
        security: carried.security,
        catalogWrite: false,
        commercialStarted: false,
        chargeable: false,
      };
    } finally {
      for (const id of held) factory.release(id);
    }
  }

  return { run };
}

function scanDepartmentGaps({ security, queue }, caller, gaps = OPEN_GAPS) {
  const auth = security.authorize(caller, "task.assign");
  if (!auth.ok) return { ok: false, code: auth.code, catalogWrite: false };
  const known = new Set(queue.list().map((task) => task.idempotencyKey || task.id));
  const created = [];
  const skipped = [];
  const ordered = [...gaps].sort((left, right) => (right.priority || 0) - (left.priority || 0));
  for (const gap of ordered) {
    if (!gap || !gap.id || !gap.acceptance) {
      skipped.push({ id: gap?.id || null, code: "ACCEPTANCE_REQUIRED" });
      continue;
    }
    if (known.has(gap.id)) {
      skipped.push({ id: gap.id, code: "ALREADY_PRESENT" });
      continue;
    }
    if (created.length >= 3) {
      skipped.push({ id: gap.id, code: "SCAN_CAP" });
      continue;
    }
    const queued = queue.enqueue({
      id: gap.id,
      kind: gap.human || gap.commercial ? "human" : (gap.kind || "work"),
      department: gap.department || null,
      specialty: gap.specialty || gap.department || null,
      idempotencyKey: gap.id,
      dependsOn: gap.dependsOn || [],
      payload: { acceptance: gap.acceptance, priority: gap.priority || 0, expert: Boolean(gap.human || gap.commercial) },
    });
    known.add(gap.id);
    created.push({ id: gap.id, duplicate: queued.duplicate === true, expert: Boolean(gap.human || gap.commercial) });
  }
  return { ok: true, created, skipped, catalogWrite: false, commercialStarted: false };
}

module.exports = { createOrchestratedChain, scanDepartmentGaps, OPEN_GAPS };
