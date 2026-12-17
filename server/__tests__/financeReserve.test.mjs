import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { EMERGENCY_RATE_ON_NET_PROFIT, quoteReserve, split } = require("../lib/finance/taxReserves.js");

describe("finance reserve", () => {
  it("keeps the decided 25 percent rate on net profit and leaves Germany at zero", () => {
    expect(EMERGENCY_RATE_ON_NET_PROFIT).toBe(0.25);
    const france = split({ netProfit: 100, taxEstimate: 19, country: "fr" });
    expect(france.emergencyReserve).toBe(25);
    expect(france.taxReserve).toBe(19);
    expect(france.paymentAuthority).toBe(false);
    const germany = quoteReserve({ gross: 200, discounts: 20, costs: 80, taxEstimate: 19, country: "DE" });
    expect(germany.gross).toBe(200);
    expect(germany.netProfit).toBe(100);
    expect(germany.emergencyReserve).toBe(0);
    expect(germany.taxReserve).toBe(19);
    expect(germany.transferred).toBe(false);
  });

  it("clamps a negative net, keeps zero at zero, and rounds cents", () => {
    const negative = quoteReserve({ gross: 10, discounts: 4, costs: 9, country: "AT" });
    expect(negative.negativeNetClamped).toBe(true);
    expect(negative.netProfit).toBe(0);
    expect(negative.emergencyReserve).toBe(0);
    const zero = quoteReserve({ gross: 0, country: "AT" });
    expect(zero.emergencyReserve).toBe(0);
    const rounded = quoteReserve({ gross: 10.015, discounts: 0, costs: 0, country: "AT" });
    expect(rounded.gross).toBe(10.02);
    expect(rounded.emergencyReserve).toBe(Number((10.02 * 0.25).toFixed(2)));
  });

  it("does not book the same reserve twice and does not invent a currency rate", () => {
    const ledger = new Map();
    const first = quoteReserve({ gross: 40, costs: 0, country: "NL", idempotencyKey: "r1", ledger });
    const second = quoteReserve({ gross: 999, country: "NL", idempotencyKey: "r1", ledger });
    expect(second.duplicate).toBe(true);
    expect(second.emergencyReserve).toBe(first.emergencyReserve);
    expect(second.emergencyReserve).toBe(10);
    expect(quoteReserve({ gross: 10, currency: "USD", country: "NL" }).code).toBe("currency_not_converted");
  });
});
