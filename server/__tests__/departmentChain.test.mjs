import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { createProductDraft, updateProductDraft } = require("../lib/workforce/departments/productDraft");
const { intakeSupplierFeed } = require("../lib/workforce/departments/supplierIntake");
const { draftPrice } = require("../lib/workforce/departments/priceDraft");
const { draftStock } = require("../lib/workforce/departments/stockDraft");
const { draftCustomerReply } = require("../lib/workforce/departments/customerDraft");
const { reviewCustoms } = require("../lib/workforce/departments/customsDraft");
const { checkLocaleSlots } = require("../lib/workforce/departments/localeSlots");
const { esatReview } = require("../lib/workforce/departments/securityReview");
const { draftSeo, draftCampaign } = require("../lib/workforce/departments/seoMarketing");
const { analyzeScenarios } = require("../lib/workforce/departments/analyticsDraft");
const { admit, runDepartmentChain, sampleChain } = require("../lib/workforce/departments/flow");
const { createAutonomy } = require("../lib/workforce/autonomy/orchestrator");
const { createWorkforce } = require("../lib/workforce");
const { HANDLERS } = require("../lib/workforce/autonomy/handlers");

const root = path.resolve(import.meta.dirname, "../..");
const protectedFiles = [
  "lib/categories/translations/catalog-locale.json",
  "docs/software-completion/C-01-human-label-review.json",
  "data/vat-rate-status.json",
];

function hash(relative) {
  return createHash("sha256").update(readFileSync(path.join(root, relative))).digest("hex");
}

const before = Object.fromEntries(protectedFiles.map((file) => [file, hash(file)]));

describe("department chain", () => {
  it("builds a product draft with category, variants, locales, and seo without a catalog write", () => {
    const sample = sampleChain();
    const created = createProductDraft(sample.product);
    expect(created.code).toBe("PRODUCT_DRAFT_READY");
    expect(created.draft.categorySuggestion).toBe("bz.01");
    expect(created.draft.categoryApplyLive).toBe(false);
    expect(created.draft.seo["@type"]).toBe("Product");
    expect(created.draft.variants).toHaveLength(1);
    expect(created.catalogWrite).toBe(false);
    const updated = updateProductDraft(created, { description: "Bremsbelag für PKW, Vorderachse, Entwurf." });
    expect(updated.code).toBe("PRODUCT_DRAFT_READY");
    expect(updateProductDraft({ status: "PUBLISHED" }, { title: "x" }).code).toBe("DRAFT_REQUIRED");
    expect(createProductDraft({ ...sample.product, categoryId: "bz.20-01" }).issues).toContain("CATEGORY_RETIRED");
    expect(createProductDraft({ ...sample.product, gtin: "123" }).issues).toContain("GTIN_INVALID");
  });

  it("keeps supplier, price, stock, customer, and customs drafts inside the locks", () => {
    const sample = sampleChain();
    const feed = intakeSupplierFeed(sample.supplier);
    expect(feed).toMatchObject({ code: "SUPPLIER_FEED_DRAFT", orderSent: false, paidApi: false, network: false });
    expect(feed.applied).toHaveLength(1);
    expect(feed.duplicates).toHaveLength(1);
    const mismatch = intakeSupplierFeed({
      ...sample.supplier,
      known: [{ sku: "PAD-1", gtin: "0000000000000" }],
    });
    expect(mismatch.errors.some((item) => item.code === "GTIN_MISMATCH" || item.code === "GTIN_INVALID")).toBe(true);
    expect(intakeSupplierFeed({ ...sample.supplier, attempts: 2, body: "gtin,sku\n123,PAD-1\n" }).queue).toBe("EXPERT_REVIEW");

    const price = draftPrice(sample.price);
    expect(price).toMatchObject({ code: "VAT_UNVERIFIED", chargeable: false, vatChargeable: false, salesEnabled: false });
    expect(draftPrice({ ...sample.price, market: { sku: "OTHER", variant: "PAD-1-F", condition: "new", price: 80 } }).code).toBe("MARKET_IDENTITY_MISMATCH");

    const stock = draftStock(sample.stock);
    expect(stock).toMatchObject({ code: "STOCK_DRAFT", shownAsExact: false, purchaseStarted: false, definitive: false });
    expect(stock.buy.ok).toBe(false);
    expect(draftStock({ sku: "PAD-1", feeds: [{ sku: "PAD-1", qty: 2, updatedAt: Date.now() }, { sku: "PAD-1", qty: 9, updatedAt: Date.now() }] }).code).toBe("STOCK_INCONSISTENT");
    expect(draftStock({ sku: "MISSING", feeds: [] }).code).toBe("STOCK_NOT_FOUND");
    expect(draftStock({ sku: "PAD-1", now: Date.now(), feeds: [{ sku: "PAD-1", qty: 2, updatedAt: Date.now() - 48 * 3600 * 1000 }] }).code).toBe("STOCK_NOT_DEFINITIVE");

    const customer = draftCustomerReply(sample.customer);
    expect(customer).toMatchObject({ code: "CUSTOMER_DRAFT", sent: false, actionPerformed: false, kind: "product" });
    expect(draftCustomerReply({ text: "Bitte pay now", locale: "en" }).code).toBe("EXPERT_REVIEW");
    expect(draftCustomerReply({ text: "Mail me at ada@example.com", locale: "en" }).redacted).toContain("[REDACTED_EMAIL]");

    const customs = reviewCustoms(sample.customs);
    expect(customs).toMatchObject({ code: "EXPERT_REVIEW", sanctions: "SANCTIONS_UNVERIFIED", compliant: false, filed: false });
    expect(customs.missingDocuments).toContain("packing_list");
    expect(reviewCustoms({ ...sample.customs, documents: ["invoice", "packing_list", "origin_certificate"] })).toMatchObject({
      code: "CUSTOMS_DRAFT",
      filed: false,
      compliant: false,
    });
  });

  it("checks locale slots, seo, campaign, analytics, and independent security", () => {
    const sample = sampleChain();
    const locales = checkLocaleSlots(sample.locales);
    expect(locales.localeCount).toBe(30);
    expect(locales.targetCount).toBe(29);
    expect(locales.slots.tr.passed).toBe(true);
    expect(locales.slots.ar.passed).toBe(true);
    expect(locales.slots.de.passed).toBe(true);
    expect(locales.slots.en.passed).toBe(true);
    expect(locales.slots.lb.autoPass).toBe(false);
    expect(locales.rtl).toEqual(["ar"]);
    expect(checkLocaleSlots({ ...sample.locales, ar: "Brake pad" }).slots.ar.passed).toBe(false);

    const seo = draftSeo({ sku: "PAD-1", title: "Bremsbelag", description: "Entwurf", locales: sample.locales });
    expect(seo).toMatchObject({ code: "SEO_DRAFT", livePublish: false, chargeable: false });
    expect(draftSeo({ sku: "PAD-1", title: "Bremsbelag", description: "Entwurf", existingTitles: ["Bremsbelag"] }).code).toBe("DUPLICATE_CONTENT");
    const campaign = draftCampaign({ title: "Bremsbelag", category: "bz.01" });
    expect(campaign.pieces.map((piece) => piece.persona)).toEqual(["Mira", "Leon", "Amelia", "Adrian"]);
    expect(campaign.spend).toBe(false);
    expect(campaign.published).toBe(false);

    expect(analyzeScenarios(sample.analytics)).toMatchObject({ source: "SIMULATION", realSalesConnected: false });
    expect(esatReview({ producerId: "security", proposal: {} }).code).toBe("SELF_APPROVAL_FORBIDDEN");
    expect(esatReview({ producerId: "product", proposal: { catalogWrite: true } }).code).toBe("PRODUCTION_LOCK");
    expect(esatReview({ producerId: "product", proposal: { note: "api_key=abc" } }).code).toBe("SECRET_DETECTED");
    expect(admit(6).code).toBe("CAPACITY");
  });

  it("runs the chain through departments and an isolated autonomy task", () => {
    const chain = runDepartmentChain(sampleChain());
    expect(chain.code).toBe("DEPARTMENT_CHAIN_READY");
    expect(chain.qa.status).toBe("PASS");
    expect(chain.security).toMatchObject({ code: "ESAT_PASS", independent: true });
    expect(chain.catalogWrite).toBe(false);
    expect(chain.chargeable).toBe(false);
    expect(chain.steps).toEqual(["category", "product", "supplier", "seo", "marketing", "price", "stock", "customs", "customer", "locale", "order_simulation", "security", "analytics"]);
    expect(chain.category).toMatchObject({ suggested: "bz.01", applyLive: false });
    expect(chain.executed).toEqual({
      category: "CATEGORY_SUGGESTED",
      product: "PRODUCT_DRAFT_READY",
      supplier: "SUPPLIER_FEED_DRAFT",
      seo: "SEO_DRAFT",
      marketing: "MARKETING_DRAFT",
      price: "VAT_UNVERIFIED",
      stock: "STOCK_DRAFT",
      customs: "EXPERT_REVIEW",
      customer: "CUSTOMER_DRAFT",
      locale: "LOCALE_SLOTS_CHECKED",
      order_simulation: "ORDER_SIMULATION",
      security: "ESAT_PASS",
      analytics: "ANALYTICS_SIMULATION",
    });
    expect(chain.order).toMatchObject({ code: "ORDER_SIMULATION", realOrder: false, chargeable: false, orderSent: false });
    expect(chain.marketing).toMatchObject({ code: "MARKETING_DRAFT", spend: false, published: false, accountLinked: false });

    const workforce = createWorkforce();
    const routed = workforce.departments.handle("product", { payload: { engine: "full", chain: sampleChain() } });
    expect(routed).toMatchObject({ code: "DEPARTMENT_CHAIN_READY", performed: true, commercialStarted: false, catalogWrite: false });
    expect(workforce.departments.handle("product", { payload: { sku: "OF-1", title: "Ölfilter", categoryId: "cat-05-02" } }).code).toBe("PRODUCT_DRAFT_READY");

    const home = mkdtempSync(path.join(tmpdir(), "buzzard-dept-"));
    try {
      writeFileSync(path.join(home, "seed.json"), `${JSON.stringify({ tasks: [{ id: "dept-1", title: "Department chain", kind: "department", priority: 1 }] })}\n`);
      const engine = createAutonomy({ home });
      engine.seed();
      const step = engine.tick();
      expect(step.qa.status).toBe("PASS");
      expect(JSON.parse(readFileSync(path.join(home, "department-result.json"), "utf8")).code).toBe("DEPARTMENT_CHAIN_READY");
      expect(HANDLERS.department({ id: "live", payload: {} }, { home: path.join(root, "server/lib/workforce/records/eight-day") }).code).toBe("LIVE_HOME_LOCKED");
    } finally {
      rmSync(home, { recursive: true, force: true });
    }

    for (const file of protectedFiles) expect(hash(file)).toBe(before[file]);
  });
});
