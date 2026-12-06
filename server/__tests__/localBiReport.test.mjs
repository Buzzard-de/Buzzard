import { afterEach, describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { ingestLocalFact, localBiReport, clearProductionBiState } = require("../lib/admin/productionBiGate.js");

afterEach(() => clearProductionBiState());

describe("local BI report", () => {
  it("keeps Germany, VAT, reserves, and uncollected cash apart", () => {
    const germany = ingestLocalFact({
      sourceId: "src_de_1",
      source: "local_order",
      observedAt: "2026-12-06T10:00:00.000Z",
      country: "DE",
      productId: "pim_bi_1",
      categoryId: "cat-01",
      orderId: "ord_de_1",
      supplierId: "sup_de",
      collectedCents: 1000,
      uncollectedCents: 500,
      grossCents: 1190,
      netCents: 1000,
      vatCents: 190,
      vatStatus: "UNVERIFIED_SNAPSHOT",
      reserveCents: 250,
      stockQty: 4,
      priceCents: 1190,
      campaignId: "cmp_de",
      aiTaskId: "ai_de",
      aiOk: true,
    });
    expect(germany).toMatchObject({
      ok: true,
      recognizedCents: 1000,
      uncollectedCents: 500,
      vatCents: null,
      vatUsedAsFinal: false,
      reserveCents: 250,
      germanySeparate: true,
      actuals: false,
      warehouseConnected: false,
    });
    ingestLocalFact({
      sourceId: "src_fr_1",
      source: "local_order",
      observedAt: "2026-12-06T11:00:00.000Z",
      country: "FR",
      orderId: "ord_fr_1",
      collectedCents: 2000,
      grossCents: 2400,
      netCents: 2000,
      vatCents: 400,
      vatStatus: "VERIFIED",
      returned: true,
    });
    const report = localBiReport();
    expect(report.mixed).toBe(false);
    expect(report.germany.recognizedCents).toBe(1000);
    expect(report.germany.uncollectedCents).toBe(500);
    expect(report.germany.recognizedCents).not.toBe(1500);
    expect(report.germany.vatCents).toBe(0);
    expect(report.germany.reserveCents).toBe(250);
    expect(report.other.recognizedCents).toBe(2000);
    expect(report.other.vatCents).toBe(400);
    expect(report.other.returns).toBe(1);
    expect(report.periods.day["2026-12-06"].germany.recognizedCents).toBe(1000);
    expect(report.periods.month["2026-12"].other.recognizedCents).toBe(2000);
    expect(report.products.pim_bi_1).toMatchObject({ categoryId: "cat-01", stockQty: 4, priceCents: 1190 });
    expect(report.suppliers.sup_de).toBe(1);
    expect(report.marketing.cmp_de).toBe(1);
    expect(report.aiTasks).toEqual({ ok: 1, failed: 0 });
    expect(report.actuals).toBe(false);
  });

  it("rejects a missing source, a duplicate, and an inconsistent verified total", () => {
    expect(ingestLocalFact({ sourceId: "src_bad", country: "DE" })).toMatchObject({ code: "SOURCE_REQUIRED", retryable: true });
    expect(ingestLocalFact({ sourceId: "src_bad", country: "DE" })).toMatchObject({ code: "RETRY_EXHAUSTED", retryable: false });
    const accepted = ingestLocalFact({
      sourceId: "src_ok",
      source: "local_order",
      observedAt: "2026-12-06T12:00:00.000Z",
      country: "DE",
      collectedCents: 100,
    });
    expect(accepted.ok).toBe(true);
    expect(ingestLocalFact({
      sourceId: "src_ok",
      source: "local_order",
      observedAt: "2026-12-06T12:00:00.000Z",
      country: "DE",
      collectedCents: 100,
    }).code).toBe("DUPLICATE");
    expect(ingestLocalFact({
      sourceId: "src_mismatch",
      source: "local_order",
      observedAt: "2026-12-06T12:00:00.000Z",
      country: "FR",
      grossCents: 100,
      netCents: 80,
      vatCents: 10,
      vatStatus: "VERIFIED",
    }).code).toBe("CONSISTENCY_FAILED");
    const report = localBiReport();
    expect(report.duplicates).toBe(1);
    expect(report.consistencyFailures).toBe(1);
    expect(report.transfers.length).toBeGreaterThan(3);
    expect(report.germany.recognizedCents).toBe(100);
    expect(report.other.recognizedCents).toBe(0);
  });
});
