"use strict";

const { MAX_CONCURRENT } = require("../autonomy/roster");
const { review } = require("../autonomy/qa");
const { createProductDraft, updateProductDraft } = require("./productDraft");
const { intakeSupplierFeed } = require("./supplierIntake");
const { draftPrice } = require("./priceDraft");
const { draftStock } = require("./stockDraft");
const { draftCustomerReply } = require("./customerDraft");
const { reviewCustoms } = require("./customsDraft");
const { checkLocaleSlots } = require("./localeSlots");
const { esatReview } = require("./securityReview");
const { draftSeo, draftCampaign, draftMarketing } = require("./seoMarketing");
const { suggestPlacement } = require("../../buzzardNative/core/specialists/categoryEngine");
const { simulateOrder } = require("./orderSimulation");
const { analyzeScenarios } = require("./analyticsDraft");

function gtin(body12) {
  let sum = 0;
  for (let i = 0; i < 12; i += 1) {
    sum += (12 - i) % 2 === 0 ? Number(body12[i]) * 3 : Number(body12[i]);
  }
  return `${body12}${(10 - (sum % 10)) % 10}`;
}

function sampleChain() {
  const primary = gtin("400638133393");
  const variant = gtin("400638133394");
  const now = Date.now();
  return {
    activeTasks: 0,
    taskIds: ["department-chain"],
    product: {
      sku: "PAD-1",
      title: "Bremsbelag",
      description: "Bremsbelag für PKW, Vorderachse.",
      brand: "Bosch",
      model: "BP-1",
      gtin: primary,
      categoryId: "bz.01",
      specs: [{ name: "Achse", value: "vorne" }],
      images: [{ alt: "Bremsbelag", mime: "image/jpeg", bytes: 1200 }],
      variants: [{ sku: "PAD-1-F", gtin: variant, attributes: { axle: "front" } }],
      locales: {
        de: "Bremsbelag",
        en: "Brake pad",
        tr: "Fren balatasi",
        ar: "وسادة الفرامل",
        lb: "Bremsbelag",
      },
    },
    supplier: {
      supplierId: "local-fixture",
      format: "csv",
      kind: "product",
      body: `gtin,sku,variant,qty,price,currency,updatedat\n${primary},PAD-1,PAD-1-F,4,12,EUR,${now}\n${primary},PAD-1,PAD-1-F,4,12,EUR,${now}\n`,
      known: [{ sku: "PAD-1", gtin: primary }],
    },
    price: {
      sku: "PAD-1",
      variant: "PAD-1-F",
      condition: "new",
      supplierCost: 10,
      shippingCost: 1,
      marketplaceFee: 1,
      vat: 1,
      returnReserve: 0.2,
      paymentFees: 0.2,
      currency: "EUR",
      category: "other",
      vatVerified: false,
      market: { sku: "PAD-1", variant: "PAD-1-F", condition: "new", price: 80 },
    },
    stock: {
      sku: "PAD-1",
      feeds: [{ supplier: "local-fixture", sku: "PAD-1", qty: 4, updatedAt: now, format: "csv" }],
    },
    customer: { text: "Ist das Produkt vorrätig?", locale: "de", knownFacts: { title: "Bremsbelag" } },
    customs: {
      description: "Bremsbelag",
      origin: "DE",
      material: "metal",
      hsHint: "8708",
      country: "DE",
      documents: ["invoice", "origin_certificate"],
    },
    locales: {
      de: "Bremsbelag",
      en: "Brake pad",
      tr: "Fren balatasi",
      ar: "وسادة الفرامل",
      lb: "Bremsbelag",
    },
    analytics: { scenarios: [{ category: "automotive", country: "DE", supplier: "local-fixture", sales: 0, profit: 0, returns: 0, stockState: "draft", customerOutcome: "draft", task: "product" }] },
  };
}

function admit(active) {
  if (Number(active) >= MAX_CONCURRENT) return { ok: false, code: "CAPACITY", maxConcurrent: MAX_CONCURRENT };
  return { ok: true, code: "ADMITTED", maxConcurrent: MAX_CONCURRENT };
}

function runDepartmentChain(input = {}) {
  const gate = admit(input.activeTasks || 0);
  const product = createProductDraft(input.product || {});
  const updated = updateProductDraft(product, input.productPatch || {});
  const category = suggestPlacement({
    sku: updated.draft?.sku,
    hint: (input.product || {}).categoryId || updated.draft?.categorySuggestion,
  });
  const supplier = intakeSupplierFeed(input.supplier || {});
  const price = draftPrice(input.price || {});
  const stock = draftStock(input.stock || {});
  const customer = draftCustomerReply(input.customer || {});
  const customs = reviewCustoms(input.customs || {});
  const locales = checkLocaleSlots(input.locales || {});
  const seo = draftSeo({
    sku: updated.draft?.sku,
    title: updated.draft?.title,
    description: updated.draft?.description,
    locales: updated.draft?.locales,
    existingTitles: input.existingTitles || [],
  });
  const campaign = draftCampaign({ title: updated.draft?.title, category: updated.draft?.categorySuggestion || input.product?.categoryId });
  const marketing = draftMarketing({
    title: updated.draft?.title,
    description: updated.draft?.description,
    category: updated.draft?.categorySuggestion || input.product?.categoryId,
    locale: "de",
    country: "DE",
    claims: [updated.draft?.title].filter(Boolean),
  });
  const supplierRow = (supplier.normalized || [])[0] || {};
  const order = simulateOrder({
    sku: updated.draft?.sku,
    variant: input.product?.variants?.[0]?.sku || supplierRow.variant,
    supplierSku: supplierRow.sku,
    supplierVariant: supplierRow.variant,
    vatVerified: false,
    priceCode: price.code,
    chargeable: price.chargeable === true,
    stockCode: stock.code,
    shownAsExact: stock.shownAsExact === true,
    stale: supplierRow.stale === true,
    shippingCost: input.price?.shippingCost,
  });
  const analytics = analyzeScenarios(input.analytics || {});
  const tests = [
    { name: "unit:capacity", passed: gate.ok === true },
    { name: "unit:category-placement", passed: category.ok === true && category.suggested === (input.product || {}).categoryId && category.applyLive === false && category.catalogWrite !== true },
    { name: "unit:product-draft", passed: updated.ok === true && updated.code === "PRODUCT_DRAFT_READY" && updated.catalogWrite === false },
    { name: "unit:product-category", passed: updated.draft?.categorySuggestion === (input.product || {}).categoryId && updated.draft?.categoryApplyLive === false },
    { name: "unit:supplier-local", passed: supplier.ok === true && supplier.orderSent === false && supplier.paidApi === false && supplier.network === false },
    { name: "unit:price-lock", passed: price.ok === true && price.code === "VAT_UNVERIFIED" && price.chargeable === false && price.salesEnabled === false },
    { name: "unit:stock-no-buy", passed: stock.code === "STOCK_DRAFT" && stock.purchaseStarted === false && stock.shownAsExact === false && stock.buy?.ok === false },
    { name: "unit:customer-draft", passed: customer.code === "CUSTOMER_DRAFT" && customer.sent === false && customer.actionPerformed === false },
    { name: "unit:customs-unverified", passed: customs.code === "EXPERT_REVIEW" && customs.filed === false && customs.sanctions === "SANCTIONS_UNVERIFIED" && customs.compliant === false },
    { name: "unit:locales", passed: locales.ok === true && locales.localeCount === 30 && locales.targetCount === 29 && locales.slots.ar?.passed === true && locales.slots.lb?.autoPass === false && locales.c01Write === false },
    { name: "unit:seo-draft", passed: seo.ok === true && seo.livePublish === false && seo.chargeable === false },
    { name: "unit:campaign-draft", passed: campaign.ok === true && campaign.spend === false && campaign.published === false },
    { name: "unit:marketing-draft", passed: marketing.ok === true && marketing.spend === false && marketing.published === false && marketing.accountLinked === false },
    { name: "unit:order-simulation", passed: order.ok === true && order.code === "ORDER_SIMULATION" && order.realOrder === false && order.chargeable === false && order.orderSent === false && order.shipmentCreated === false },
    { name: "unit:analytics-simulation", passed: analytics.source === "SIMULATION" && analytics.realSalesConnected === false },
  ];
  const qa = review({
    producerId: "product",
    reviewerId: "qa_independent",
    result: { tests, catalogWrite: false, commercial: false },
  });
  const security = esatReview({
    producerId: "product",
    departmentId: "product",
    taskIds: input.taskIds || ["chain"],
    proposal: {
      catalogWrite: false,
      commercialStarted: false,
      chargeable: false,
      orderSent: false,
      product: updated.code,
      supplier: supplier.code,
      price: price.code,
    },
  });
  const ok = tests.every((item) => item.passed) && qa.status === "PASS" && security.ok === true;
  return {
    ok,
    code: ok ? "DEPARTMENT_CHAIN_READY" : "DEPARTMENT_CHAIN_BLOCKED",
    steps: ["category", "product", "supplier", "seo", "marketing", "price", "stock", "customs", "customer", "locale", "order_simulation", "security", "analytics"],
    product: updated,
    category,
    executed: {
      category: category.suggested ? "CATEGORY_SUGGESTED" : (category.code || "CATEGORY_UNMATCHED"),
      product: updated.code,
      supplier: supplier.code,
      seo: seo.code,
      marketing: marketing.code,
      price: price.code,
      stock: stock.code,
      customs: customs.code,
      customer: customer.code,
      locale: locales.code,
      order_simulation: order.code,
      security: security.code,
      analytics: analytics.code,
    },
    supplier,
    price,
    stock,
    customer,
    customs,
    locales,
    seo,
    campaign,
    marketing,
    order,
    analytics,
    qa,
    security,
    tests,
    catalogWrite: false,
    commercialStarted: false,
    chargeable: false,
  };
}

module.exports = { admit, runDepartmentChain, sampleChain };
