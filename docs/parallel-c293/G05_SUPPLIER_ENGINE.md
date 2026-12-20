# G05 Supplier Engine — local/dry-run completion

**Wave:** parallel-c293  
**Group:** 05 Supplier  
**Branch:** `cursor/g05-supplier-engine-c293`  
**Worktree:** `/tmp/buzzard-parallel-c293/g05-supplier`  
**Label:** `COMPLETE AND VERIFIED` for local/dry-run behavior  
**Live:** forbidden in this wave (`live: false`)

This document records the unfinished local supplier behaviors completed inside `lib/supplier-engine/**`. No live supplier API was called. No real purchase was made. `STOCK_BUY` remains `BLOCKED`.

## Contract

Every new public function returns:

```ts
{ ok: boolean; code?: string; live: false; dryRun: true; data?: unknown; error?: string }
```

Supplier offers use `{ supplierId, sku, cost, stock, source }`. Price quotes stay `chargeable: false`.

## Completed local behaviors

| Area | Implementation | Live |
|---|---|---|
| Supplier API adapter path | `runSupplierApiAdapterDryRun` uses `ApiSupplierConnector` with `MOCK` fixtures | false |
| XML integration | XXE-safe local parser, CDATA, attributes, `item`/`product` tags; connector ingest | false |
| CSV integration | Quoted-field parser, delimiter detection, connector ingest | false |
| Manual import | `ingestSupplierManualLocal` | false |
| Supplier discovery | Local registry + master JSON only | false |
| Supplier selection | Catalog selection and cheapest in-stock offer ranking | false |
| Stock and price feeds | API/XML/CSV dry-run snapshots | false |
| Credit tracking | In-memory ledger: open, apply, credit note, balance | false |

## Safety

- `BUZZARD_SALES_ENABLED=0`
- `STOCK_BUY=BLOCKED` via `requestSupplierStockBuy`
- `purchaseFromSupplier` returns `REAL_PURCHASE_BLOCKED`
- Supplier network flags stay off; completion tests assert `fetch` is not called
- Completion tests set `BUZZARD_SUPPLIER_PERSISTENCE=0` and do not open `buzzard.db`
- Missing credentials remain `EXTERNAL ACCESS REQUIRED` for any future live connector

## Tests

Default root `vitest.config.ts` includes only `server/__tests__/**/*.test.mjs`, so the bare path filter finds no files. The group-local config is:

```bash
npx vitest run --config lib/supplier-engine/vitest.completion.config.ts lib/supplier-engine/supplierEngine.completion.test.ts
```

Result: 19 passed, 0 failed.

## Public entry points

Exported from `lib/supplier-engine/service.ts` and `index.ts`:

- `runSupplierApiAdapterDryRun`
- `parseSupplierXmlLocal` / `ingestSupplierXmlLocal`
- `parseSupplierCsvLocal` / `ingestSupplierCsvLocal`
- `ingestSupplierManualLocal`
- `discoverSuppliers` / `discoverSupplier`
- `selectSupplierForOffer` / `selectSupplierFromOffers`
- `readSupplierStockFeed` / `readSupplierPriceFeed` / `readSupplierStockAndPriceFeeds`
- `openSupplierCreditAccount` / `recordSupplierCreditNote` / `applySupplierCredit` / `getSupplierCreditBalance`
- `requestSupplierStockBuy` / `purchaseFromSupplier`
- `getSupplierEngineSafetyState`

## Out of scope

- Live supplier HTTP
- Real purchase, payment, or stock buy
- Schema, `package.json`, sales gates, protected DBs
- Coordinator merge
