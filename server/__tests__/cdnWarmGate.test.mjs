import { afterEach, describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  requestCdnWarm,
  evaluateCdnSafety,
  getCdnWarmAudit,
  clearCdnWarmState,
} = require("../lib/storefront/cdnWarmGate.js");
const { evaluatePhase15Storefront } = require("../lib/platform/phase15Storefront.js");
const { searchAndSort } = require("../lib/pim/catalogSearchSort.js");
const { htmlDirForLanguage } = require("../lib/i18n/rtlDir.js");
const { resolveHubLabel } = require("../lib/storefront/hubSeoLocaleService.js");
const { evaluateDevice } = require("../lib/security/deviceStandard.js");
const { evaluateSalesGate } = require("../lib/salesSafetyGate.js");
const cart = require("../lib/cartCheckout.js");
const { PRODUCTION_SAFETY_LOCK } = require("../lib/commerce/productionSafetyLock.js");
const { evaluateEgress } = require("../lib/security/egressPolicy.js");

const SECRET = "cdn-api-secret";
const envBackup = { ...process.env };
const catalog = [
  { sku: "TEX-1", title: "Leinenkleid", categoryId: "textile", price: 40, stock: 2 },
  { sku: "AUTO-1", title: "Bremsbelag", categoryId: "automotive", price: 20, stock: 4 },
];

afterEach(() => {
  process.env = { ...envBackup };
  clearCdnWarmState();
});

describe("T-15.3 CDN warm gate", () => {
  it("keeps the phase CDN check blocked and the storefront reads local", () => {
    const phase = evaluatePhase15Storefront();
    const cdn = phase.checks.find((check) => check.id === "SF_LIVE_CDN");
    const found = searchAndSort(catalog, { q: "leinen", sort: "price", order: "asc" });
    const missed = searchAndSort(catalog, { q: "does-not-exist" });
    const device = evaluateDevice({});
    expect(cdn.ok).toBe(false);
    expect(cdn.status).toBe("BLOCKED_EXTERNAL");
    expect(phase.blockedExternal).toContain("SF_LIVE_CDN");
    expect(phase.completeClaim).toBe(false);
    expect(found.liveIndex).toBe(false);
    expect(found.items.map((item) => item.sku)).toEqual(["TEX-1"]);
    expect(missed.items).toEqual([]);
    expect(htmlDirForLanguage("ar")).toBe("rtl");
    expect(htmlDirForLanguage("de")).toBe("ltr");
    expect(resolveHubLabel("cat-05", "de")).not.toBe(resolveHubLabel("cat-05", "tr"));
    expect(device.missing.length).toBeGreaterThan(0);
    expect(device.completeClaim).toBe(false);
    expect(evaluateSalesGate().status).toBe("LOCKED");
  });

  it("plans a local warm without deploying and rejects a bad path", async () => {
    const plan = await requestCdnWarm({ paths: ["/de", "/tr"], apiKey: SECRET, email: "buyer@example.test" });
    const again = await requestCdnWarm({ paths: ["/de", "/tr"], apiKey: SECRET });
    const bad = await requestCdnWarm({ paths: ["https://cdn.example.test/de"] });
    expect(plan.ok).toBe(true);
    expect(plan.code).toBe("local_plan");
    expect(plan.warmed).toBe(false);
    expect(plan.deployed).toBe(false);
    expect(plan.providerCalled).toBe(false);
    expect(plan.paths).toEqual(["/de", "/tr"]);
    expect(again.duplicateOperation).toBe(true);
    expect(again.warmed).toBe(false);
    expect(bad.code).toBe("invalid_cache_path");
    expect(JSON.stringify(getCdnWarmAudit())).not.toContain(SECRET);
    expect(JSON.stringify(getCdnWarmAudit())).not.toContain("buyer@example.test");
  });

  it("keeps checkout locked and the cart tax on the existing rates", () => {
    const de = cart.createCart({ country: "DE", currency: "EUR" });
    const fr = cart.createCart({ country: "FR", currency: "EUR" });
    const invalid = cart.addCartItem(de.cartToken, { sku: "TEX-1", quantity: 0 });
    const first = cart.addCartItem(de.cartToken, { sku: "TEX-1", title: "Leinenkleid", quantity: 1, unitPrice: 40 });
    const second = cart.addCartItem(de.cartToken, { sku: "TEX-1", title: "Leinenkleid", quantity: 1, unitPrice: 40 });
    const frItem = cart.addCartItem(fr.cartToken, { sku: "TEX-1", title: "Leinenkleid", quantity: 1, unitPrice: 40 });
    const checkout = cart.createCheckoutSession({ cartToken: de.cartToken, email: "synthetic@example.test" });
    expect(invalid.status).toBe(400);
    expect(first.items[0].qty).toBe(1);
    expect(second.items[0].qty).toBe(2);
    expect(first.taxRate).toBe(19);
    expect(frItem.taxRate).toBe(20);
    expect(checkout.code).toBe("sales_disabled");
    expect(checkout.status).toBe(403);
  });

  it("does not warm a CDN when a token exists, sales are on, or the host is denied", async () => {
    let calls = 0;
    const timeout = await requestCdnWarm({ paths: ["/timeout"], idempotencyKey: "cdn-timeout" }, {
      transport: async () => {
        calls += 1;
        const error = new Error("cdn timeout");
        error.name = "AbortError";
        error.code = "timeout";
        throw error;
      },
    });
    const again = await requestCdnWarm({ paths: ["/timeout"], idempotencyKey: "cdn-timeout" }, {
      transport: async () => {
        calls += 1;
        return { status: 200 };
      },
    });
    expect(timeout.code).toBe("pending_reconciliation");
    expect(timeout.warmed).toBe(false);
    expect(timeout.retryAllowed).toBe(false);
    expect(again.duplicateOperation).toBe(true);
    expect(calls).toBe(1);

    process.env.CDN_API_TOKEN = SECRET;
    const unarmed = await requestCdnWarm({ paths: ["/live"], dryRun: false, apiKey: SECRET });
    expect(unarmed.code).toBe("cdn_warm_not_armed");
    expect(unarmed.warmed).toBe(false);
    expect(unarmed.credentialsAreNotArming).toBe(true);

    process.env.BUZZARD_SALES_ENABLED = "1";
    expect((await requestCdnWarm({ paths: ["/sales"] })).code).toBe("sales_locked");
    process.env.BUZZARD_SALES_ENABLED = "0";
    expect(evaluateCdnSafety(false).code).toBe("production_safety_lock");
    expect(PRODUCTION_SAFETY_LOCK).toBe(true);

    clearCdnWarmState();
    const destination = "https://cdn.example.test/purge";
    expect(evaluateEgress({ destinationUrl: destination, payload: { classification: "public" } }).allowed).toBe(false);
    const armed = await requestCdnWarm({
      paths: ["/armed"],
      dryRun: false,
      cdnWarmArmed: true,
      approvedHost: "cdn.example.test",
      apiKey: SECRET,
    });
    expect(armed.code).toBe("egress_denied");
    expect(armed.warmed).toBe(false);
    expect(armed.deployed).toBe(false);
    expect(armed.networkAttempted).toBe(false);
    expect(armed.orderCreated).toBe(false);
    expect(JSON.stringify(getCdnWarmAudit())).not.toContain(SECRET);
  });
});
