import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { createWorkforce } = require("../lib/workforce");
const { createArmyDesk, classifyException, repeatDecision } = require("../lib/workforce/armies");
const campaign = require("../lib/workforce/armies/campaign");
const nextWave = require("../lib/workforce/armies/continue");
const { auditLocaleScripts } = require("../lib/workforce/translation/gapScan");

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

describe("twelve army desk", () => {
  it("keeps TecDoc, stock, SEPA, and carrier work local", () => {
    const desk = createArmyDesk({ security: { authorize: () => ({ ok: true }) }, queue: {}, factory: {}, memory: null, root });
    expect(desk.tecdocReadiness({ brand: "VW" }).code).toBe("TECDOC_INCOMPLETE");
    expect(desk.tecdocReadiness({ sku: "X", gtin: "4006381333931", brand: "NoSuch", model: "None" }).code).toBe("TECDOC_UNMATCHED");
    const ready = desk.tecdocReadiness({ sku: "PAD-1", gtin: "4006381333931", brand: "VW", model: "Golf" });
    expect(ready).toMatchObject({ code: "TECDOC_READY", network: false, catalogWrite: false });

    const stale = Date.now() - 48 * 60 * 60 * 1000;
    const alert = desk.stockAlert([
      { sku: "PAD-1", qty: 4, updatedAt: Date.now() },
      { sku: "PAD-1", qty: 1, updatedAt: stale },
    ]);
    expect(alert.alerts.map((item) => item.code).sort()).toEqual(["STOCK_MISMATCH", "STOCK_STALE"]);
    expect(alert).toMatchObject({ shownAsExact: false, purchaseStarted: false });

    expect(desk.simulateSepa({ debit: 10, credit: 10 })).toMatchObject({ code: "FINANCE_SIMULATION", moved: false, captured: false });
    expect(desk.simulateSepa({ debit: 10, credit: 9, transfer: true })).toMatchObject({ code: "COMMERCIAL_BLOCKED", moved: false });

    const quotes = desk.quoteCarriers({});
    expect(quotes.code).toBe("LOGISTICS_SIMULATION");
    expect(quotes.quotes.map((item) => item.carrier)).toEqual(["DHL", "DPD", "GLS", "Hermes", "UPS"]);
    expect(quotes.quotes.every((item) => item.liveShipment === false && item.labelCreated === false)).toBe(true);
    expect(desk.quoteCarriers({ ship: true })).toMatchObject({ code: "SHIPMENT_BLOCKED", liveShipment: false, labelCreated: false });
  });

  it("reads the existing tablet breakpoint without publishing", () => {
    const desk = createArmyDesk({ security: { authorize: () => ({ ok: true }) }, queue: {}, factory: {}, memory: null, root });
    const css = readFileSync(path.join(root, "styles/storefront-responsive.css"), "utf8");
    expect(desk.readViewport(css, 400).band).toBe("mobile");
    expect(desk.readViewport(css, 800)).toMatchObject({ band: "tablet", code: "VIEWPORT_READY", livePublish: false });
    expect(desk.readViewport(css, 1200).band).toBe("desktop");
  });

  it("runs all twelve armies inside six slots and leaves translation queued", () => {
    const workforce = createWorkforce({ maxConcurrent: 6 });
    const translation = workforce.queue.enqueue({
      id: "translation-keep",
      kind: "translation",
      department: "translation",
      assignee: "translator_1",
      idempotencyKey: "translation:keep",
      payload: { acceptance: "approved translations stay untouched" },
    });
    const report = workforce.command.runArmies(workforce.human, {});
    expect(report.code).toBe("ARMY_REPORT");
    expect(report.ok).toBe(true);
    expect(report.activeArmies).toBe(12);
    expect(report.capacity).toBe(6);
    expect(report.peakConcurrent).toBe(6);
    expect(report.busy).toBe(0);
    expect(report.completed.sort()).toEqual(["customer", "customs", "finance", "logistics", "marketing", "order", "price", "product", "security", "stock", "supplier", "website"]);
    expect(report.expert).toEqual([]);
    expect(report.locks).toEqual({ catalogWrite: false, commercialStarted: false, chargeable: false, liveCutover: false });
    expect(report.steps.every((step) => step.qa === "PASS" && step.security === "ESAT_PASS")).toBe(true);
    expect(workforce.queue.get(translation.task.id).state).toBe("QUEUED");
    expect(workforce.factory.busyCount()).toBe(0);
    expect(workforce.factory.pick("finance").id).toBe("finance_profile");
    expect(workforce.factory.pick("logistics").id).toBe("logistics_profile");
    expect(workforce.factory.pick("website").id).toBe("website_profile");
    const again = workforce.command.runArmies(workforce.human, {});
    expect(again.completed).toHaveLength(12);
    expect(again.steps).toEqual([]);
    expect(workforce.queue.list().filter((task) => task.kind === "army" && task.state === "COMPLETED")).toHaveLength(12);
  });

  it("keeps a shared file to one leased owner and sends a broken army to the expert queue", () => {
    const workforce = createWorkforce({ maxConcurrent: 6 });
    const blocker = workforce.queue.enqueue({
      id: "file-lock",
      kind: "hold",
      department: "product",
      assignee: "product_profile",
      ownedFiles: ["armies/product"],
      idempotencyKey: "hold:product",
    });
    expect(workforce.queue.lease({ agentId: "product_profile", taskId: blocker.task.id }).ok).toBe(true);
    const blocked = workforce.command.runArmies(workforce.human, {});
    expect(blocked.retry).toContain("product");
    expect(blocked.completed).not.toContain("product");
    expect(blocked.completed).toContain("website");
    expect(workforce.queue.get("army-product").state).toBe("QUEUED");
    expect(workforce.queue.runningCount()).toBe(1);

    const failing = createWorkforce({ maxConcurrent: 6 });
    const failed = failing.command.runArmies(failing.human, { failArmy: "finance" });
    expect(failed.expert).toEqual(["finance"]);
    expect(failed.completed).toHaveLength(11);
    expect(failed.ok).toBe(false);
    expect(failed.peakConcurrent).toBeLessThanOrEqual(6);
    expect(failing.factory.busyCount()).toBe(0);
    expect(failing.queue.get("army-finance").state).toBe("FAILED");
    expect(failing.queue.get("army-finance").attempts).toBe(3);
  });

  it("advances each army once, then finds no new task", () => {
    const workforce = createWorkforce({ maxConcurrent: 6 });
    const kept = workforce.queue.enqueue({
      id: "translation-keep",
      kind: "translation",
      department: "translation",
      assignee: "translator_1",
      idempotencyKey: "translation:keep",
      payload: { acceptance: "approved translations stay untouched" },
    });
    const advanced = workforce.command.advanceArmies(workforce.human, {});
    expect(advanced.code).toBe("ARMY_ADVANCED");
    expect(advanced.ok).toBe(true);
    expect(advanced.created).toHaveLength(12);
    expect(advanced.rescanCreated).toEqual([]);
    expect(advanced.nextCompleted).toHaveLength(12);
    expect(advanced.translation).toMatchObject({ code: "TRANSLATION_GUARD_PASS", qa: "PASS", security: "ESAT_PASS" });
    expect(advanced.steps.map((step) => step.code).sort()).toEqual([
      "ANOMALY_CLEAR",
      "JOURNAL_SIMULATION",
      "ORDER_SIMULATION",
      "PRODUCT_COPY_DRAFT",
      "RETURN_PLAN",
      "SERVICE_CASE_DRAFT",
      "STOCK_SYNC_DRAFT",
      "SUPPLIER_FEED_DRAFT",
      "TABLET_LAYOUT_READY",
      "TECDOC_ARTICLE_SANDBOX",
      "VAT_UNVERIFIED",
      "VAT_UNVERIFIED",
    ]);
    expect(advanced.steps.every((step) => step.qa === "PASS" && step.security === "ESAT_PASS" && step.passed === true)).toBe(true);
    expect(advanced.peakConcurrent).toBeLessThanOrEqual(6);
    expect(advanced.busy).toBe(0);
    expect(workforce.queue.get(kept.task.id).state).toBe("QUEUED");
    const idle = workforce.command.advanceArmies(workforce.human, {});
    expect(idle.code).toBe("SCAN_IDLE");
    expect(idle.created).toEqual([]);
    expect(idle.rescanCreated).toEqual([]);
    expect(workforce.queue.list().filter((task) => task.idempotencyKey && task.idempotencyKey.endsWith(":next"))).toHaveLength(12);
  });

  it("rejects commercial shortcuts in the new army functions", () => {
    expect(campaign.bindTecdocArticle({ sku: "MOCK-001", gtin: "400638133393", article: "MOCK-001" }).code).toBe("GTIN_INVALID");
    expect(campaign.bindTecdocArticle({ sku: "PAD-1", gtin: "4006381333937", article: "PAD-1" })).toMatchObject({ code: "TECDOC_ARTICLE_UNVERIFIED", live: false, network: false, catalogWrite: false });
    expect(campaign.quoteCountries({ sku: "PAD-1", variant: "PAD-1-F", condition: "new", supplierCost: 10, vatVerified: true })).toMatchObject({ code: "VAT_UNVERIFIED", chargeable: false, salesEnabled: false });
    expect(campaign.syncSupplierStock([{ sku: "PAD-1", qty: 1, definitive: true, updatedAt: Date.now() }])).toMatchObject({ code: "STOCK_EXACT_FORBIDDEN", purchaseStarted: false, shownAsExact: false });
    expect(campaign.advanceOrder({ status: "SIMULATED" }, "pay")).toMatchObject({ code: "COMMERCIAL_BLOCKED", realOrder: false, paymentStarted: false });
    expect(campaign.advanceOrder({ status: "SIMULATED" }, "cancel")).toMatchObject({ code: "ORDER_SIMULATION", status: "CANCEL_SIMULATED", realOrder: false });
    expect(campaign.postJournal({ post: true, lines: [] })).toMatchObject({ code: "COMMERCIAL_BLOCKED", posted: false, moved: false });
    expect(campaign.postJournal({ lines: [{ account: "bank", side: "debit", amount: 10, currency: "EUR" }, { account: "clearing", side: "credit", amount: 4, currency: "EUR" }] }).code).toBe("JOURNAL_UNBALANCED");
    expect(campaign.planCarrierReturn({ carrier: "DHL", label: true })).toMatchObject({ code: "SHIPMENT_BLOCKED", liveShipment: false, labelCreated: false });
    expect(campaign.assessDestination({ country: "DE", vatVerified: true, sanctionsClear: true })).toMatchObject({ code: "SANCTIONS_CLEARANCE_FORBIDDEN", sanctions: "SANCTIONS_UNVERIFIED", filed: false, chargeable: false });
    expect(campaign.assessDestination({ country: "DE", file: true })).toMatchObject({ code: "FILING_BLOCKED", filed: false });
    expect(campaign.openServiceCase({ text: "Bitte pay jetzt", locale: "de" })).toMatchObject({ sent: false, actionPerformed: false, catalogWrite: false });
    expect(campaign.draftProductCopy({ title: "Bremsbelag", description: "Vorderachse", claims: ["lifetime warranty"] }).code).toBe("UNVERIFIED_CLAIM_BLOCKED");
    expect(campaign.draftProductCopy({ title: "Bremsbelag", description: "Vorderachse", claims: ["Bremsbelag"], locales: { ar: "latin" } }).code).toBe("ARABIC_SCRIPT_REQUIRED");
    expect(campaign.detectAnomaly([{ source: "checkout", chargeable: true }])).toMatchObject({ code: "ANOMALY_DETECTED", chargeable: false });
    expect(campaign.guardApprovedTranslation({ status: "ONAYLANDI", text: "Bremsbelag" }, { text: "Brake pad" })).toMatchObject({ code: "APPROVED_LOCKED", applied: false, text: "Bremsbelag", catalogWrite: false });
    expect(campaign.guardApprovedTranslation({ status: "ONAYLANDI", text: "Bremsbelag", weak: true }, { autoPass: true }).code).toBe("WEAK_LOCALE_NO_AUTO_PASS");
    const css = readFileSync(path.join(root, "styles/storefront-responsive.css"), "utf8");
    expect(campaign.tabletContract(css)).toMatchObject({ code: "TABLET_LAYOUT_READY", livePublish: false });
    expect(campaign.tabletContract(".products-grid {}").code).toBe("TABLET_LAYOUT_GAP");
  });

  it("continues each army once, then reports SCAN_IDLE", () => {
    const workforce = createWorkforce({ maxConcurrent: 6 });
    expect(workforce.command.continueArmies(workforce.human, {}).code).toBe("DEPENDENCY_OPEN");
    expect(workforce.command.advanceArmies(workforce.human, {}).code).toBe("ARMY_ADVANCED");
    const continued = workforce.command.continueArmies(workforce.human, {});
    expect(continued.code).toBe("ARMY_CONTINUED");
    expect(continued.ok).toBe(true);
    expect(continued.created).toHaveLength(12);
    expect(continued.completed).toHaveLength(12);
    expect(continued.peakConcurrent).toBeLessThanOrEqual(6);
    expect(continued.busy).toBe(0);
    expect(continued.steps.every((step) => step.qa === "PASS" && step.security === "ESAT_PASS" && step.passed === true)).toBe(true);
    expect(continued.steps.map((step) => step.code).sort()).toEqual([
      "ATTRIBUTE_DRAFT",
      "CARRIER_RANK_DRAFT",
      "CLEARING_MATCHED",
      "COMPLAINT_DRAFT",
      "HS_HINT_DRAFT",
      "LOCK_AUDIT_CLEAR",
      "PAGE_TABLET_READY",
      "PRODUCT_LOCALE_DRAFT",
      "REFUND_SIMULATION",
      "RESERVE_SIMULATION",
      "SUPPLIER_QUOTE_DRAFT",
      "VAT_UNVERIFIED",
    ]);
    const idle = workforce.command.continueArmies(workforce.human, {});
    expect(idle.code).toBe("SCAN_IDLE");
    expect(idle.created).toEqual([]);
    expect(workforce.command.advanceArmies(workforce.human, {}).code).toBe("SCAN_IDLE");
  });

  it("keeps the further army functions inside the commercial locks", () => {
    expect(nextWave.assessAttributes({ sku: "PAD-1", gtin: "400638133393", variant: "PAD-1-F", attributes: [{ name: "axle", value: "front" }] }).code).toBe("ATTRIBUTE_GAP");
    expect(nextWave.chooseFreshestQuote([{ supplierId: "a", sku: "PAD-1", price: 9, updatedAt: Date.now(), order: true }])).toMatchObject({ code: "COMMERCIAL_BLOCKED", orderSent: false });
    expect(nextWave.chooseFreshestQuote([{ supplierId: "a", sku: "PAD-1", price: 9, updatedAt: Date.now(), stale: true }]).code).toBe("STOCK_NOT_DEFINITIVE");
    expect(nextWave.marginFloor({ cost: 10, net: 14, chargeable: true, vatVerified: true })).toMatchObject({ code: "VAT_UNVERIFIED", chargeable: false, salesEnabled: false, vatVerified: false });
    expect(nextWave.marginFloor({ cost: 13.5, net: 14 })).toMatchObject({ code: "MARGIN_BELOW_FLOOR", chargeable: false, salesEnabled: false });
    expect(nextWave.holdStock({ available: 1, requested: 2 })).toMatchObject({ code: "RESERVE_EXCEEDS", purchaseStarted: false });
    expect(nextWave.holdStock({ available: 4, requested: 1, buy: true })).toMatchObject({ code: "COMMERCIAL_BLOCKED", purchaseStarted: false });
    expect(nextWave.simulateRefund({ status: "RETURN_SIMULATED", amount: 5, capture: true })).toMatchObject({ code: "COMMERCIAL_BLOCKED", executed: false, moved: false });
    expect(nextWave.matchClearing({ invoice: 10, payment: 4, post: true })).toMatchObject({ code: "COMMERCIAL_BLOCKED", posted: false });
    expect(nextWave.matchClearing({ invoice: 10, payment: 4 })).toMatchObject({ code: "CLEARING_DIFFERENCE", difference: 6, posted: false });
    expect(nextWave.rankCarrierQuotes({ label: true, quotes: [{ carrier: "DHL", price: 1, transitDays: 1 }] })).toMatchObject({ code: "SHIPMENT_BLOCKED", labelCreated: false });
    expect(nextWave.compareHsHints({ hints: ["8708.30", "8708.99"], file: true })).toMatchObject({ code: "FILING_BLOCKED", filed: false, sanctions: "SANCTIONS_UNVERIFIED" });
    expect(nextWave.compareHsHints({ hints: ["8708.30", "8708.99"] }).code).toBe("HS_CONFLICT");
    const complaint = nextWave.classifyComplaint({ text: "Beschwerde kunde@example.com 123456" });
    expect(complaint).toMatchObject({ code: "COMPLAINT_DRAFT", sent: false, containsEmail: false });
    expect(complaint.redacted).not.toContain("kunde@example.com");
    expect(nextWave.ownLocaleCopy({ ar: { text: "Brake pad", rtl: true } }).code).toBe("ARABIC_SCRIPT_REQUIRED");
    expect(nextWave.ownLocaleCopy({ ar: { text: "وسادة الفرامل", rtl: false } }).code).toBe("ARABIC_RTL_REQUIRED");
    expect(nextWave.ownLocaleCopy({ en: { text: "وسادة الفرامل" } }).code).toBe("SCRIPT_OWNERSHIP");
    expect(nextWave.ownLocaleCopy({ de: { text: "lifetime warranty" } }).code).toBe("UNVERIFIED_CLAIM_BLOCKED");
    expect(nextWave.auditLocks([{ source: "checkout", chargeable: true }])).toMatchObject({ code: "ANOMALY_DETECTED", catalogWrite: false });
    const audit = auditLocaleScripts({
      de: { text: "Bremsbelag", status: "ONAYLANDI" },
      ar: { text: "latin", rtl: true },
      lb: { text: "Bremsbelag", autoPass: true },
    });
    expect(audit.localeCount).toBe(30);
    expect(audit.catalogWrite).toBe(false);
    expect(audit.c01Write).toBe(false);
    expect(audit.created.length).toBeLessThanOrEqual(3);
    expect(audit.findings.find((item) => item.locale === "de")).toMatchObject({ code: "APPROVED_UNCHANGED", text: "Bremsbelag", applied: false });
    expect(audit.findings.some((item) => item.code === "ARABIC_SCRIPT_REQUIRED")).toBe(true);
    expect(audit.findings.some((item) => item.code === "WEAK_LOCALE_NO_AUTO_PASS")).toBe(true);
    for (const file of protectedFiles) expect(hash(file)).toBe(before[file]);
  });

  it("blocks live commerce on the new department handlers", () => {
    const workforce = createWorkforce({ maxConcurrent: 6 });
    expect(workforce.departments.handle("finance", { payload: {} }).code).toBe("FINANCE_SIMULATION");
    expect(workforce.departments.handle("logistics", { payload: {} }).code).toBe("LOGISTICS_SIMULATION");
    expect(workforce.departments.handle("website", { payload: {} }).code).toBe("WEBSITE_DRAFT");
    expect(workforce.departments.handle("finance", { payload: { action: "pay" } })).toMatchObject({ code: "COMMERCIAL_BLOCKED", commercialStarted: false, catalogWrite: false });
    for (const file of protectedFiles) expect(hash(file)).toBe(before[file]);
  });

  it("parks a known blocked exception and retries an unknown one at most three times", () => {
    expect(classifyException({ code: "MODEL_NOT_INSTALLED" }, 3)).toMatchObject({
      code: "MODEL_NOT_INSTALLED",
      rootCause: "MODEL_NOT_INSTALLED",
      attempts: 3,
      retry: false,
      catalogWrite: false,
      commercialStarted: false,
      processTouched: false,
    });
    expect(classifyException(new Error("boom"), 1)).toMatchObject({ code: "ARMY_EXCEPTION", rootCause: "UNCLASSIFIED", retry: true, attempts: 1 });
    expect(classifyException(new Error("boom"), 3).retry).toBe(false);
    const workforce = createWorkforce({ maxConcurrent: 6 });
    const queued = workforce.queue.enqueue({
      id: "army-exception-model",
      department: "translation",
      specialty: "translation",
      assignee: "translator_1",
      idempotencyKey: "exception:model",
      maxAttempts: 3,
      payload: { acceptance: "do not retry a missing model" },
    });
    const leased = workforce.queue.lease({ agentId: "translator_1", taskId: queued.task.id });
    const parked = workforce.queue.park(leased.task.leaseOwner, leased.task.id, "BLOCKED", "MODEL_NOT_INSTALLED");
    expect(parked.task.state).toBe("BLOCKED");
    expect(parked.task.lastError).toBe("MODEL_NOT_INSTALLED");
    expect(workforce.queue.list({ state: "QUEUED" }).some((task) => task.id === queued.task.id)).toBe(false);
  });

  it("skips a known blocked lesson and still allows an unknown failure to retry", () => {
    expect(repeatDecision({ blocked: true, lesson: "MODEL_NOT_INSTALLED" })).toEqual({ skip: true, code: "MODEL_NOT_INSTALLED" });
    expect(repeatDecision({ blocked: true, lesson: "ARMY_EXCEPTION" })).toEqual({ skip: false });
    expect(repeatDecision({ blocked: false, code: "NO_LESSON" })).toEqual({ skip: false });
    const workforce = createWorkforce({ maxConcurrent: 6 });
    const caller = { id: "translator_1", kind: "agent", department: "translation" };
    workforce.memory.recordFailure(caller, { scope: "department.chain", key: "exception:repeat", reason: "MODEL_NOT_INSTALLED", department: "translation" });
    const lesson = workforce.memory.repeatBlocked(caller, { scope: "department.chain", key: "exception:repeat" });
    expect(repeatDecision(lesson)).toEqual({ skip: true, code: "MODEL_NOT_INSTALLED" });
  });
});
