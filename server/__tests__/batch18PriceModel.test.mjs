import { describe, it, expect } from "vitest";
import {
  VAT_STATUS,
  createSandbox,
  addProduct,
  addOffer,
  resolveMarketVat,
  setMarketPrice,
  matchIncoming,
  applyImport,
  rollback,
  recordOverride,
} from "./fixtures/priceModelSandbox.mjs";

const MARKET = { DE: 0.19, AT: 0.2 };

function seed() {
  return addProduct(createSandbox(), {
    id: "prod-1",
    sku: "BUZ-1",
    ean: "4006381333931",
    retailAmount: 49,
    retailCurrency: "EUR",
  });
}

describe("Batch 18 price sandbox", () => {
  it("keeps two supplier offers off the retail price", () => {
    let state = seed();
    state = addOffer(state, {
      supplierId: "s1",
      supplierSku: "A-1",
      productId: "prod-1",
      purchaseAmount: 20,
      purchaseCurrency: "EUR",
      priceBasis: "UNKNOWN",
      vatStatus: VAT_STATUS.UNKNOWN,
    });
    state = addOffer(state, {
      supplierId: "s2",
      supplierSku: "B-9",
      productId: "prod-1",
      purchaseAmount: 22,
      purchaseCurrency: "EUR",
      priceBasis: "NET",
      recommendedAmount: 48,
      recommendedCurrency: "EUR",
      vatStatus: VAT_STATUS.KNOWN,
      vatRate: 19,
    });
    expect(state.offers).toHaveLength(2);
    expect(state.offers.map((offer) => offer.purchaseAmount)).toEqual([20, 22]);
    expect(state.products[0].retailAmount).toBe(49);
  });

  it("stores market VAT without turning an empty or unknown country into Germany", () => {
    const de = resolveMarketVat(MARKET, "DE");
    const at = resolveMarketVat(MARKET, "AT");
    expect(de.vatRate).toBe(19);
    expect(at.vatRate).toBe(20);
    expect(resolveMarketVat(MARKET, "").code).toBe("empty_country");
    expect(resolveMarketVat(MARKET, null).code).toBe("empty_country");
    const unknown = resolveMarketVat(MARKET, "SE");
    expect(unknown.code).toBe("unknown_country");
    expect(unknown.country).toBe("SE");
  });

  it("keeps missing VAT unknown, zero known, and exempt separate", () => {
    let state = seed();
    state = setMarketPrice(state, {
      productId: "prod-1",
      country: "DE",
      retailAmount: 49,
      retailCurrency: "EUR",
      vatStatus: VAT_STATUS.UNKNOWN,
    });
    state = setMarketPrice(state, {
      productId: "prod-1",
      country: "AT",
      retailAmount: 49,
      retailCurrency: "EUR",
      vatStatus: VAT_STATUS.KNOWN,
      vatRate: 0,
    });
    state = setMarketPrice(state, {
      productId: "prod-1",
      country: "FR",
      retailAmount: 49,
      retailCurrency: "EUR",
      vatStatus: VAT_STATUS.EXEMPT,
      vatRate: 0,
    });
    expect(state.markets[0].vatRate).toBeNull();
    expect(state.markets[1].vatStatus).toBe("KNOWN");
    expect(state.markets[1].vatRate).toBe(0);
    expect(state.markets[2].vatStatus).toBe("EXEMPT");
    expect(state.markets[2].vatRate).toBeNull();
  });

  it("updates a duplicate supplier SKU and attaches a second supplier on the same EAN", () => {
    let state = seed();
    const first = applyImport(state, {
      key: "s1-A-1-1",
      supplierId: "s1",
      supplierSku: "A-1",
      ean: "4006381333931",
      purchaseAmount: 20,
      purchaseCurrency: "EUR",
      vatStatus: VAT_STATUS.UNKNOWN,
    });
    const again = applyImport(first.state, {
      key: "s1-A-1-2",
      supplierId: "s1",
      supplierSku: "A-1",
      ean: "4006381333931",
      purchaseAmount: 21,
      purchaseCurrency: "EUR",
      vatStatus: VAT_STATUS.UNKNOWN,
    });
    const other = applyImport(again.state, {
      key: "s2-B-9-1",
      supplierId: "s2",
      supplierSku: "B-9",
      ean: "4006381333931",
      purchaseAmount: 18,
      purchaseCurrency: "USD",
      vatStatus: VAT_STATUS.UNKNOWN,
    });
    expect(again.state.offers).toHaveLength(1);
    expect(again.state.offers[0].purchaseAmount).toBe(21);
    expect(other.state.offers).toHaveLength(2);
    expect(other.state.products[0].retailAmount).toBe(49);
    expect(other.state.events.some((event) => event.type === "currency_mismatch")).toBe(true);
    expect(matchIncoming(other.state, { name: "Similar title" }).reason).toBe("name_is_not_an_identifier");
  });

  it("does not apply a failed import and can roll back", () => {
    const before = seed();
    const failed = applyImport(before, { key: "bad", fail: true, ean: "4006381333931" });
    expect(failed.ok).toBe(false);
    expect(failed.state.offers).toHaveLength(0);
    const applied = applyImport(before, {
      key: "ok",
      supplierId: "s1",
      supplierSku: "A-1",
      ean: "4006381333931",
      purchaseAmount: 20,
      purchaseCurrency: "EUR",
      vatStatus: VAT_STATUS.UNKNOWN,
    });
    const repeat = applyImport(applied.state, {
      key: "ok",
      supplierId: "s1",
      supplierSku: "A-1",
      ean: "4006381333931",
      purchaseAmount: 99,
      purchaseCurrency: "EUR",
    });
    expect(repeat.idempotent).toBe(true);
    expect(repeat.state.offers[0].purchaseAmount).toBe(20);
    expect(rollback(before).offers).toHaveLength(0);
  });

  it("rejects an incomplete VAT override", () => {
    const state = seed();
    expect(recordOverride(state, { actorId: "a" }).ok).toBe(false);
    const saved = recordOverride(state, {
      actorId: "person-1",
      oldValue: { vatStatus: "UNKNOWN" },
      newValue: { vatStatus: "KNOWN", vatRate: 19, country: "DE" },
      changedAt: "2026-12-03T20:00:00+01:00",
      reason: "Checked the tax table",
    });
    expect(saved.ok).toBe(true);
    expect(saved.state.products[0].retailAmount).toBe(49);
  });
});
