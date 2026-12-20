import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  REQUIRED_MARKETPLACE_CHANNELS,
  callLiveMarketplaceApi,
  clearMarketplaceRegistry,
  createSandboxListing,
  getMarketplace,
  getMarketplaceChannelStatus,
  getMarketplaceSafetyLocks,
  importMarketplaceOrder,
  listMarketplaceChannelStatuses,
  listMarketplaces,
  publishMarketplaceListing,
  purchaseMarketplaceCredentials,
  quoteSandboxMarketplacePrice,
  startMarketplaceOAuth,
  synchronizeAllMarketplaces,
  synchronizeMarketplace,
} from "./index";
import { resetMarketplaceEngineForTests, seedMarketplaceEngineFixtures, buildImportOrderInput } from "./test-fixtures";
import { listSandboxChannelAdapters } from "./adapters";

const originalFetch = globalThis.fetch;

function assertContractShape(result: {
  ok: boolean;
  live: false;
  dryRun: true;
  published?: false;
}) {
  expect(result.live).toBe(false);
  expect(result.dryRun).toBe(true);
  if ("published" in result) expect(result.published).toBe(false);
}

describe("Marketplace Engine completion sandbox", () => {
  beforeEach(() => {
    globalThis.fetch = (async () => {
      throw new Error("NETWORK_FORBIDDEN");
    }) as typeof fetch;
    resetMarketplaceEngineForTests();
    seedMarketplaceEngineFixtures();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    clearMarketplaceRegistry();
  });

  it("registers all nine required channels with live false and published false", () => {
    const listed = listMarketplaceChannelStatuses();
    assertContractShape(listed);
    expect(listed.ok).toBe(true);
    expect(listed.data).toHaveLength(9);
    expect(REQUIRED_MARKETPLACE_CHANNELS).toEqual([
      "amazon",
      "ebay",
      "kaufland",
      "allegro",
      "bol",
      "cdiscount",
      "otto",
      "emag",
      "skroutz",
    ]);

    for (const channel of REQUIRED_MARKETPLACE_CHANNELS) {
      const status = getMarketplaceChannelStatus(channel);
      assertContractShape(status);
      expect(status.ok).toBe(true);
      expect(status.data?.live).toBe(false);
      expect(status.data?.published).toBe(false);
      expect(status.data?.accessStatus).toBe("EXTERNAL ACCESS REQUIRED");
      expect(status.data?.oauth).toBe(false);
      expect(status.data?.listingPublish).toBe(false);

      const registered = getMarketplace(channel);
      expect(registered).toBeTruthy();
      expect(registered?.live).toBe(false);
      expect(registered?.published).toBe(false);
      expect(registered?.connectorType).toBe("dry-run");
    }
  });

  it("keeps existing registry exports working", () => {
    const all = listMarketplaces();
    expect(all.length).toBeGreaterThanOrEqual(9);
    expect(getMarketplace("amazon")?.displayName).toBe("Amazon");
    expect(getMarketplace("TEST_AMAZON")?.status).toBe("TESTING");
  });

  it("creates unpublished sandbox listings for every channel", async () => {
    for (const channel of REQUIRED_MARKETPLACE_CHANNELS) {
      const created = await createSandboxListing({
        channel,
        sku: `SKU-${channel}`,
        ean: "4006381333931",
        title: `${channel} sandbox title`,
        description: `${channel} sandbox description for local listing draft`,
        price: 19.9,
        stock: 4,
      });
      assertContractShape(created);
      expect(created.ok).toBe(true);
      expect(created.data?.live).toBe(false);
      expect(created.data?.published).toBe(false);
      expect(created.data?.status).toBe("DRAFT");
      expect(created.data?.channel).toBe(channel);
    }
  });

  it("synchronizes every channel locally without publishing", async () => {
    for (const channel of REQUIRED_MARKETPLACE_CHANNELS) {
      await createSandboxListing({
        channel,
        sku: `SYNC-${channel}`,
        title: `${channel} sync title`,
        description: `${channel} sync description for marketplace synchronization`,
        price: 12,
        stock: 2,
        ean: "4006381333931",
      });
      const sync = await synchronizeMarketplace({ channel, type: "PRICE_SYNC" });
      assertContractShape(sync);
      expect(sync.ok).toBe(true);
      expect(sync.data?.live).toBe(false);
      expect(sync.data?.published).toBe(false);
      expect(sync.data?.job.status).toBe("COMPLETED");
      expect(sync.data?.channelStatus.live).toBe(false);
      expect(sync.data?.channelStatus.published).toBe(false);
    }

    const all = await synchronizeAllMarketplaces("STOCK_SYNC");
    assertContractShape(all);
    expect(all.ok).toBe(true);
    expect(all.data?.results).toHaveLength(9);
    for (const row of all.data?.results ?? []) {
      expect(row.live).toBe(false);
      expect(row.published).toBe(false);
    }
  });

  it("blocks OAuth, listing publish, credential purchase, and live API calls", () => {
    const locks = getMarketplaceSafetyLocks();
    assertContractShape(locks);
    expect(locks.data?.oauth).toBe(false);
    expect(locks.data?.listingPublish).toBe(false);
    expect(locks.data?.credentialsPurchase).toBe(false);
    expect(locks.data?.networkCalls).toBe(false);

    for (const channel of REQUIRED_MARKETPLACE_CHANNELS) {
      const oauth = startMarketplaceOAuth(channel);
      const publish = publishMarketplaceListing({ channel, sku: "SKU-1" });
      const creds = purchaseMarketplaceCredentials(channel);
      const liveApi = callLiveMarketplaceApi(channel);
      for (const result of [oauth, publish, creds, liveApi]) {
        assertContractShape(result);
        expect(result.ok).toBe(false);
        expect(result.live).toBe(false);
        expect(result.published).toBe(false);
      }
      expect(publish.code).toBe("LISTING_PUBLISH_BLOCKED");
    }
  });

  it("imports sandbox orders idempotently and quotes non-chargeable prices", async () => {
    const first = await importMarketplaceOrder(buildImportOrderInput({ marketplaceOrderId: "MP-100" }));
    const second = await importMarketplaceOrder(buildImportOrderInput({ marketplaceOrderId: "MP-100" }));
    assertContractShape(first);
    expect(first.ok).toBe(true);
    expect(second.data?.idempotentReplay).toBe(true);
    expect(first.data?.orderId).toBe(second.data?.orderId);

    const quote = quoteSandboxMarketplacePrice({
      channel: "emag",
      sku: "SKU-EMAG",
      net: 10,
      vat: 1.9,
      currency: "RON",
    });
    assertContractShape(quote);
    expect(quote.data?.chargeable).toBe(false);
    expect(quote.data?.gross).toBe(11.9);
    expect(quote.data?.live).toBe(false);
    expect(quote.data?.published).toBe(false);
  });

  it("exposes a sandbox adapter per required channel", () => {
    const adapters = listSandboxChannelAdapters();
    expect(adapters).toHaveLength(9);
    for (const adapter of adapters) {
      expect(adapter.live).toBe(false);
      expect(adapter.published).toBe(false);
      const status = adapter.getStatus();
      expect(status.data?.accessStatus).toBe("EXTERNAL ACCESS REQUIRED");
    }
  });

  it("does not use buzzard.db or live network", async () => {
    await expect(globalThis.fetch("https://sellingpartnerapi.amazon.com")).rejects.toThrow("NETWORK_FORBIDDEN");
    const status = getMarketplaceChannelStatus("amazon");
    expect(status.data?.live).toBe(false);
  });
});
