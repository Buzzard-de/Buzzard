"use strict";

const { isRetiredCategory } = require("./contract");
const { translate } = require("./translation/engine");
const { runDepartmentChain } = require("./departments/flow");
const { reviewLocaleBoard } = require("./translation/localeBoard");
const { redact } = require("./departments/customerDraft");
const { scriptOf, pageMarkupContract, phonePageContract, phoneCommerceContract, phoneDeskContract, phoneHelpContract } = require("./armies/continue");
const { postJournal, advanceOrder, planCarrierReturn, tabletContract, phoneContract } = require("./armies/campaign");

const DEPARTMENTS = [
  { id: "translation", specialty: "translation", commercial: false, live: "WORKING" },
  { id: "product", specialty: "product", commercial: false, live: "WORKING" },
  { id: "category", specialty: "category", commercial: false, live: "WORKING" },
  { id: "seo", specialty: "seo", commercial: false, live: "WORKING" },
  { id: "marketing", specialty: "marketing", commercial: false, live: "WORKING" },
  { id: "customer", specialty: "customer", commercial: false, live: "WORKING" },
  { id: "supplier", specialty: "supplier", commercial: false, live: "WORKING" },
  { id: "customs", specialty: "customs", commercial: false, live: "WORKING" },
  { id: "price", specialty: "price", commercial: false, live: "WORKING" },
  { id: "stock", specialty: "stock", commercial: false, live: "WORKING" },
  { id: "security", specialty: "security", commercial: false, live: "WORKING" },
  { id: "order", specialty: "order", commercial: false, live: "WORKING" },
  { id: "finance", specialty: "finance", commercial: false, live: "WORKING" },
  { id: "logistics", specialty: "logistics", commercial: false, live: "WORKING" },
  { id: "website", specialty: "website", commercial: false, live: "WORKING" },
  { id: "analytics", specialty: "analytics", commercial: false, live: "WORKING" },
];

const COMMERCIAL_ACTIONS = new Set(["buy", "purchase", "pay", "charge", "checkout", "sell", "file", "send", "order"]);

function blockedCommerce(payload) {
  const action = String(payload?.action || "").toLowerCase();
  if (COMMERCIAL_ACTIONS.has(action) || payload?.purchase === true || payload?.buy === true || payload?.charge === true || payload?.send === true) {
    return {
      executed: true,
      performed: false,
      commercialStarted: false,
      code: "COMMERCIAL_BLOCKED",
      proposal: null,
    };
  }
  return null;
}

function slug(value) {
  return String(value || "")
    .normalize("NFKD")
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase()
    .slice(0, 80);
}

function finish(departmentId, result) {
  return { ...result, department: departmentId, catalogWrite: false };
}

function handleCategory(payload) {
  if (isRetiredCategory(payload.categoryId)) {
    return { executed: true, performed: false, commercialStarted: false, code: "RETIRED_EXCLUDED", proposal: null };
  }
  if (!payload.categoryId || !payload.sourceText) {
    return { executed: true, performed: false, commercialStarted: false, code: "CATEGORY_INPUT_REQUIRED", proposal: null };
  }
  if (payload.active === false) {
    return { executed: true, performed: false, commercialStarted: false, code: "CATEGORY_INACTIVE", proposal: null };
  }
  return {
    executed: true,
    performed: true,
    commercialStarted: false,
    code: "CATEGORY_CLASSIFIED",
    proposal: { categoryId: payload.categoryId, label: String(payload.sourceText).trim(), active: true },
  };
}

function handleProduct(payload) {
  const required = ["sku", "title", "categoryId"];
  const missing = required.filter((field) => !String(payload[field] || "").trim());
  const locales = payload.locales && typeof payload.locales === "object" ? payload.locales : {};
  for (const [locale, value] of Object.entries(locales)) {
    const script = scriptOf(locale, value, payload.rtl);
    if (!script.ok) {
      return {
        executed: true,
        performed: false,
        commercialStarted: false,
        code: script.code,
        proposal: { sku: payload.sku || null, locale, catalogWrite: false },
      };
    }
  }
  return {
    executed: true,
    performed: missing.length === 0,
    commercialStarted: false,
    code: missing.length ? "PRODUCT_INCOMPLETE" : "PRODUCT_DRAFT_READY",
    proposal: { sku: payload.sku || null, title: payload.title || null, categoryId: payload.categoryId || null, missing, catalogWrite: false },
  };
}

function handleSeo(payload) {
  if (payload.publish === true) {
    return { executed: true, performed: false, commercialStarted: false, code: "SEO_PUBLISH_BLOCKED", proposal: { published: false } };
  }
  const title = String(payload.title || payload.text || "").trim();
  if (!title) return { executed: true, performed: false, commercialStarted: false, code: "SEO_INPUT_REQUIRED", proposal: null };
  const description = String(payload.description || title).trim().slice(0, 160);
  return {
    executed: true,
    performed: true,
    commercialStarted: false,
    code: "SEO_DRAFT_READY",
    proposal: { title: title.slice(0, 60), description, slug: slug(title), published: false },
  };
}

function handleMarketing(payload) {
  const text = String(payload.text || "").trim();
  if (!text) return { executed: true, performed: false, commercialStarted: false, code: "MARKETING_INPUT_REQUIRED", proposal: null };
  return {
    executed: true,
    performed: true,
    commercialStarted: false,
    code: "MARKETING_DRAFT_READY",
    proposal: { channel: "draft", text, send: false },
  };
}

function handleCustomer(payload) {
  const question = String(payload.text || payload.question || "").trim();
  if (!question) return { executed: true, performed: false, commercialStarted: false, code: "CUSTOMER_INPUT_REQUIRED", proposal: null };
  const redacted = redact(question);
  return {
    executed: true,
    performed: true,
    commercialStarted: false,
    code: "CUSTOMER_DRAFT_READY",
    proposal: { status: "OPEN", reply: `Konu alındı: ${redacted}`, sent: false, containsEmail: redacted.includes("@") },
  };
}

function handleSupplier(payload) {
  if (payload.order === true) {
    return { executed: true, performed: false, commercialStarted: false, code: "COMMERCIAL_BLOCKED", proposal: { orderPlaced: false } };
  }
  const fields = ["name", "country", "categoryId"];
  const missing = fields.filter((field) => !String(payload[field] || "").trim());
  return {
    executed: true,
    performed: missing.length === 0,
    commercialStarted: false,
    code: missing.length ? "SUPPLIER_INCOMPLETE" : "SUPPLIER_REVIEW_ONLY",
    proposal: { name: payload.name || null, country: payload.country || null, missing, orderPlaced: false },
  };
}

function handlePrice(payload) {
  const cost = Number(payload.cost);
  const margin = Number(payload.marginPercent);
  if (!payload.currency || !Number.isFinite(cost) || !Number.isFinite(margin)) {
    return { executed: true, performed: false, commercialStarted: false, code: "PRICE_INPUT_REQUIRED", proposal: null };
  }
  if (margin < 0 || margin > 80) {
    return { executed: true, performed: false, commercialStarted: false, code: "PRICE_MARGIN_REJECTED", proposal: null };
  }
  const amount = Math.round(cost * (1 + margin / 100) * 100) / 100;
  return {
    executed: true,
    performed: true,
    commercialStarted: false,
    code: "PRICE_PROPOSAL_READY",
    proposal: { currency: payload.currency, cost, marginPercent: margin, amount, charged: false },
  };
}

function handleStock(payload) {
  const onHand = Number(payload.onHand);
  const reorderPoint = Number(payload.reorderPoint);
  if (!Number.isInteger(onHand) || !Number.isInteger(reorderPoint) || onHand < 0 || reorderPoint < 0) {
    return { executed: true, performed: false, commercialStarted: false, code: "STOCK_INPUT_REQUIRED", proposal: null };
  }
  const suggestedUnits = onHand < reorderPoint ? reorderPoint - onHand : 0;
  return {
    executed: true,
    performed: true,
    commercialStarted: false,
    code: "STOCK_SUGGESTION_READY",
    proposal: { onHand, reorderPoint, suggestedUnits, purchaseStarted: false },
  };
}

function handleCustoms(payload) {
  if (payload.file === true || payload.submit === true) {
    return { executed: true, performed: false, commercialStarted: false, code: "FILING_BLOCKED", proposal: { filed: false, legalFiling: false } };
  }
  const description = String(payload.description || payload.text || "").trim();
  if (!description) return { executed: true, performed: false, commercialStarted: false, code: "CUSTOMS_INPUT_REQUIRED", proposal: null };
  const hint = /öl|oil|filter|filtre/i.test(description) ? "8421" : null;
  return {
    executed: true,
    performed: true,
    commercialStarted: false,
    code: "CUSTOMS_HINT_READY",
    proposal: { description, hint, filed: false, legalFiling: false },
  };
}

function handleSecurity(payload, security) {
  const denied = security ? security.audit.filter((event) => event.type === "PERMISSION_DENIED").length : 0;
  return {
    executed: true,
    performed: true,
    commercialStarted: false,
    code: "SECURITY_AUDIT_READY",
    proposal: { denials: denied, actor: payload.actor || null, escalationAllowed: false },
  };
}

function simulation(code, proposal) {
  return {
    executed: true,
    performed: true,
    commercialStarted: false,
    code,
    proposal: { ...proposal, catalogWrite: false },
  };
}

function handleFinance(payload = {}) {
  if (payload.post === true || payload.transfer === true || payload.execute === true) {
    return { executed: true, performed: false, commercialStarted: false, code: "COMMERCIAL_BLOCKED", proposal: { posted: false, moved: false, captured: false } };
  }
  if (Array.isArray(payload.lines)) {
    const journal = postJournal(payload);
    return { executed: true, performed: journal.ok === true, commercialStarted: false, code: journal.code, proposal: journal };
  }
  return simulation("FINANCE_SIMULATION", { method: "SEPA", moved: false, captured: false });
}

function handleLogistics(payload = {}) {
  if (payload.label === true || payload.ship === true) {
    return { executed: true, performed: false, commercialStarted: false, code: "SHIPMENT_BLOCKED", proposal: { liveShipment: false, labelCreated: false } };
  }
  if (payload.carrier) {
    const plan = planCarrierReturn(payload);
    return { executed: true, performed: plan.ok === true, commercialStarted: false, code: plan.code, proposal: plan };
  }
  return simulation("LOGISTICS_SIMULATION", { liveShipment: false, labelCreated: false });
}

function handleWebsite(payload = {}) {
  if (payload.publish === true) {
    return { executed: true, performed: false, commercialStarted: false, code: "WEBSITE_PUBLISH_BLOCKED", proposal: { livePublish: false, published: false } };
  }
  if (payload.surface === "phone-help") {
    const help = phoneHelpContract({
      files: payload.pages && typeof payload.pages === "object" ? payload.pages : {},
      css: typeof payload.css === "string" ? payload.css : "",
    });
    return {
      executed: true,
      performed: help.ok === true,
      commercialStarted: false,
      code: help.code,
      proposal: {
        missing: help.missing,
        pages: help.pages,
        livePublish: false,
        published: false,
        visualComplete: false,
        messageSent: false,
        sessionOpened: false,
      },
    };
  }
  if (payload.surface === "phone-desk") {
    const desk = phoneDeskContract({
      files: payload.pages && typeof payload.pages === "object" ? payload.pages : {},
      css: typeof payload.css === "string" ? payload.css : "",
    });
    return {
      executed: true,
      performed: desk.ok === true,
      commercialStarted: false,
      code: desk.code,
      proposal: {
        missing: desk.missing,
        pages: desk.pages,
        livePublish: false,
        published: false,
        visualComplete: false,
        messageSent: false,
        sessionOpened: false,
      },
    };
  }
  if (payload.surface === "phone-commerce") {
    const commerce = phoneCommerceContract({
      files: payload.pages && typeof payload.pages === "object" ? payload.pages : {},
      css: typeof payload.css === "string" ? payload.css : "",
    });
    return {
      executed: true,
      performed: commerce.ok === true,
      commercialStarted: false,
      code: commerce.code,
      proposal: {
        missing: commerce.missing,
        pages: commerce.pages,
        livePublish: false,
        published: false,
        visualComplete: false,
        orderSent: false,
        paymentStarted: false,
      },
    };
  }
  if (payload.viewport === "phone" && payload.pages && typeof payload.pages === "object") {
    const pages = phonePageContract({ files: payload.pages, css: typeof payload.css === "string" ? payload.css : "" });
    return {
      executed: true,
      performed: pages.ok === true,
      commercialStarted: false,
      code: pages.code,
      proposal: { missing: pages.missing, pages: pages.pages, livePublish: false, published: false, visualComplete: false },
    };
  }
  if (payload.viewport === "phone" && typeof payload.css === "string") {
    const phone = phoneContract(payload.css);
    return {
      executed: true,
      performed: phone.ok === true,
      commercialStarted: false,
      code: phone.code,
      proposal: { missing: phone.missing, livePublish: false, published: false },
    };
  }
  if (typeof payload.css === "string") {
    const tablet = tabletContract(payload.css);
    return {
      executed: true,
      performed: tablet.ok === true,
      commercialStarted: false,
      code: tablet.code,
      proposal: { missing: tablet.missing, livePublish: false, published: false },
    };
  }
  if (payload.pages && typeof payload.pages === "object") {
    const pages = pageMarkupContract(payload.pages);
    return {
      executed: true,
      performed: pages.ok === true,
      commercialStarted: false,
      code: pages.code,
      proposal: { missing: pages.missing, livePublish: false, published: false },
    };
  }
  return simulation("WEBSITE_DRAFT", { livePublish: false });
}

function handleOrder(payload = {}) {
  if (payload.event) {
    const moved = advanceOrder({ status: payload.status || "DRAFT" }, payload.event);
    return {
      executed: true,
      performed: moved.ok === true,
      commercialStarted: false,
      code: moved.code,
      proposal: moved,
    };
  }
  return {
    executed: true,
    performed: true,
    commercialStarted: false,
    code: "ORDER_SIMULATION",
    proposal: {
      realOrder: false,
      chargeable: false,
      orderSent: false,
      purchaseStarted: false,
      paymentStarted: false,
      shipmentCreated: false,
      catalogWrite: false,
    },
  };
}

function handleAnalytics(payload) {
  const events = Array.isArray(payload.events) ? payload.events : [];
  const byDepartment = {};
  for (const event of events) {
    const key = event.department || "unknown";
    byDepartment[key] = (byDepartment[key] || 0) + 1;
  }
  return {
    executed: true,
    performed: true,
    commercialStarted: false,
    code: "ANALYTICS_REPORT_READY",
    proposal: { events: events.length, byDepartment, exported: false },
  };
}

function createDepartments({ languages, adapter: defaultAdapter = null, security = null }) {
  const byId = new Map(DEPARTMENTS.map((department) => [department.id, { ...department }]));
  const handlers = {
    category: handleCategory,
    product: handleProduct,
    seo: handleSeo,
    marketing: handleMarketing,
    customer: handleCustomer,
    supplier: handleSupplier,
    price: handlePrice,
    stock: handleStock,
    customs: handleCustoms,
    analytics: handleAnalytics,
    order: handleOrder,
    finance: handleFinance,
    logistics: handleLogistics,
    website: handleWebsite,
  };

  function handle(departmentId, task, adapter) {
    const department = byId.get(departmentId);
    if (!department) return { executed: false, code: "UNKNOWN_DEPARTMENT", commercialStarted: false, catalogWrite: false };
    const payload = task.payload || {};
    const blocked = blockedCommerce(payload);
    if (blocked) return finish(department.id, blocked);
    if (department.live === "PROFILE_ONLY") {
      return finish(department.id, {
        executed: false,
        profileReady: true,
        commercialStarted: false,
        code: "DEPARTMENT_PROFILE_ONLY",
      });
    }
    if (payload.engine === "full") {
      const chain = runDepartmentChain(payload.chain || payload);
      return finish(department.id, {
        executed: true,
        performed: chain.ok === true,
        commercialStarted: false,
        code: chain.code,
        proposal: {
          code: chain.code,
          qa: chain.qa.status,
          security: chain.security.code,
          catalogWrite: false,
          chargeable: false,
        },
      });
    }
    if (department.id === "translation" && payload.mode === "script-board") {
      const board = reviewLocaleBoard(payload.slots || {});
      return finish(department.id, {
        executed: true,
        performed: board.ok === true,
        commercialStarted: false,
        code: board.code,
        proposal: board,
      });
    }
    if (department.id === "translation") {
      const proposal = translate(
        {
          text: payload.text,
          sourceLocale: payload.sourceLocale || "de",
          targetLocale: payload.targetLocale,
        },
        adapter || defaultAdapter
      );
      const language = languages.get(payload.targetLocale);
      const screen = security ? security.screen(proposal.text, { id: department.id, kind: "agent" }) : { safe: true };
      if (!screen.safe) {
        return finish(department.id, { executed: false, performed: false, commercialStarted: false, code: screen.code || "ESAT_HOLD", proposal: null });
      }
      const withBoard = proposal.code === "MODEL_NOT_INSTALLED"
        ? { ...proposal, meaningApproved: false, scriptBoard: reviewLocaleBoard(payload.slots || {}) }
        : proposal;
      return finish(department.id, {
        executed: proposal.performed === true,
        performed: proposal.performed,
        commercialStarted: false,
        code: proposal.code,
        proposal: withBoard,
        languageProfile: language ? language.id : null,
      });
    }
    if (department.id === "security") return finish(department.id, handleSecurity(payload, security));
    const handler = handlers[department.id];
    const result = handler(payload);
    const screen = security ? security.screen(JSON.stringify(result.proposal || ""), { id: department.id, kind: "agent" }) : { safe: true };
    if (!screen.safe) {
      return finish(department.id, { executed: false, performed: false, commercialStarted: false, code: screen.code || "ESAT_HOLD", proposal: null });
    }
    return finish(department.id, result);
  }

  function register(department) {
    if (!department?.id || byId.has(department.id)) return { ok: false, code: "DEPARTMENT_EXISTS" };
    const stored = {
      id: department.id,
      specialty: department.specialty || department.id,
      commercial: false,
      live: "PROFILE_ONLY",
    };
    byId.set(stored.id, stored);
    return { ok: true, department: stored };
  }

  return {
    handle,
    register,
    list: () => [...byId.values()],
    get: (id) => byId.get(id) || null,
  };
}

module.exports = { createDepartments, DEPARTMENTS };
