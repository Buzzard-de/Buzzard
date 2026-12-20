# G06 Marketplace Engine

Local sandbox marketplace engine for Buzzard parallel wave `c293`.

## Scope

This group implements `lib/marketplace-engine/**` only.

Covered channels:

- Amazon
- eBay
- Kaufland
- Allegro
- bol.com
- Cdiscount
- OTTO
- eMAG
- Skroutz

Marketplace synchronization runs against in-memory sandbox state. No Amazon, eBay, or other live marketplace APIs are called.

## Safety locks

Every channel and listing result returns:

- `live: false`
- `published: false`
- `dryRun: true`

Blocked in this wave:

- OAuth
- listing publish
- credential purchase
- live marketplace API calls
- real payment, order capture, stock purchase, or shipping labels

Live channel status is **EXTERNAL ACCESS REQUIRED**. `LIVE` is not used.

## Public contract

Public engine functions return:

```ts
{
  ok: boolean
  code?: string
  live: false
  dryRun: true
  data?: unknown
  error?: string
}
```

Marketplace listings also carry `channel`, `sku`, `published: false`, and `live: false`.

Existing registry exports remain available from `lib/marketplace-engine/registry.ts`.

## Main modules

| Module | Role |
|---|---|
| `registry.ts` | In-memory marketplace, listing, order, and sync registry |
| `channels.ts` | Nine-channel catalog and access status |
| `adapters.ts` | Per-channel sandbox adapters |
| `connector.ts` | Dry-run connector only |
| `listing.ts` | Unpublished sandbox drafts |
| `sync.ts` | Local product, price, stock, order, shipment, and return sync |
| `safety.ts` | OAuth, publish, credential, and live API blocks |
| `order.ts` | Idempotent sandbox order mapping |
| `price.ts` | Non-chargeable sandbox quotes |
| `inventory.ts` | Local stock view with published quantity `0` |

## Synchronization

`synchronizeMarketplace` and `synchronizeAllMarketplaces` update local listings and sync jobs. They do not publish listings and do not contact remote marketplaces.

Supported job types:

- `FULL_PRODUCT_SYNC`
- `INCREMENTAL_PRODUCT_SYNC`
- `PRICE_SYNC`
- `STOCK_SYNC`
- `ORDER_SYNC`
- `SHIPMENT_SYNC`
- `RETURN_SYNC`

## Tests

Completion tests live in `lib/marketplace-engine/marketplaceEngine.completion.test.ts`. They stub `fetch`, do not open `buzzard.db`, and assert sandbox flags for all nine channels.

The repository default Vitest config currently includes only `server/__tests__/**/*.test.mjs`. Group-local execution uses:

```bash
npx vitest run --config lib/marketplace-engine/vitest.completion.config.ts lib/marketplace-engine/marketplaceEngine.completion.test.ts
```

## External access

Seller accounts, OAuth apps, API credentials, and marketplace publish rights are outside this wave. Until those exist, every live channel remains **EXTERNAL ACCESS REQUIRED**.
