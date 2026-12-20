# G05 Supplier Engine — final completion wave

**Wave:** final-c293  
**Group:** 05 Supplier  
**Branch:** `cursor/g05-supplier-final-c293`  
**Worktree:** `/tmp/buzzard-final-c293/g05-supplier`  
**Live:** false  
**Label:** local dry-run integration only. Not LIVE.

This wave adds local integration on top of the wave-1 supplier engine. No live supplier API was called. No real purchase was made. `STOCK_BUY` remains `BLOCKED`. Missing credentials stay `EXTERNAL ACCESS REQUIRED`.

## What this wave added

| Area | Implementation | Live |
|---|---|---|
| API adapter | Dry-run fixtures via `runFinalWaveApiAdapter`. Missing credentials = `EXTERNAL ACCESS REQUIRED` | false |
| XML / CSV / manual | Local ingest with isolated feed persistence. XXE remains blocked | false |
| Discovery / selection | Local registry and offer ranking | false |
| Price sync | Local feed read, identity bridge, product-engine offer update, `chargeable: false` | false |
| Stock sync | Local feed read, inventory-engine dry-run update, `purchased: false` | false |
| Credit tracking | In-memory ledger plus isolated SQLite copy | false |
| Error handling | Classified errors recorded in the isolated store | false |
| Identity bridges | In-process reads of product, inventory, and order engines | false |
| HTTP | Plugin `finalWaveG05SupplierPlugin.js` at `/api/final-wave/suppliers` | false |
| Persistence | `server/lib/finalWave/isolatedStore.js` only | false |

## Safety

- `BUZZARD_SALES_ENABLED=0`
- `STOCK_BUY=BLOCKED`
- `purchaseFromSupplier` / `/purchase` return `REAL_PURCHASE_BLOCKED`
- `/live` returns `EXTERNAL ACCESS REQUIRED` when credentials are missing
- Live supplier network flags stay off; tests assert `fetch` is not called
- Isolated SQLite refuses `buzzard.db` and protected roots
- Public results keep `live: false` and `dryRun: true`

## Tests

```bash
npx vitest run --config lib/supplier-engine/vitest.completion.config.ts
npx vitest run --config vitest.isolated-lib.config.ts lib/supplier-engine/supplierEngine.test.ts
```

Wave-1 completion: 19 passed.  
Wave-1 foundation: 30 passed.  
Final-wave: 9 passed.

## Out of scope / not LIVE

- Real supplier credentials, Inter Cars, TecDoc, or any live HTTP supplier call
- Real purchase, payment, or stock buy
- Production DB, Hub DB, `server/server.js`, `package.json`, sales gates
- Coordinator merge

A system without real supplier access is not LIVE.
