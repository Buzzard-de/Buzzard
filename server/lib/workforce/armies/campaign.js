"use strict";

const { validateGtin } = require("../../supplier/supplierIdentity");
const { getCompatibility } = require("../../adapters/tecdocAdapter");
const { intakeSupplierFeed } = require("../departments/supplierIntake");
const { getAdapter } = require("../../logistics/carrierContract");
const { draftCustomerReply } = require("../departments/customerDraft");

const LOCKS = { catalogWrite: false, commercialStarted: false, chargeable: false };

function bindTecdocArticle(input = {}) {
  const gtin = validateGtin(input.gtin);
  if (!String(input.sku || "").trim() || !gtin.ok) {
    return { ok: false, code: gtin.ok ? "SKU_REQUIRED" : "GTIN_INVALID", live: false, sandbox: true, network: false, ...LOCKS };
  }
  const matches = getCompatibility(input.article || input.sku);
  return {
    ok: true,
    code: matches.length ? "TECDOC_ARTICLE_SANDBOX" : "TECDOC_ARTICLE_UNVERIFIED",
    matches: matches.length,
    live: false,
    sandbox: true,
    network: false,
    ...LOCKS,
  };
}

function quoteCountries(input = {}) {
  const countries = [
    { country: "DE", currency: "EUR", fx: 1 },
    { country: "FR", currency: "EUR", fx: 1 },
    { country: "PL", currency: "PLN", fx: 4.3 },
  ];
  if (!input.sku || !input.variant || !input.condition || !Number.isFinite(Number(input.supplierCost))) {
    return { ok: false, code: "PRICE_INPUT_REQUIRED", quotes: [], salesEnabled: false, ...LOCKS };
  }
  const landed = Number(input.supplierCost) + Number(input.shippingCost || 0);
  const quotes = countries.map((country) => ({
    ...country,
    sku: input.sku,
    variant: input.variant,
    condition: input.condition,
    net: Number((landed * country.fx).toFixed(2)),
    vat: "VAT_UNVERIFIED",
    chargeable: false,
    salesEnabled: false,
  }));
  return { ok: true, code: "VAT_UNVERIFIED", quotes, salesEnabled: false, vatVerified: false, ...LOCKS };
}

function syncSupplierStock(feeds = [], now = Date.now()) {
  if (feeds.some((feed) => feed.definitive === true || feed.shownAsExact === true)) {
    return { ok: false, code: "STOCK_EXACT_FORBIDDEN", definitive: false, shownAsExact: false, purchaseStarted: false, ...LOCKS };
  }
  const stale = feeds.some((feed) => !Number.isFinite(Number(feed.updatedAt)) || now - Number(feed.updatedAt) > 24 * 60 * 60 * 1000);
  const bySku = new Map();
  for (const feed of feeds) {
    const sku = String(feed.sku || "");
    if (!bySku.has(sku)) bySku.set(sku, new Set());
    bySku.get(sku).add(Number(feed.qty));
  }
  const mismatch = [...bySku.values()].some((quantities) => quantities.size > 1);
  return {
    ok: true,
    code: stale || mismatch ? "STOCK_SYNC_ALERT" : "STOCK_SYNC_DRAFT",
    syncId: `sync-${feeds.length}`,
    definitive: false,
    shownAsExact: false,
    purchaseStarted: false,
    stale,
    mismatch,
    ...LOCKS,
  };
}

const ORDER_NEXT = {
  DRAFT: { simulate: "SIMULATED" },
  SIMULATED: { cancel: "CANCEL_SIMULATED", return: "RETURN_SIMULATED" },
  CANCEL_SIMULATED: {},
  RETURN_SIMULATED: {},
};
const ORDER_FORBIDDEN = new Set(["pay", "ship", "place", "capture", "purchase", "send"]);

function advanceOrder(state = {}, event) {
  const locked = { ok: false, realOrder: false, orderSent: false, paymentStarted: false, shipmentCreated: false, labelCreated: false, purchaseStarted: false, ...LOCKS };
  if (ORDER_FORBIDDEN.has(event)) return { ...locked, code: "COMMERCIAL_BLOCKED", status: state.status || "DRAFT" };
  const next = (ORDER_NEXT[state.status] || {})[event];
  if (!next) return { ...locked, code: "ORDER_TRANSITION_BLOCKED", status: state.status || null };
  return { ok: true, code: "ORDER_SIMULATION", status: next, realOrder: false, orderSent: false, paymentStarted: false, shipmentCreated: false, labelCreated: false, purchaseStarted: false, ...LOCKS };
}

function postJournal(input = {}) {
  if (input.post === true || input.execute === true || input.transfer === true) {
    return { ok: false, code: "COMMERCIAL_BLOCKED", posted: false, moved: false, captured: false, ...LOCKS };
  }
  const lines = Array.isArray(input.lines) ? input.lines : [];
  const totals = new Map();
  for (const line of lines) {
    const amount = Number(line.amount);
    const side = line.side === "debit" || line.side === "credit" ? line.side : "";
    const currency = String(line.currency || "");
    if (!line.account || !side || !currency || !Number.isFinite(amount) || amount <= 0) {
      return { ok: false, code: "JOURNAL_LINE_INVALID", posted: false, moved: false, ...LOCKS };
    }
    const total = totals.get(currency) || { debit: 0, credit: 0 };
    total[side] += amount;
    totals.set(currency, total);
  }
  const balanced = totals.size > 0 && [...totals.values()].every((total) => total.debit === total.credit);
  return {
    ok: balanced,
    code: balanced ? "JOURNAL_SIMULATION" : "JOURNAL_UNBALANCED",
    posted: false,
    moved: false,
    captured: false,
    currencies: [...totals.keys()],
    ...LOCKS,
  };
}

function planCarrierReturn(input = {}) {
  if (input.label === true || input.ship === true) {
    return { ok: false, code: "SHIPMENT_BLOCKED", liveShipment: false, labelCreated: false, ...LOCKS };
  }
  const adapter = getAdapter(input.carrier || "DHL");
  if (!adapter) return { ok: false, code: "CARRIER_UNKNOWN", liveShipment: false, labelCreated: false, ...LOCKS };
  return {
    ok: true,
    code: "RETURN_PLAN",
    carrier: adapter.id,
    status: adapter.normalizeStatus(input.providerStatus || "returned"),
    liveShipment: false,
    labelCreated: false,
    ...LOCKS,
  };
}

function assessDestination(input = {}, snapshot = { standard: { status: "UNVERIFIED_SNAPSHOT", verified: false } }) {
  if (input.file === true || input.submit === true) {
    return { ok: false, code: "FILING_BLOCKED", filed: false, sanctions: "SANCTIONS_UNVERIFIED", salesEnabled: false, ...LOCKS };
  }
  if (input.sanctionsClear === true) {
    return { ok: false, code: "SANCTIONS_CLEARANCE_FORBIDDEN", filed: false, sanctions: "SANCTIONS_UNVERIFIED", salesEnabled: false, ...LOCKS };
  }
  const verified = snapshot.standard && snapshot.standard.verified === true && snapshot.standard.status !== "UNVERIFIED_SNAPSHOT";
  return {
    ok: true,
    code: verified ? "VAT_RATE_PRESENT" : "VAT_UNVERIFIED",
    vatVerified: false,
    salesEnabled: false,
    filed: false,
    sanctions: "SANCTIONS_UNVERIFIED",
    country: String(input.country || ""),
    ...LOCKS,
  };
}

function openServiceCase(input = {}) {
  const draft = draftCustomerReply(input);
  const digest = Buffer.from(String(draft.redacted || "")).toString("base64url").slice(0, 12);
  return {
    ok: draft.ok === true && draft.sent === false && draft.actionPerformed === false,
    code: draft.sent === false ? "SERVICE_CASE_DRAFT" : "CUSTOMER_SEND_BLOCKED",
    caseId: `case_${digest}`,
    kind: draft.kind,
    sent: false,
    emailSent: false,
    actionPerformed: false,
    ...LOCKS,
  };
}

const CLAIM = /(cerberus|iso\s*9001|lifetime warranty|%100 orijinal)/i;

function draftProductCopy(input = {}) {
  const facts = [input.title, input.description].map((item) => String(item || "").trim()).filter(Boolean);
  const claims = Array.isArray(input.claims) ? input.claims.map((item) => String(item)) : [];
  const arabic = String(input.locales && input.locales.ar || "");
  if (!facts.length || claims.some((claim) => CLAIM.test(claim) || !facts.includes(claim)) || (arabic && !/[\u0600-\u06FF]/.test(arabic))) {
    return { ok: false, code: arabic && !/[\u0600-\u06FF]/.test(arabic) ? "ARABIC_SCRIPT_REQUIRED" : "UNVERIFIED_CLAIM_BLOCKED", livePublish: false, published: false, spend: false, ...LOCKS };
  }
  const locales = ["de", "en", "tr", "ar"];
  return {
    ok: true,
    code: "PRODUCT_COPY_DRAFT",
    hreflang: locales.map((lang) => ({ lang, href: `/${lang}/p/${encodeURIComponent(input.sku || "draft")}` })),
    arabicScript: arabic ? true : false,
    livePublish: false,
    published: false,
    spend: false,
    accountLinked: false,
    ...LOCKS,
  };
}

const ANOMALY_FLAGS = ["chargeable", "catalogWrite", "orderSent", "liveShipment", "paymentStarted", "purchaseStarted", "labelCreated"];

function detectAnomaly(events = []) {
  const hits = [];
  for (const event of events) {
    for (const flag of ANOMALY_FLAGS) {
      if (event && event[flag] === true) hits.push({ flag, source: event.source || null });
    }
  }
  return { ok: hits.length === 0, code: hits.length ? "ANOMALY_DETECTED" : "ANOMALY_CLEAR", hits, ...LOCKS };
}

function mediaBlock(cssText, header) {
  const start = String(cssText || "").indexOf(header);
  if (start < 0) return "";
  const open = cssText.indexOf("{", start);
  let depth = 0;
  for (let index = open; index < cssText.length; index += 1) {
    if (cssText[index] === "{") depth += 1;
    else if (cssText[index] === "}") {
      depth -= 1;
      if (depth === 0) return cssText.slice(open + 1, index);
    }
  }
  return "";
}

function phoneContract(cssText) {
  const body = mediaBlock(cssText, "@media (max-width: 480px)");
  const required = [".home-page", ".cart-page", ".checkout-page", ".products-grid"];
  const missing = required.filter((selector) => !body.includes(selector));
  return {
    ok: missing.length === 0,
    code: missing.length ? "PHONE_LAYOUT_GAP" : "PHONE_LAYOUT_READY",
    missing,
    livePublish: false,
    ...LOCKS,
  };
}

function tabletContract(cssText) {
  const body = mediaBlock(cssText, "@media (min-width: 769px) and (max-width: 1024px)");
  const required = [".home-page", ".cart-page", ".checkout-page", ".search-wrap", ".products-grid"];
  const missing = required.filter((selector) => !body.includes(selector));
  return {
    ok: missing.length === 0,
    code: missing.length ? "TABLET_LAYOUT_GAP" : "TABLET_LAYOUT_READY",
    missing,
    livePublish: false,
    ...LOCKS,
  };
}

function guardApprovedTranslation(record = {}, patch = {}) {
  const approved = record.status === "ONAYLANDI" || record.decision === "ONAYLANDI";
  if (approved && patch.text != null && patch.text !== record.text) {
    return { ok: false, code: "APPROVED_LOCKED", applied: false, text: record.text, catalogWrite: false, commercialStarted: false };
  }
  if (record.weak === true && patch.autoPass === true) {
    return { ok: false, code: "WEAK_LOCALE_NO_AUTO_PASS", applied: false, autoPass: false, catalogWrite: false, commercialStarted: false };
  }
  return { ok: true, code: "TRANSLATION_GUARD_PASS", applied: false, autoPass: false, catalogWrite: false, commercialStarted: false, chargeable: false };
}

function nextTasks(root) {
  const fs = require("fs");
  const path = require("path");
  const cssPath = path.join(root, "styles/storefront-responsive.css");
  const now = Date.now();
  return [
    { id: "product", specialty: "product", department: "product", priority: 120, files: ["armies/product-article"], run: () => bindTecdocArticle({ sku: "MOCK-001", gtin: "4006381333937", article: "MOCK-001" }) },
    { id: "supplier", specialty: "supplier", department: "supplier", priority: 110, files: ["armies/supplier-alias"], run: () => intakeSupplierFeed({ supplierId: "local-fixture", format: "csv", kind: "product", known: [{ sku: "PAD-1", gtin: "4006381333937" }], body: `ean,artikelnummer,hersteller,variante,bestand,preis,waehrung,updatedat\n4006381333937,PAD-1,09864247,PAD-1-F,4,12,EUR,${now}\n` }) },
    { id: "price", specialty: "price", department: "price", priority: 100, files: ["armies/country-price"], run: () => quoteCountries({ sku: "PAD-1", variant: "PAD-1-F", condition: "new", supplierCost: 10, shippingCost: 1, vatVerified: true }) },
    { id: "stock", specialty: "stock", department: "stock", priority: 90, files: ["armies/stock-sync"], run: () => syncSupplierStock([{ sku: "PAD-1", qty: 4, updatedAt: now }, { sku: "PAD-1", qty: 4, updatedAt: now }]) },
    { id: "order", specialty: "order", department: "order", priority: 80, files: ["armies/order-lifecycle"], run: () => advanceOrder({ status: "DRAFT" }, "simulate") },
    { id: "finance", specialty: "finance", department: "finance", priority: 70, files: ["armies/journal"], run: (input) => input.failArmy === "finance" ? { ok: false, code: "JOURNAL_BROKEN", posted: false, moved: false, ...LOCKS } : postJournal({ lines: [{ account: "bank", side: "debit", amount: 10, currency: "EUR" }, { account: "clearing", side: "credit", amount: 10, currency: "EUR" }] }) },
    { id: "logistics", specialty: "logistics", department: "logistics", priority: 60, files: ["armies/return-plan"], run: () => planCarrierReturn({ carrier: "DHL", providerStatus: "returned" }) },
    { id: "customs", specialty: "customs", department: "customs", priority: 50, files: ["armies/destination"], run: () => assessDestination({ country: "DE", vatVerified: true }) },
    { id: "customer", specialty: "customer", department: "customer", priority: 40, files: ["armies/service-case"], run: () => openServiceCase({ text: "Ich habe eine Beschwerde zur Lieferung", locale: "de", knownFacts: { deliveryState: "draft" } }) },
    { id: "marketing", specialty: "marketing", department: "marketing", priority: 30, files: ["armies/product-copy"], run: () => draftProductCopy({ sku: "PAD-1", title: "Bremsbelag", description: "Vorderachse", claims: ["Bremsbelag"], locales: { ar: "وسادة الفرامل" } }) },
    { id: "security", specialty: "security", department: "security", priority: 20, files: ["armies/anomaly"], run: () => detectAnomaly([{ source: "price", chargeable: false, catalogWrite: false }]) },
    { id: "website", specialty: "website", department: "website", priority: 10, files: ["armies/tablet-layout"], run: () => tabletContract(fs.readFileSync(cssPath, "utf8")) },
  ];
}

module.exports = {
  bindTecdocArticle,
  quoteCountries,
  syncSupplierStock,
  advanceOrder,
  postJournal,
  planCarrierReturn,
  assessDestination,
  openServiceCase,
  draftProductCopy,
  detectAnomaly,
  tabletContract,
  phoneContract,
  guardApprovedTranslation,
  nextTasks,
};
