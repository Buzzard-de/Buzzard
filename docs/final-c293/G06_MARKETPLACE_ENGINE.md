# G06 Marketplace Engine — final completion wave

Local sandbox HTTP adapter infrastructure for Buzzard final wave `c293`.

This group is **not LIVE**. Every public result keeps `live: false`, `dryRun: true`, and `published: false`.

## Scope

Allowed writes:

- `lib/marketplace-engine/**`
- `server/plugins/finalWaveG06*.js`
- `docs/final-c293/G06*`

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

Wave-1 in-memory sandbox modules stay in place. This wave adds in-process sandbox HTTP adapters, isolated SQLite persistence, and `/api/final-wave/marketplaces`.

## Modes

| Mode | Behavior |
|---|---|
| `sandbox` | Channel-shaped HTTP requests run in-process against `sandbox.buzzard.local`. No sockets are opened. |
| `real-account` | Every call returns **EXTERNAL ACCESS REQUIRED**. Nothing is published. No marketplace host is contacted. |

Missing credentials stay **EXTERNAL ACCESS REQUIRED**. Credential purchase is blocked.

## Sandbox HTTP

Each channel adapter builds a marketplace-shaped request (`PUT` listing, `PATCH` price, stock update, order fetch) and dispatches it through the local gateway. Persistence uses `server/lib/finalWave/isolatedStore.js`. Protected catalogs and `buzzard.db` stay closed.

Sandbox synchronization covers:

- product
- price
- stock
- orders

Listings remain unpublished drafts. Published quantity stays `0`. Prices stay `chargeable: false`.

## HTTP plugin

`server/plugins/finalWaveG06MarketplacePlugin.js` registers:

- `GET /api/final-wave/marketplaces`
- `GET /api/final-wave/marketplaces/status`
- `POST /api/final-wave/marketplaces/sync`
- `GET /api/final-wave/marketplaces/:channel`
- `GET /api/final-wave/marketplaces/:channel/health`
- `POST /api/final-wave/marketplaces/:channel/mode`
- `POST|GET /api/final-wave/marketplaces/:channel/products`
- `POST /api/final-wave/marketplaces/:channel/prices`
- `POST /api/final-wave/marketplaces/:channel/stock`
- `GET|POST /api/final-wave/marketplaces/:channel/orders`
- `POST /api/final-wave/marketplaces/:channel/sync`
- `POST /api/final-wave/marketplaces/:channel/publish`
- `POST /api/final-wave/marketplaces/:channel/real-account`
- `POST /api/final-wave/marketplaces/:channel/credentials`

Errors use structured codes such as `MARKETPLACE_NOT_FOUND`, `VALIDATION_FAILED`, `INVALID_MODE`, `EXTERNAL_ACCESS_REQUIRED`, `LISTING_PUBLISH_BLOCKED`, `CREDENTIALS_PURCHASE_BLOCKED`, `NETWORK_FORBIDDEN`, and `RATE_LIMITED`.

## Safety locks

Blocked in this wave:

- real marketplace HTTP
- OAuth
- listing publish
- credential purchase
- live order capture
- sales (`BUZZARD_SALES_ENABLED=0`)
- stock buy (`STOCK_BUY=BLOCKED`)

## Tests

```bash
npx vitest run --config lib/marketplace-engine/vitest.completion.config.ts
```

Wave-1 `marketplaceEngine.completion.test.ts` remains required. Wave-2 coverage lives in `sandboxHttp.completion.test.ts`. Tests stub `fetch` and do not open `buzzard.db`.

## Status

Local sandbox HTTP verified. Production marketplace access is **EXTERNAL ACCESS REQUIRED**. **NOT LIVE**.
