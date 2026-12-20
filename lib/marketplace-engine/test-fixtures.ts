import { clearConnectorCache } from "./connector";
import { clearMarketplaceRegistry } from "./registry";
import { clearMarketplaceEvents } from "./events";
import { clearMarketplaceAuditLog } from "./audit";
import { createCategoryMapping } from "./mapping";

export const TEST_AMAZON = "TEST_AMAZON";
export const TEST_EBAY = "TEST_EBAY";
export const TEST_KAUFLAND = "TEST_KAUFLAND";

export const MARKETPLACE_TEST_MARKETS = {
  DE: "DE",
  FR: "FR",
  PL: "PL",
  CZ: "CZ",
  TR: "TR",
  SA: "SA",
  AE: "AE",
  EG: "EG",
  RO: "RO",
  GR: "GR",
} as const;

export function resetMarketplaceEngineForTests(): void {
  clearMarketplaceRegistry();
  clearMarketplaceEvents();
  clearMarketplaceAuditLog();
  clearConnectorCache();
}

export function seedMarketplaceEngineFixtures(): void {
  resetMarketplaceEngineForTests();

  for (const marketplaceId of [
    TEST_AMAZON,
    TEST_EBAY,
    TEST_KAUFLAND,
    "amazon",
    "ebay",
    "kaufland",
    "allegro",
    "bol",
    "cdiscount",
    "otto",
    "emag",
    "skroutz",
  ]) {
    createCategoryMapping({
      marketplaceId,
      marketId: marketplaceId === "emag" ? "RO" : marketplaceId === "skroutz" ? "GR" : "DE",
      buzzardCategoryId: "cat-05-01",
      marketplaceCategoryId: "MP-OIL",
    });
  }
}

export function buildListingInput(productId: string, marketplaceId: string = TEST_AMAZON, marketId = "DE") {
  return { productId, marketplaceId, marketId, language: "de" };
}

export function buildImportOrderInput(options?: {
  marketplaceId?: string;
  marketplaceOrderId?: string;
  productId?: string;
}) {
  return {
    marketplaceId: options?.marketplaceId ?? TEST_AMAZON,
    marketplaceOrderId: options?.marketplaceOrderId ?? `MP-ORD-${Date.now()}`,
    marketId: "DE",
    channel: "amazon" as const,
    customerId: "cust_marketplace_a",
    customerEmail: "marketplace-buyer@example.com",
    items: [{ productId: options?.productId ?? "reifen-pilot-sport", quantity: 1, unitGrossPrice: 0 }],
    marketplaceStatus: "PAID",
    idempotencyKey: `mp_idem_${options?.marketplaceOrderId ?? Date.now()}`,
    shippingAddress: {
      recipientName: "Market Buyer",
      street: "Marktplatz",
      postalCode: "10115",
      city: "Berlin",
      country: "DE",
    },
  };
}
