import { afterEach, describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  quoteCarrierRates,
  evaluateCarrierRateSafety,
  getCarrierRateAudit,
  clearCarrierRateState,
} = require("../lib/logistics/carrierRateGate.js");
const { PRODUCTION_SAFETY_LOCK } = require("../lib/commerce/productionSafetyLock.js");
const { getAdapter } = require("../lib/logistics/carrierContract.js");
const { createShippingConnector } = require("../lib/logistics/shippingConnectorRegistry.js");
const { calculateShipping } = require("../lib/shippingEngine.js");
const { compareCarriers } = require("../lib/commerce/ab27Logistics.js");
const { evaluateEgress } = require("../lib/security/egressPolicy.js");

const SECRET = "carrier-rate-secret";
const STREET = "Unter den Linden 1";
const envBackup = { ...process.env };

function request(extra = {}) {
  return {
    origin: { country: "DE", postalCode: "10115", street: STREET },
    destination: { country: "AT", postalCode: "1010" },
    weightKg: 2,
    dimensions: { lengthCm: 30, widthCm: 20, heightCm: 10 },
    serviceLevel: "standard",
    currency: "EUR",
    apiKey: SECRET,
    email: "buyer@example.test",
    ...extra,
  };
}

function validResponse(carrier, extra = {}) {
  return { carrier, service: "standard", price: 8.5, currency: "EUR", minDays: 2, maxDays: 4, ...extra };
}

afterEach(() => {
  process.env = { ...envBackup };
  clearCarrierRateState();
});

describe("T-8.2 controlled carrier rates", () => {
  it("normalizes a valid dry-run quote and leaves the checkout price unchanged", async () => {
    const before = calculateShipping({ country: "DE", methodId: "standard", lines: [], subtotal: 10 });
    const quoted = await quoteCarrierRates(request({ carriers: ["DHL"] }));
    const after = calculateShipping({ country: "DE", methodId: "standard", lines: [], subtotal: 10 });
    expect(before.shipping).toBe(5.99);
    expect(after).toEqual(before);
    expect(quoted.ok).toBe(true);
    expect(quoted.rates[0]).toMatchObject({
      carrier: "DHL",
      protocol: "dhl-bcs-mock",
      methodId: "standard",
      currency: "EUR",
      shipping: 7.1,
      etaDays: "2-4",
      shipmentCreated: false,
      labelPurchased: false,
      customerPriceChanged: false,
      appliedToCheckout: false,
      liveRate: false,
    });
    expect(quoted.customerPriceChanged).toBe(false);
  });

  it("rejects an invalid route, parcel, service, or currency", async () => {
    expect((await quoteCarrierRates(request({ origin: { country: "US", postalCode: "10001" } }))).code).toBe("unsupported_country");
    expect((await quoteCarrierRates(request({ destination: { country: "DE", postalCode: "ABCDE" } }))).code).toBe("invalid_postal_code");
    expect((await quoteCarrierRates(request({ origin: { country: "DE", postalCode: "12" } }))).code).toBe("invalid_postal_code");
    expect((await quoteCarrierRates(request({ weightKg: 0 }))).code).toBe("invalid_weight");
    expect((await quoteCarrierRates(request({ weightKg: -1 }))).code).toBe("invalid_weight");
    expect((await quoteCarrierRates(request({ dimensions: { lengthCm: 0, widthCm: 20, heightCm: 10 } }))).code).toBe("invalid_dimensions");
    expect((await quoteCarrierRates(request({ serviceLevel: "drone" }))).code).toBe("unsupported_service");
    expect((await quoteCarrierRates(request({ currency: "USD" }))).code).toBe("invalid_currency");
    expect((await quoteCarrierRates(request({ carriers: ["FedEx"] }))).code).toBe("unsupported_carrier");
  });

  it("keeps a bad carrier response from replacing the other carrier results", async () => {
    let calls = 0;
    const quoted = await quoteCarrierRates(request({ carriers: ["DHL", "DPD", "GLS"] }), {
      transport: async ({ carrier }) => {
        calls += 1;
        if (carrier === "DHL") throw Object.assign(new Error("timeout"), { name: "AbortError", code: "timeout" });
        if (carrier === "DPD") return { unavailable: true };
        if (carrier === "GLS") return validResponse("GLS", { price: -1 });
        return validResponse(carrier);
      },
    });
    const again = await quoteCarrierRates(request({ carriers: ["Hermes", "UPS"] }), {
      transport: async ({ carrier }) => {
        calls += 1;
        if (carrier === "Hermes") return validResponse("Hermes", { currency: "USD" });
        return validResponse("UPS", { minDays: 0, maxDays: 1 });
      },
    });
    expect(quoted.rates.map((rate) => rate.code)).toEqual(["timeout", "carrier_unavailable", "invalid_price"]);
    expect(quoted.rates[0].uncertain).toBe(true);
    expect(quoted.rates[0].retryAllowed).toBe(false);
    expect(again.rates.map((rate) => rate.code)).toEqual(["invalid_currency", "invalid_delivery_estimate"]);
    expect(quoted.shipmentCreated).toBe(false);
    expect(calls).toBe(5);

    clearCarrierRateState();
    let secondCalls = 0;
    const mixed = await quoteCarrierRates(request({ carriers: ["DHL", "UPS"] }), {
      transport: async ({ carrier }) => {
        secondCalls += 1;
        if (carrier === "DHL") return { temporary: true };
        return validResponse("UPS", { price: 9.4 });
      },
    });
    const repeat = await quoteCarrierRates(request({ carriers: ["DHL", "UPS"] }), {
      transport: async () => {
        secondCalls += 1;
        return validResponse("UPS");
      },
    });
    expect(mixed.ok).toBe(true);
    expect(mixed.rates[0].code).toBe("carrier_temporary_failure");
    expect(mixed.rates[1].price).toBe(9.4);
    expect(mixed.fallback).toEqual({ carrier: "UPS", autoTransfer: false, appliedToCheckout: false });
    expect(repeat.duplicateOperation).toBe(true);
    expect(secondCalls).toBe(2);
  });

  it("blocks an unarmed or locked external request and stops an armed request on egress denial", async () => {
    process.env.CARRIER_DHL_API_KEY = SECRET;
    const unarmed = await quoteCarrierRates(request({ dryRun: false, carriers: ["DHL"] }));
    expect(unarmed.code).toBe("carrier_rates_not_armed");
    expect(unarmed.networkAttempted).toBe(false);
    expect(createShippingConnector("DHL").live).toBe(false);

    clearCarrierRateState();
    process.env.BUZZARD_SALES_ENABLED = "1";
    expect((await quoteCarrierRates(request({ carriers: ["DHL"] }))).code).toBe("sales_locked");
    process.env.BUZZARD_SALES_ENABLED = "0";
    process.env.REAL_SUPPLIER_LIVE_IMPORT = "1";
    expect((await quoteCarrierRates(request({ carriers: ["DHL"] }))).code).toBe("supplier_live_import_locked");
    expect(evaluateCarrierRateSafety(false).code).toBe("production_safety_lock");
    expect(PRODUCTION_SAFETY_LOCK).toBe(true);

    clearCarrierRateState();
    process.env.REAL_SUPPLIER_LIVE_IMPORT = "0";
    const destination = "https://dhl.rates.invalid/v1/rates";
    expect(evaluateEgress({ destinationUrl: destination, payload: { classification: "public" } }).allowed).toBe(false);
    const armed = await quoteCarrierRates(request({
      dryRun: false,
      carrierRatesArmed: true,
      carriers: ["DHL"],
      approvedHosts: { DHL: "dhl.rates.invalid" },
    }));
    expect(armed.code).toBe("egress_denied");
    expect(armed.networkAttempted).toBe(false);
    expect(armed.labelPurchased).toBe(false);
    const audit = JSON.stringify(getCarrierRateAudit());
    expect(audit).not.toContain(SECRET);
    expect(audit).not.toContain(STREET);
    expect(audit).not.toContain("buyer@example.test");
  });

  it("preserves the five adapter interfaces and the existing fallback quote", () => {
    for (const id of ["DHL", "DPD", "GLS", "Hermes", "UPS"]) {
      const adapter = getAdapter(id);
      expect(typeof adapter.createShipment).toBe("function");
      expect(typeof adapter.createLabel).toBe("function");
      expect(typeof adapter.trackShipment).toBe("function");
      expect(adapter.createShipment({ orderId: "dry-rate" }).code).toBe("HUMAN_GATE_REQUIRED");
      expect(adapter.createShipment({ orderId: "dry-rate" }).liveShipment).toBe(false);
      expect(adapter.createShipment({ orderId: "dry-rate" }).label).toBe(false);
      expect(adapter.createLabel().code).toBe("HUMAN_GATE_REQUIRED");
      expect(adapter.trackShipment({ status: "transit" }).live).toBe(false);
      const connector = createShippingConnector(id);
      expect(connector.quoteShipment({}).live).toBe(false);
      expect(connector.liveShipment).toBe(false);
    }
    const comparison = compareCarriers({ destination: "DE", weightKg: 1 });
    expect(comparison.liveCarrier).toBe(false);
    expect(comparison.priceInvented).toBe(true);
    expect(comparison.notForAutoselect).toBe(true);
    expect(comparison.options.map((option) => option.carrier)).toEqual(expect.arrayContaining(["DHL", "DPD", "GLS", "HERMES", "UPS"]));
  });
});
