import { describe, expect, it } from "vitest";
import { lockIntegrity } from "../lib/commerce/lockIntegrity.js";

describe("commerce lock integrity", () => {
  it("keeps sales, payment and catalog writes closed", () => {
    const lock = lockIntegrity();
    expect(lock.ok).toBe(true);
    expect(lock.salesEnabled).toBe(false);
    expect(lock.salesGate).toBe("LOCKED");
    expect(lock.paymentLive).toBe(false);
    expect(lock.catalogWrite).toBe(false);
    expect(lock.catalogCode).toBe("CATALOG_WRITE_NOT_ARMED");
    expect(lock.catalogWriteArmed).toBe(false);
    expect(lock.commercialExecution).toBe("BLOCKED");
    expect(lock.databaseWrite).toBe(false);
    expect(lock.orderSent).toBe(false);
    expect(lock.taxonomyCode).toBe("TAXONOMY_SOURCES_NAMED");
    expect(lock.taxonomyCounts["shop-l1"]).toBe(53);
    expect(lock.taxonomyCounts["master-48-de"]).toBe(48);
    expect(lock.taxonomyCounts["master-48-tr"]).toBe(48);
    expect(lock.taxonomyCounts["master-50"]).toBe(50);
    expect(lock.taxonomyCollapsed).toBe(false);
    expect(lock.shippingLive).toBe(false);
    expect(lock.shippingLiveShipment).toBe(false);
    expect(lock.priceWriteArmed).toBe(false);
  });
});
