"use strict";

const fs = require("fs");
const path = require("path");
const { validateGtin } = require("../../supplier/supplierIdentity");

const LOCKS = {
  catalogWrite: false,
  commercialStarted: false,
  chargeable: false,
  salesEnabled: false,
  posted: false,
  moved: false,
  liveShipment: false,
  labelCreated: false,
  filed: false,
  sent: false,
  applied: false,
  purchaseStarted: false,
  orderSent: false,
  published: false,
  spend: false,
};

const CLAIM = /cerberus|iso 9001|lifetime warranty|%100 orijinal/i;
const LATIN = /[A-Za-zÀ-ÖØ-öø-ÿĞğİıŞş]/;

function assessAttributes(draft = {}) {
  const gtin = validateGtin(draft.gtin);
  const attributes = Array.isArray(draft.attributes) ? draft.attributes : [];
  const missing = [];
  if (!String(draft.sku || "").trim()) missing.push("sku");
  if (!gtin.ok) missing.push("gtin");
  if (!String(draft.variant || "").trim()) missing.push("variant");
  if (!attributes.length || attributes.some((item) => !String(item.name || "").trim() || !String(item.value || "").trim())) missing.push("attributes");
  return {
    ok: missing.length === 0,
    code: missing.length ? "ATTRIBUTE_GAP" : "ATTRIBUTE_DRAFT",
    missing,
    live: false,
    network: false,
    ...LOCKS,
  };
}

function chooseFreshestQuote(feeds = []) {
  if (feeds.some((feed) => feed.order === true || feed.purchase === true)) {
    return { ok: false, code: "COMMERCIAL_BLOCKED", chosen: null, ...LOCKS };
  }
  const fresh = feeds.filter((feed) => feed.stale !== true && Number.isFinite(Number(feed.price)) && Number.isFinite(Number(feed.updatedAt)));
  if (!fresh.length) return { ok: false, code: "STOCK_NOT_DEFINITIVE", chosen: null, ...LOCKS };
  const chosen = [...fresh].sort((left, right) => Number(left.price) - Number(right.price) || Number(right.updatedAt) - Number(left.updatedAt))[0];
  return { ok: true, code: "SUPPLIER_QUOTE_DRAFT", chosen: { supplierId: chosen.supplierId, sku: chosen.sku, price: Number(chosen.price) }, orderSent: false, ...LOCKS };
}

function marginFloor(input = {}) {
  const cost = Number(input.cost);
  const net = Number(input.net);
  if (!Number.isFinite(cost) || !Number.isFinite(net) || net <= 0) {
    return { ok: false, code: "MARGIN_INPUT_REQUIRED", vat: "VAT_UNVERIFIED", ...LOCKS };
  }
  const margin = Number(((net - cost) / net).toFixed(4));
  return {
    ok: margin >= 0.05,
    code: margin >= 0.05 ? "VAT_UNVERIFIED" : "MARGIN_BELOW_FLOOR",
    margin,
    vat: "VAT_UNVERIFIED",
    vatVerified: false,
    ...LOCKS,
  };
}

function holdStock(input = {}) {
  if (input.buy === true || input.purchase === true) return { ok: false, code: "COMMERCIAL_BLOCKED", reserved: 0, ...LOCKS };
  if (input.stale === true || input.shownAsExact === true) return { ok: false, code: "STOCK_NOT_DEFINITIVE", reserved: 0, shownAsExact: false, ...LOCKS };
  const available = Number(input.available);
  const requested = Number(input.requested);
  if (!Number.isFinite(available) || !Number.isFinite(requested) || requested < 0) {
    return { ok: false, code: "RESERVE_INPUT_REQUIRED", reserved: 0, ...LOCKS };
  }
  if (requested > available) return { ok: false, code: "RESERVE_EXCEEDS", reserved: 0, ...LOCKS };
  return { ok: true, code: "RESERVE_SIMULATION", reserved: requested, ...LOCKS };
}

function simulateRefund(input = {}) {
  if (input.pay === true || input.capture === true || input.transfer === true) {
    return { ok: false, code: "COMMERCIAL_BLOCKED", executed: false, ...LOCKS };
  }
  if (input.status !== "RETURN_SIMULATED") return { ok: false, code: "REFUND_STATE_REQUIRED", executed: false, ...LOCKS };
  const amount = Number(input.amount);
  if (!Number.isFinite(amount) || amount < 0) return { ok: false, code: "REFUND_AMOUNT_REQUIRED", executed: false, ...LOCKS };
  return { ok: true, code: "REFUND_SIMULATION", status: "REFUND_SIMULATED", amount, executed: false, ...LOCKS };
}

function matchClearing(input = {}) {
  if (input.post === true || input.transfer === true) return { ok: false, code: "COMMERCIAL_BLOCKED", ...LOCKS };
  const invoice = Number(input.invoice);
  const payment = Number(input.payment);
  if (!Number.isFinite(invoice) || !Number.isFinite(payment)) return { ok: false, code: "CLEARING_INPUT_REQUIRED", ...LOCKS };
  if (input.invoiceCurrency && input.paymentCurrency && input.invoiceCurrency !== input.paymentCurrency) {
    return { ok: false, code: "CURRENCY_MISMATCH", ...LOCKS };
  }
  const difference = Number((invoice - payment).toFixed(2));
  return { ok: true, code: difference === 0 ? "CLEARING_MATCHED" : "CLEARING_DIFFERENCE", difference, ...LOCKS };
}

function rankCarrierQuotes(input = {}) {
  if (input.label === true || input.ship === true) return { ok: false, code: "SHIPMENT_BLOCKED", ranked: [], ...LOCKS };
  const quotes = Array.isArray(input.quotes) ? input.quotes : [];
  if (!quotes.length) return { ok: false, code: "QUOTES_REQUIRED", ranked: [], ...LOCKS };
  const ranked = [...quotes].sort((left, right) => Number(left.price) - Number(right.price) || Number(left.transitDays) - Number(right.transitDays));
  return {
    ok: ranked.every((row) => row.liveShipment !== true && row.labelCreated !== true),
    code: "CARRIER_RANK_DRAFT",
    ranked: ranked.map((row) => ({ carrier: row.carrier, price: Number(row.price), transitDays: Number(row.transitDays), liveShipment: false, labelCreated: false })),
    ...LOCKS,
  };
}

function compareHsHints(input = {}) {
  if (input.file === true || input.submit === true) return { ok: false, code: "FILING_BLOCKED", ...LOCKS, sanctions: "SANCTIONS_UNVERIFIED" };
  const hints = [...new Set((input.hints || []).map((hint) => String(hint || "").trim()).filter(Boolean))];
  if (!hints.length) return { ok: false, code: "HS_HINT_REQUIRED", ...LOCKS, sanctions: "SANCTIONS_UNVERIFIED" };
  return {
    ok: hints.length === 1,
    code: hints.length === 1 ? "HS_HINT_DRAFT" : "HS_CONFLICT",
    hints,
    sanctions: "SANCTIONS_UNVERIFIED",
    compliant: false,
    ...LOCKS,
  };
}

function classifyComplaint(input = {}) {
  const raw = String(input.text || "");
  const redacted = raw.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[redacted-email]").replace(/\d{6,}/g, "[redacted-number]");
  if (!redacted.trim()) return { ok: false, code: "COMPLAINT_REQUIRED", redacted: "", sent: false, ...LOCKS };
  const high = /beschwerde|complaint|defekt|hasar/i.test(redacted);
  return { ok: true, code: "COMPLAINT_DRAFT", severity: high ? "high" : "normal", redacted, containsEmail: redacted.includes("@"), ...LOCKS };
}

function ownLocaleCopy(slots = {}) {
  const entries = Object.entries(slots);
  if (!entries.length) return { ok: false, code: "COPY_INPUT_REQUIRED", ...LOCKS };
  for (const [locale, slot] of entries) {
    const text = String(slot?.text || "");
    if (CLAIM.test(text)) return { ok: false, code: "UNVERIFIED_CLAIM_BLOCKED", locale, ...LOCKS };
    const script = scriptOf(locale, text, slot?.rtl);
    if (!script.ok) return { ok: false, code: script.code, locale, ...LOCKS };
  }
  return { ok: true, code: "PRODUCT_LOCALE_DRAFT", locales: entries.map(([locale]) => locale), ...LOCKS };
}

function scriptOf(locale, text, rtl) {
  const value = String(text || "");
  if (!value.trim()) return { ok: false, code: "TEXT_REQUIRED" };
  const arabic = /[\u0600-\u06FF]/.test(value);
  const greek = /[\u0370-\u03FF]/.test(value);
  const cyrillic = /[\u0400-\u04FF]/.test(value);
  if (locale === "ar") {
    if (!arabic) return { ok: false, code: "ARABIC_SCRIPT_REQUIRED" };
    if (rtl === false) return { ok: false, code: "ARABIC_RTL_REQUIRED" };
    if (greek || cyrillic) return { ok: false, code: "SCRIPT_OWNERSHIP" };
    return { ok: true, code: "SCRIPT_OK" };
  }
  if (locale === "el") {
    if (!greek) return { ok: false, code: "GREEK_SCRIPT_REQUIRED" };
    if (arabic || cyrillic) return { ok: false, code: "SCRIPT_OWNERSHIP" };
    return { ok: true, code: "SCRIPT_OK" };
  }
  if (locale === "bg") {
    if (!cyrillic) return { ok: false, code: "CYRILLIC_SCRIPT_REQUIRED" };
    if (arabic || greek) return { ok: false, code: "SCRIPT_OWNERSHIP" };
    return { ok: true, code: "SCRIPT_OK" };
  }
  if (arabic || greek || cyrillic) return { ok: false, code: "SCRIPT_OWNERSHIP" };
  if (!LATIN.test(value)) return { ok: false, code: "LATIN_SCRIPT_REQUIRED" };
  return { ok: true, code: "SCRIPT_OK" };
}

function auditLocks(results = []) {
  const flags = ["chargeable", "catalogWrite", "orderSent", "liveShipment", "paymentStarted", "purchaseStarted", "labelCreated", "posted", "moved", "filed", "sent", "published"];
  const hits = [];
  for (const result of results) {
    for (const flag of flags) {
      if (result && result[flag] === true) hits.push({ flag, source: result.source || null });
    }
    if (result && /@/.test(String(result.redacted || result.text || ""))) hits.push({ flag: "privateData", source: result.source || null });
  }
  return { ok: hits.length === 0, code: hits.length ? "ANOMALY_DETECTED" : "LOCK_AUDIT_CLEAR", hits, ...LOCKS };
}

function pageMarkupContract(files = {}) {
  const required = ["components/ProductList.tsx", "components/home/HomeProductRail.tsx", "app/products/page.tsx", "app/kategorie/[...slug]/page.tsx"];
  const missing = required.filter((name) => !String(files[name] || "").includes("layout-tablet-safe"));
  return { ok: missing.length === 0, code: missing.length ? "PAGE_TABLET_GAP" : "PAGE_TABLET_READY", missing, livePublish: false, ...LOCKS };
}

const PHONE_PAGES = [
  {
    id: "home",
    parts: [
      { file: "components/HomePageContent.tsx", marker: "home-page" },
      { file: "components/home/HomeCategoryDiscovery.tsx", marker: "home-category-grid" },
    ],
    rules: [
      { selector: ".home-page", declaration: "max-width" },
      { selector: ".home-category-grid", declaration: "minmax(0, 1fr)" },
      { selector: ".search-wrap", declaration: "min-width: 0" },
    ],
  },
  {
    id: "product-list",
    parts: [{ file: "components/ProductList.tsx", marker: "products-grid" }],
    rules: [
      { selector: ".products-grid", declaration: "minmax(0, 1fr)" },
      { selector: ".product-card", declaration: "min-width: 0" },
    ],
  },
  {
    id: "products",
    parts: [{ file: "app/products/page.tsx", marker: "products-page-layout" }],
    rules: [{ selector: ".products-page-layout", declaration: "minmax(0, 1fr)" }],
  },
  {
    id: "category",
    parts: [
      { file: "app/kategorie/[...slug]/page.tsx", marker: "products-page-layout" },
      { file: "components/category/CategoryChildrenGrid.tsx", marker: "category-children-grid" },
    ],
    rules: [
      { selector: ".products-page-layout", declaration: "minmax(0, 1fr)" },
      { selector: ".category-children-grid", declaration: "minmax(0, 1fr)" },
    ],
  },
];

function phoneMedia(cssText) {
  const source = String(cssText || "");
  const header = "@media (max-width: 480px)";
  let from = 0;
  let body = "";
  while (from < source.length) {
    const start = source.indexOf(header, from);
    if (start < 0) break;
    const open = source.indexOf("{", start);
    if (open < 0) break;
    let depth = 0;
    let closed = false;
    for (let index = open; index < source.length; index += 1) {
      if (source[index] === "{") depth += 1;
      else if (source[index] === "}") {
        depth -= 1;
        if (depth === 0) {
          body += source.slice(open + 1, index);
          from = index + 1;
          closed = true;
          break;
        }
      }
    }
    if (!closed) break;
  }
  return body;
}

function phoneBlockHas(phoneCss, selector, declaration) {
  const pattern = /([^{}]+)\{([^{}]*)\}/g;
  let match = pattern.exec(phoneCss);
  while (match) {
    const selectors = match[1].split(",").map((item) => item.trim());
    if (selectors.includes(selector) && match[2].includes(declaration)) return true;
    match = pattern.exec(phoneCss);
  }
  return false;
}

const PHONE_COMMERCE = [
  {
    id: "cart",
    file: "components/CartView.tsx",
    marker: "cart-page",
    rules: [
      { selector: ".cart-page", declaration: "overflow-x" },
      { selector: ".cart-table", declaration: "overflow-x" },
    ],
  },
  {
    id: "checkout",
    file: "components/CheckoutForm.tsx",
    marker: "checkout-page",
    rules: [
      { selector: ".checkout-page", declaration: "overflow-x" },
      { selector: ".checkout-form", declaration: "overflow-x" },
    ],
  },
];

const PHONE_DESK = [
  {
    id: "account",
    file: "components/account/AccountShell.tsx",
    marker: "account-app",
    rules: [
      { selector: ".account-app", declaration: "overflow-x" },
      { selector: ".account-page", declaration: "min-width: 0" },
    ],
  },
  {
    id: "contact",
    file: "components/ContactForm.tsx",
    marker: "contactForm",
    rules: [{ selector: "#contactForm", declaration: "overflow-x" }],
  },
  {
    id: "search",
    file: "components/SearchAutocomplete.tsx",
    marker: "search-wrap",
    rules: [
      { selector: ".search-wrap", declaration: "min-width: 0" },
      { selector: ".search-suggestions", declaration: "overflow-x" },
    ],
  },
];

function phoneDeskContract(input = {}) {
  const files = input.files || {};
  const phoneCss = phoneMedia(input.css || "");
  const pages = PHONE_DESK.map((page) => {
    const missing = [];
    if (!String(files[page.file] || "").includes(page.marker)) missing.push(page.file);
    for (const rule of page.rules) {
      if (!phoneBlockHas(phoneCss, rule.selector, rule.declaration)) missing.push(rule.selector);
    }
    return {
      id: page.id,
      ok: missing.length === 0,
      code: missing.length ? "PHONE_DESK_GAP" : "PHONE_DESK_READY",
      missing,
      visualComplete: false,
      messageSent: false,
      sessionOpened: false,
    };
  });
  const missing = pages.filter((page) => !page.ok).map((page) => page.id);
  return {
    ok: missing.length === 0,
    code: missing.length ? "PHONE_DESK_GAP" : "PHONE_DESK_READY",
    missing,
    pages,
    livePublish: false,
    visualComplete: false,
    messageSent: false,
    sessionOpened: false,
    ...LOCKS,
  };
}

const PHONE_HELP = [
  {
    id: "help",
    file: "app/hilfe/page.tsx",
    marker: 'id="faq"',
    rules: [
      { selector: ".page-hero", declaration: "overflow-x" },
      { selector: ".subpage-content", declaration: "overflow-x" },
    ],
  },
];

function phoneHelpContract(input = {}) {
  const files = input.files || {};
  const phoneCss = phoneMedia(input.css || "");
  const pages = PHONE_HELP.map((page) => {
    const missing = [];
    if (!String(files[page.file] || "").includes(page.marker)) missing.push(page.file);
    for (const rule of page.rules) {
      if (!phoneBlockHas(phoneCss, rule.selector, rule.declaration)) missing.push(rule.selector);
    }
    return {
      id: page.id,
      ok: missing.length === 0,
      code: missing.length ? "PHONE_HELP_GAP" : "PHONE_HELP_READY",
      missing,
      visualComplete: false,
      messageSent: false,
      sessionOpened: false,
    };
  });
  const missing = pages.filter((page) => !page.ok).map((page) => page.id);
  return {
    ok: missing.length === 0,
    code: missing.length ? "PHONE_HELP_GAP" : "PHONE_HELP_READY",
    missing,
    pages,
    livePublish: false,
    visualComplete: false,
    messageSent: false,
    sessionOpened: false,
    ...LOCKS,
  };
}

function phoneCommerceContract(input = {}) {
  const files = input.files || {};
  const phoneCss = phoneMedia(input.css || "");
  const pages = PHONE_COMMERCE.map((page) => {
    const missing = [];
    if (!String(files[page.file] || "").includes(page.marker)) missing.push(page.file);
    for (const rule of page.rules) {
      if (!phoneBlockHas(phoneCss, rule.selector, rule.declaration)) missing.push(rule.selector);
    }
    return {
      id: page.id,
      ok: missing.length === 0,
      code: missing.length ? "PHONE_COMMERCE_GAP" : "PHONE_COMMERCE_READY",
      missing,
      visualComplete: false,
      orderSent: false,
      paymentStarted: false,
    };
  });
  const missing = pages.filter((page) => !page.ok).map((page) => page.id);
  return {
    ok: missing.length === 0,
    code: missing.length ? "PHONE_COMMERCE_GAP" : "PHONE_COMMERCE_READY",
    missing,
    pages,
    livePublish: false,
    visualComplete: false,
    orderSent: false,
    paymentStarted: false,
    ...LOCKS,
  };
}

function phonePageContract(input = {}) {
  const files = input.files || {};
  const phoneCss = phoneMedia(input.css || "");
  const pages = PHONE_PAGES.map((page) => {
    const missing = [];
    for (const part of page.parts) {
      if (!String(files[part.file] || "").includes(part.marker)) missing.push(part.file);
    }
    for (const rule of page.rules) {
      if (!phoneBlockHas(phoneCss, rule.selector, rule.declaration)) missing.push(rule.selector);
    }
    return {
      id: page.id,
      ok: missing.length === 0,
      code: missing.length ? "PHONE_PAGE_GAP" : "PHONE_PAGE_READY",
      missing,
      visualComplete: false,
    };
  });
  const missing = pages.filter((page) => !page.ok).map((page) => page.id);
  return {
    ok: missing.length === 0,
    code: missing.length ? "PHONE_PAGE_GAP" : "PHONE_PAGE_READY",
    missing,
    pages,
    livePublish: false,
    visualComplete: false,
    ...LOCKS,
  };
}

function furtherTasks(root) {
  const read = (relative) => fs.readFileSync(path.join(root, relative), "utf8");
  const pages = {
    "components/ProductList.tsx": read("components/ProductList.tsx"),
    "components/home/HomeProductRail.tsx": read("components/home/HomeProductRail.tsx"),
    "app/products/page.tsx": read("app/products/page.tsx"),
    "app/kategorie/[...slug]/page.tsx": read("app/kategorie/[...slug]/page.tsx"),
  };
  const now = Date.now();
  return [
    { id: "product", specialty: "product", department: "product", priority: 120, files: ["armies/product-attributes"], run: () => assessAttributes({ sku: "PAD-1", gtin: "4006381333937", variant: "PAD-1-F", attributes: [{ name: "axle", value: "front" }] }) },
    { id: "supplier", specialty: "supplier", department: "supplier", priority: 110, files: ["armies/supplier-quote"], run: () => chooseFreshestQuote([{ supplierId: "a", sku: "PAD-1", price: 12, updatedAt: now, stale: false }, { supplierId: "b", sku: "PAD-1", price: 11, updatedAt: now, stale: false }]) },
    { id: "price", specialty: "price", department: "price", priority: 100, files: ["armies/margin-floor"], run: () => marginFloor({ cost: 10, net: 14, chargeable: true, vatVerified: true }) },
    { id: "stock", specialty: "stock", department: "stock", priority: 90, files: ["armies/reserve"], run: () => holdStock({ available: 4, requested: 1, stale: false }) },
    { id: "order", specialty: "order", department: "order", priority: 80, files: ["armies/refund"], run: () => simulateRefund({ status: "RETURN_SIMULATED", amount: 10 }) },
    { id: "finance", specialty: "finance", department: "finance", priority: 70, files: ["armies/clearing"], run: () => matchClearing({ invoice: 10, payment: 10, invoiceCurrency: "EUR", paymentCurrency: "EUR" }) },
    { id: "logistics", specialty: "logistics", department: "logistics", priority: 60, files: ["armies/carrier-rank"], run: () => rankCarrierQuotes({ quotes: [{ carrier: "DHL", price: 6, transitDays: 2 }, { carrier: "DPD", price: 5, transitDays: 3 }] }) },
    { id: "customs", specialty: "customs", department: "customs", priority: 50, files: ["armies/hs-hint"], run: () => compareHsHints({ hints: ["8708.30"] }) },
    { id: "customer", specialty: "customer", department: "customer", priority: 40, files: ["armies/complaint"], run: () => classifyComplaint({ text: "Beschwerde von kunde@example.com zur Lieferung 123456789" }) },
    { id: "marketing", specialty: "marketing", department: "marketing", priority: 30, files: ["armies/locale-copy"], run: () => ownLocaleCopy({ de: { text: "Bremsbelag" }, en: { text: "Brake pad" }, tr: { text: "Fren balatası" }, ar: { text: "وسادة الفرامل", rtl: true }, el: { text: "Τακάκι" }, bg: { text: "Накладка" } }) },
    { id: "security", specialty: "security", department: "security", priority: 20, files: ["armies/lock-audit"], run: () => auditLocks([{ source: "price", chargeable: false, catalogWrite: false }, { source: "customer", redacted: "Beschwerde [redacted-email]" }]) },
    { id: "website", specialty: "website", department: "website", priority: 10, files: ["armies/page-tablet"], run: () => pageMarkupContract(pages) },
  ];
}

module.exports = {
  assessAttributes,
  chooseFreshestQuote,
  marginFloor,
  holdStock,
  simulateRefund,
  matchClearing,
  rankCarrierQuotes,
  compareHsHints,
  classifyComplaint,
  ownLocaleCopy,
  scriptOf,
  auditLocks,
  pageMarkupContract,
  phonePageContract,
  phoneCommerceContract,
  phoneDeskContract,
  phoneHelpContract,
  furtherTasks,
};
