import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { createWorkforce } = require("../lib/workforce");
const { sampleChain } = require("../lib/workforce/departments/flow");
const { createProductDraft } = require("../lib/workforce/departments/productDraft");
const { intakeSupplierFeed, createSupplierProfile, matchSupplierPrice } = require("../lib/workforce/departments/supplierIntake");
const { draftMarketing } = require("../lib/workforce/departments/seoMarketing");
const { simulateOrder } = require("../lib/workforce/departments/orderSimulation");
const { review } = require("../lib/workforce/autonomy/qa");
const { esatReview } = require("../lib/workforce/departments/securityReview");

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

function identifiers() {
  const sample = sampleChain();
  const draft = createProductDraft(sample.product);
  return { sample, primary: draft.draft.gtin, variant: draft.draft.variants[0].gtin };
}

describe("phase 3 supplier marketing order", () => {
  it("normalizes local supplier fixtures and rejects stale or conflicting rows", () => {
    const { sample, primary, variant } = identifiers();
    const profile = createSupplierProfile({ id: "local-fixture", format: "csv", currency: "EUR" });
    expect(profile).toMatchObject({ code: "SUPPLIER_PROFILE", catalogWrite: false });
    expect(profile.profile.credentials).toBeNull();
    expect(createSupplierProfile({ id: "remote", format: "rest", endpoint: "https://supplier.example/orders" }).code).toBe("LIVE_SUPPLIER_BLOCKED");

    const csv = intakeSupplierFeed(sample.supplier);
    expect(csv).toMatchObject({ code: "SUPPLIER_FEED_DRAFT", network: false, paidApi: false, orderSent: false, catalogWrite: false, shownAsExact: false });
    expect(csv.duplicates).toHaveLength(1);
    expect(csv.normalized[0]).toMatchObject({ sku: "PAD-1", variant: "PAD-1-F", currency: "EUR", stale: false, definitive: false, shownAsExact: false });
    expect(matchSupplierPrice(csv.normalized[0], { sku: "PAD-1", variant: "PAD-1-F" }).code).toBe("SUPPLIER_PRICE_MATCHED");
    expect(matchSupplierPrice(csv.normalized[0], { sku: "OTHER", variant: "PAD-1-F" }).code).toBe("SUPPLIER_SKU_MISMATCH");
    expect(matchSupplierPrice(csv.normalized[0], { sku: "PAD-1", variant: "PAD-1-R" }).code).toBe("SUPPLIER_VARIANT_MISMATCH");

    const xml = intakeSupplierFeed({
      supplierId: "local-fixture",
      format: "xml",
      kind: "product",
      body: `<items><item><gtin>${primary}</gtin><sku>PAD-1</sku><variant>PAD-1-F</variant><qty>4</qty><price>12</price><currency>EUR</currency></item></items>`,
    });
    const json = intakeSupplierFeed({
      supplierId: "local-fixture",
      format: "json",
      kind: "product",
      body: { items: [{ gtin: primary, sku: "PAD-1", variant: "PAD-1-F", qty: 4, price: 12, currency: "EUR" }] },
    });
    const rest = intakeSupplierFeed({
      supplierId: "local-fixture",
      format: "rest",
      kind: "stock",
      body: { items: [{ gtin: primary, sku: "PAD-1", qty: 4 }] },
    });
    const manual = intakeSupplierFeed({
      supplierId: "local-fixture",
      format: "manual",
      kind: "price",
      rows: [{ gtin: primary, sku: "PAD-1", price: 12, currency: "EUR" }],
    });
    expect([xml, json, rest, manual].map((feed) => feed.code)).toEqual(["SUPPLIER_FEED_DRAFT", "SUPPLIER_FEED_DRAFT", "SUPPLIER_FEED_DRAFT", "SUPPLIER_FEED_DRAFT"]);
    expect(rest.network).toBe(false);
    expect(intakeSupplierFeed({ ...sample.supplier, apiKey: "local-key" }).code).toBe("LIVE_SUPPLIER_BLOCKED");

    const stale = intakeSupplierFeed({
      supplierId: "local-fixture",
      format: "json",
      kind: "stock",
      body: { items: [{ gtin: primary, sku: "PAD-1", qty: 4, updatedAt: Date.now() - 48 * 3600 * 1000 }] },
    });
    expect(stale.normalized[0]).toMatchObject({ stale: true, shownAsExact: false, definitive: false });
    expect(simulateOrder({ sku: "PAD-1", supplierSku: "PAD-1", stale: true, priceCode: "VAT_UNVERIFIED", chargeable: false }).code).toBe("STOCK_NOT_DEFINITIVE");

    const conflict = intakeSupplierFeed({
      supplierId: "local-fixture",
      format: "json",
      kind: "product",
      body: { items: [{ gtin: primary, sku: "PAD-1" }, { gtin: variant, sku: "PAD-1" }] },
    });
    expect(conflict.errors.some((item) => item.code === "SUPPLIER_CONFLICT")).toBe(true);
    expect(conflict.catalogWrite).toBe(false);
  });

  it("keeps marketing personas apart and blocks unverified claims", () => {
    const draft = draftMarketing({ title: "Bremsbelag", description: "Vorderachse", category: "bz.01", locale: "de", country: "DE", seoCode: "SEO_DRAFT", claims: ["Bremsbelag"] });
    expect(draft.code).toBe("MARKETING_DRAFT");
    expect(draft.pieces.map((piece) => [piece.persona, piece.role])).toEqual([
      ["Mira", "influencer"],
      ["Leon", "influencer"],
      ["Amelia", "ambassador"],
      ["Adrian", "ambassador"],
    ]);
    expect(draft.pieces.every((piece) => piece.locale === "de" && piece.country === "DE" && piece.brand === "black-gold")).toBe(true);
    expect(draft).toMatchObject({ spend: false, published: false, accountLinked: false, catalogWrite: false });
    expect(draftMarketing({ title: "Bremsbelag", locale: "de", country: "DE", claims: ["lifetime warranty"] }).code).toBe("UNVERIFIED_CLAIM_BLOCKED");
    const arabic = draftMarketing({ title: "Bremsbelag", locale: "ar", country: "DE", claims: ["Bremsbelag"] });
    expect(arabic.pieces.every((piece) => piece.locale === "ar" && /\p{Script=Arabic}/u.test(piece.text))).toBe(true);
    const turkish = draftMarketing({ title: "Bremsbelag", locale: "tr", country: "TR", claims: ["Bremsbelag"] });
    expect(turkish.pieces[0].locale).toBe("tr");
    expect(turkish.pieces[0].country).toBe("TR");

    const qa = review({
      producerId: "marketing_profile",
      reviewerId: "qa_independent",
      result: { tests: [{ name: "unit:marketing", passed: true }], catalogWrite: false },
    });
    expect(qa.status).toBe("PASS");
    expect(esatReview({
      producerId: "marketing_profile",
      departmentId: "marketing",
      proposal: { spend: false, published: false, catalogWrite: false, chargeable: false, orderSent: false },
    }).code).toBe("ESAT_PASS");
  });

  it("simulates an order without charging, buying, or shipping", () => {
    const simulation = simulateOrder({
      sku: "PAD-1",
      variant: "PAD-1-F",
      supplierSku: "PAD-1",
      supplierVariant: "PAD-1-F",
      vatVerified: false,
      priceCode: "VAT_UNVERIFIED",
      chargeable: false,
      stockCode: "STOCK_DRAFT",
      shownAsExact: false,
      shippingCost: 1,
    });
    expect(simulation).toMatchObject({
      code: "ORDER_SIMULATION",
      realOrder: false,
      vat: "VAT_UNVERIFIED",
      chargeable: false,
      orderSent: false,
      purchaseStarted: false,
      paymentStarted: false,
      shipmentCreated: false,
      labelCreated: false,
      catalogWrite: false,
    });
    expect(simulation.cancel.executed).toBe(false);
    expect(simulation.return.executed).toBe(false);
    expect(simulation.supplierPrep.orderSent).toBe(false);
    expect(simulateOrder({ ...simulation, execute: true, sku: "PAD-1", supplierSku: "PAD-1", priceCode: "VAT_UNVERIFIED" }).code).toBe("COMMERCIAL_BLOCKED");
    expect(simulateOrder({ sku: "PAD-1", supplierSku: "PAD-1", pay: true, priceCode: "VAT_UNVERIFIED", chargeable: false }).code).toBe("COMMERCIAL_BLOCKED");
    expect(simulateOrder({ sku: "PAD-1", supplierSku: "PAD-1", ship: true, priceCode: "VAT_UNVERIFIED", chargeable: false }).code).toBe("COMMERCIAL_BLOCKED");
    expect(simulateOrder({ sku: "PAD-1", supplierSku: "PAD-1", purchase: true, priceCode: "VAT_UNVERIFIED", chargeable: false }).code).toBe("COMMERCIAL_BLOCKED");
    expect(simulateOrder({ sku: "PAD-1", supplierSku: "PAD-1", priceCode: "PRICE_DRAFT", chargeable: false }).code).toBe("VAT_UNVERIFIED");

    const workforce = createWorkforce();
    expect(workforce.departments.handle("order", { payload: { sku: "PAD-1" } })).toMatchObject({
      code: "ORDER_SIMULATION",
      commercialStarted: false,
      catalogWrite: false,
    });
    expect(workforce.departments.handle("order", { payload: { action: "order" } }).code).toBe("COMMERCIAL_BLOCKED");
    expect(workforce.factory.pick("supplier").id).toBe("supplier_profile");
    expect(workforce.factory.pick("marketing").id).toBe("marketing_profile");
    expect(workforce.factory.pick("order").id).toBe("order_profile");
    expect(workforce.factory.planConcurrency(20)).toBe(6);

    const sample = sampleChain();
    sample.customs = { ...sample.customs, documents: ["invoice", "packing_list", "origin_certificate"] };
    const chain = workforce.command.runChain(workforce.human, { chainId: "phase3", chain: sample });
    expect(chain.code).toBe("CHAIN_READY");
    expect(chain.qa.status).toBe("PASS");
    expect(chain.security.code).toBe("ESAT_PASS");
    expect(chain.chargeable).toBe(false);
    expect(chain.steps.map((step) => step.department)).toContain("supplier");
    expect(chain.steps.map((step) => step.department)).toContain("marketing");
    expect(chain.steps.map((step) => step.department)).toContain("order_simulation");
    expect(workforce.factory.busyCount()).toBe(0);

    const broken = { ...sample, product: { ...sample.product, categoryId: "bz.20" } };
    workforce.command.runChain(workforce.human, { chainId: "phase3-retired", chain: broken });
    workforce.command.runChain(workforce.human, { chainId: "phase3-retired", chain: broken });
    expect(workforce.command.runChain(workforce.human, { chainId: "phase3-retired", chain: broken }).code).toBe("EXPERT_QUEUE");

    for (const file of protectedFiles) expect(hash(file)).toBe(before[file]);
  });
});
