import { createRequire } from "module";
import { beforeEach, describe, expect, it } from "vitest";
import {
  createProductSafe,
  getProductEngineSafetyStatus,
  isolateProductRegistryForTests,
} from "./product-engine";
import type { ProductEngineProduct } from "./product-engine/types";
import {
  buildSingleItemOrderInput,
  clearOrderRegistry,
  createCommercialOrder,
  createOrder,
  seedOrderEngineFixtures,
} from "./order-engine";
import { getInventorySafetyState, requestStockBuy } from "./inventory-engine";
import { buildFixturePricingInput, quotePrice } from "./pricing-engine";
import {
  getSupplierEngineSafetyState,
  parseSupplierXmlLocal,
  requestSupplierStockBuy,
} from "./supplier-engine";
import {
  getMarketplaceSafetyLocks,
  listMarketplaceChannelStatuses,
  publishMarketplaceListing,
  REQUIRED_MARKETPLACE_CHANNELS,
} from "./marketplace-engine";
import { getVatContext, validateMarketRegistry } from "./market-engine";
import {
  buildFinanceAnalysisInput,
  createApprovalRequest,
  createTask,
  resolveApproval,
  seedOrchestratorFixtures,
} from "./ai-orchestrator";

const require = createRequire(import.meta.url);
const payment = require("../server/lib/commerce/providers/paymentLogisticsFacade.js");
const sanctions = require("../server/lib/security/esatBeySanctions.js");
const salesMode = require("../server/lib/salesMode.js");
const stockBuyGate = require("../server/lib/commerce/stockBuyGate.js");

function product(): ProductEngineProduct {
  const now = "2026-12-20T00:00:00.000Z";
  return {
    productId: "g00-prod-001",
    sku: "BUZ-G00-000001",
    ean: "4012345678901",
    gtin: "4012345678901",
    brand: "Buzzard Integration",
    categoryId: "cat-05-01",
    subcategoryId: "cat-05",
    productType: "automotive",
    status: "DRAFT",
    images: [{ url: "/images/g00-oil.png", alt: "Oil", sortOrder: 0, type: "MAIN" }],
    technicalData: { viscosity: "5W-30", capacity: "5L", acea: "C3", api: "SN" },
    compatibility: [],
    translations: [{ locale: "de-DE", name: "Motoröl Integration" }],
    supplierOffers: [
      {
        supplierId: "sup-local",
        supplierSku: "SUP-G00-1",
        supplierPrice: 12.5,
        currency: "EUR",
        stock: 8,
        lastUpdated: now,
        source: "local-fixture",
        sourceType: "MANUAL",
      },
    ],
    pricing: {
      supplierCost: 12.5,
      shippingCost: 0,
      marketplaceFee: 0,
      paymentFee: 0,
      vat: 0.19,
      margin: 0.11,
      customerPrice: 19.9,
      currency: "EUR",
    },
    stock: { quantity: 8, availability: "IN_STOCK", lastUpdated: now },
    availability: [],
    seo: [{ locale: "de-DE", slug: "motoroel-g00-integration" }],
    createdAt: now,
    updatedAt: now,
  };
}

describe("parallel integration dry-run", () => {
  beforeEach(() => {
    process.env.BUZZARD_SALES_ENABLED = "0";
    process.env.STOCK_BUY = "BLOCKED";
    isolateProductRegistryForTests();
    clearOrderRegistry();
    seedOrderEngineFixtures();
    seedOrchestratorFixtures();
    payment.resetAll();
  });

  it("keeps sales closed and stock buy blocked", () => {
    expect(salesMode.isSalesEnabled()).toBe(false);
    const buy = stockBuyGate.requestStockBuy({ humanApproved: true });
    expect(buy.result.purchased).toBe(false);
    expect(process.env.STOCK_BUY).toBe("BLOCKED");
  });

  it("creates a local product and keeps the product engine dry-run", () => {
    const created = createProductSafe(product());
    expect(created.ok).toBe(true);
    expect(created.live).toBe(false);
    expect(created.dryRun).toBe(true);
    const safety = getProductEngineSafetyStatus();
    expect(safety.live).toBe(false);
    expect(safety.data?.salesEnabled).toBe(false);
    expect(safety.data?.stockBuy).toBe("BLOCKED");
  });

  it("creates a dry-run order and blocks a commercial order", async () => {
    const dry = await createOrder(buildSingleItemOrderInput("reifen-pilot-sport"));
    expect(dry.ok).toBe(true);
    expect(dry.live).toBe(false);
    expect(dry.realMoneyMovement).toBe(false);
    expect(dry.order?.commercial).toBe(false);

    const blocked = await createCommercialOrder(buildSingleItemOrderInput("reifen-pilot-sport"));
    expect(blocked.ok).toBe(false);
    expect(blocked.errorCode).toBe("SALES_DISABLED");
    expect(blocked.realMoneyMovement).toBe(false);
    expect(blocked.order).toBeUndefined();
  });

  it("blocks stock purchase and keeps inventory dry-run", () => {
    const safety = getInventorySafetyState();
    expect(safety.live).toBe(false);
    expect(safety.data?.purchased).toBe(false);
    const buy = requestStockBuy({ sku: "BUZ-G00-000001", quantity: 1 });
    expect(buy.purchased).toBe(false);
    expect(buy.live).toBe(false);
    expect(buy.data?.purchased).toBe(false);
  });

  it("quotes a non-chargeable dry-run price", () => {
    const quoted = quotePrice(buildFixturePricingInput("reifen-pilot-sport"));
    expect(quoted.live).toBe(false);
    expect(quoted.data?.chargeable).toBe(false);
    expect(quoted.data?.vatVerified).toBe(false);
  });

  it("parses supplier XML locally and blocks supplier purchase", () => {
    const parsed = parseSupplierXmlLocal(
      `<catalog><item sku="BUZ-G00-000001"><title>Tire</title><stock_qty>3</stock_qty></item></catalog>`
    );
    expect(parsed.ok).toBe(true);
    expect(parsed.live).toBe(false);
    expect(parsed.data?.records[0]?.sku).toBe("BUZ-G00-000001");
    const buy = requestSupplierStockBuy({ supplierId: "local", sku: "BUZ-G00-000001" });
    expect(buy.live).toBe(false);
    expect(buy.data?.purchased).toBe(false);
    expect(getSupplierEngineSafetyState().live).toBe(false);
  });

  it("keeps all nine marketplace channels unpublished", () => {
    expect(REQUIRED_MARKETPLACE_CHANNELS).toHaveLength(9);
    const statuses = listMarketplaceChannelStatuses();
    expect(statuses.ok).toBe(true);
    expect(statuses.data).toHaveLength(9);
    for (const row of statuses.data ?? []) {
      expect(row.live).toBe(false);
      expect(row.published).toBe(false);
    }
    const locks = getMarketplaceSafetyLocks();
    expect(locks.live).toBe(false);
    expect(locks.data?.listingPublish).toBe(false);
    const published = publishMarketplaceListing({ channel: "amazon", sku: "BUZ-G00-000001" });
    expect(published.ok).toBe(false);
    expect(published.live).toBe(false);
    expect(published.data?.published).toBe(false);
  });

  it("keeps market VAT unverified and non-chargeable", () => {
    expect(validateMarketRegistry().valid).toBe(true);
    const vat = getVatContext({
      sellerCountry: "DE",
      buyerCountry: "DE",
      customerType: "B2C",
    });
    expect(vat.vatVerified).toBe(false);
    expect(vat.chargeable).toBe(false);
  });

  it("rejects AI approval and keeps payment, labels, and sanctions fail-closed", () => {
    const task = createTask(buildFinanceAnalysisInput());
    expect(task.ok).toBe(true);
    const approval = createApprovalRequest({
      taskId: task.task!.taskId,
      requestedAction: "FINANCIAL_RECONCILIATION",
      reason: "integration",
      riskLevel: "HIGH",
      financialImpact: 1200,
      requestedBy: "FINANCE_AI",
    });
    expect(approval?.status).toBe("PENDING");
    const denied = resolveApproval(approval!.approvalId, "APPROVED", "FINANCE_AI");
    expect(denied.ok).toBe(false);
    expect(denied.errorCode).toBe("AI_SELF_APPROVAL_DENIED");

    const diag = payment.diagnostics();
    expect(diag.live).toBe(false);
    expect(diag.realMoneyMovement).toBe(false);
    expect(diag.labelPurchased).toBe(false);

    const screened = sanctions.screenSanctions({ party: "Example GmbH" });
    expect(screened.decision).not.toBe("CLEAR");
    expect(screened.clear).toBe(false);
    expect(screened.live).toBe(false);
  });
});
