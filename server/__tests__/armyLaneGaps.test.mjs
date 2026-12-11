import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { createWorkforce } = require("../lib/workforce");
const { createHub } = require("../lib/comms/centralHub");
const { draft } = require("../lib/film/studio");

function handle(id, payload) {
  return createWorkforce().departments.handle(id, { payload });
}

describe("army lane gaps", () => {
  it("keeps each army on its own lock when the payload asks for a live action", () => {
    expect(handle("product", { sku: "A", title: "T", categoryId: "c", locales: { de: "Ölfilter Φίλτρο" } }).code).toBe("SCRIPT_OWNERSHIP");
    expect(handle("product", { sku: "A", title: "T", categoryId: "c" }).code).toBe("PRODUCT_DRAFT_READY");
    expect(handle("supplier", { name: "Nord", country: "DE", categoryId: "c", order: true }).code).toBe("COMMERCIAL_BLOCKED");
    expect(handle("stock", { onHand: 1, reorderPoint: 4, buy: true })).toMatchObject({ code: "COMMERCIAL_BLOCKED", commercialStarted: false });
    expect(handle("price", { currency: "EUR", cost: 10, marginPercent: 20, charge: true }).code).toBe("COMMERCIAL_BLOCKED");
    expect(handle("order", {}).code).toBe("ORDER_SIMULATION");
    expect(handle("order", { status: "SIMULATED", event: "cancel" })).toMatchObject({ code: "ORDER_SIMULATION", proposal: { status: "CANCEL_SIMULATED", realOrder: false } });
    expect(handle("order", { event: "pay" }).code).toBe("COMMERCIAL_BLOCKED");
    expect(handle("finance", {}).code).toBe("FINANCE_SIMULATION");
    expect(handle("finance", { post: true }).code).toBe("COMMERCIAL_BLOCKED");
    expect(handle("finance", { lines: [{ account: "bank", side: "debit", amount: 3, currency: "EUR" }] })).toMatchObject({ code: "JOURNAL_UNBALANCED", performed: false });
    expect(handle("logistics", {}).code).toBe("LOGISTICS_SIMULATION");
    expect(handle("logistics", { label: true })).toMatchObject({ code: "SHIPMENT_BLOCKED", proposal: { labelCreated: false } });
    expect(handle("customs", { description: "Ölfilter", file: true })).toMatchObject({ code: "FILING_BLOCKED", proposal: { filed: false } });
    expect(handle("customer", { text: "Yazın a@b.co" })).toMatchObject({
      code: "CUSTOMER_DRAFT_READY",
      proposal: { sent: false, containsEmail: false, reply: "Konu alındı: Yazın [REDACTED_EMAIL]" },
    });
    expect(handle("seo", { title: "Filtre", publish: true })).toMatchObject({ code: "SEO_PUBLISH_BLOCKED", proposal: { published: false } });
    expect(handle("website", {}).code).toBe("WEBSITE_DRAFT");
    expect(handle("website", { publish: true })).toMatchObject({ code: "WEBSITE_PUBLISH_BLOCKED", proposal: { livePublish: false } });
    const tabletCss = "@media (min-width: 769px) and (max-width: 1024px) { .home-page{} .cart-page{} .checkout-page{} .search-wrap{} .products-grid{} }";
    expect(handle("website", { css: tabletCss })).toMatchObject({ code: "TABLET_LAYOUT_READY", proposal: { livePublish: false, published: false } });
    expect(handle("website", { css: ".products-grid {}" })).toMatchObject({ code: "TABLET_LAYOUT_GAP", performed: false });
    expect(handle("website", { pages: { "components/ProductList.tsx": "layout-tablet-safe" } })).toMatchObject({ code: "PAGE_TABLET_GAP", performed: false });
    expect(handle("marketing", { text: "Taslak", send: true }).code).toBe("COMMERCIAL_BLOCKED");
  });

  it("holds a team status in the unsent WhatsApp outbox", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "buzzard-lane-"));
    const hub = createHub({ storePath: path.join(dir, "hub.json"), safeCap: 4 });
    const accepted = hub.accept({ idempotencyKey: "status:security", from: "security", to: "hub", kind: "status", body: { notify: true } });
    expect(hub.deliver(accepted.message.id).code).toBe("DELIVERED");
    expect(hub.process(accepted.message.id).code).toBe("PROCESSED");
    expect(hub.store.outbox).toHaveLength(1);
    expect(hub.store.outbox[0]).toMatchObject({ state: "UNSENT", sent: false, code: "WHATSAPP_SEND_DENIED" });
    expect(hub.snapshot().whatsappSent).toBe(0);
  });

  it("marks a film draft as not compositing the four characters", () => {
    const card = draft({ kind: "brand", title: "Buzzard", cast: ["pusat", "amelia", "adrian", "mira", "leon"] });
    expect(card).toMatchObject({ code: "FILM_DRAFT", rendered: false, charactersComposited: false, spend: false });
    expect(card.blocked).toEqual(["amelia", "adrian", "mira", "leon"]);
  });
});
