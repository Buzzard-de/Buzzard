# G03 Inventory Engine — final completion wave

Group: 03 Inventory  
Branch: `cursor/g03-inventory-final-c293`  
Worktree: `/tmp/buzzard-final-c293/g03-inventory`  
Base: `cursor/g00-integration-controller-c293` plus isolated-store helpers  
Label: **LOCAL / DRY-RUN COMPLETE**. This wave is **not LIVE**.

## Safety

- `live` is always `false`.
- `dryRun` is always `true`.
- `STOCK_BUY` stays `BLOCKED`.
- `requestStockBuy()` returns `purchased: false` and never buys supplier stock.
- `BUZZARD_SALES_ENABLED=0`.
- Isolated SQLite only, opened through `server/lib/finalWave/isolatedStore.js`.
- Protected catalogs, `server/server.js`, `server/lib/db.js`, and sales gates were not edited.
- Wave-1 in-memory inventory exports remain in place.

## Persistence

Default store path: `/tmp/buzzard-final-c293/isolated-db/g03-inventory.sqlite`  
Override: `BUZZARD_FINAL_WAVE_G03_DB` (must pass the isolated path guard).

Persisted tables:

- `stock_records`
- `reservations`
- `stock_ledger`
- `identity_links`
- `sync_runs`

Reservations use `BEGIN IMMEDIATE` so concurrent local holds cannot oversell saleable quantity.

## HTTP plugin

`server/plugins/finalWaveG03InventoryPlugin.js` registers:

- `GET /api/final-wave/inventory`
- `GET|POST /api/final-wave/inventory/availability`
- `POST /api/final-wave/inventory/reserve`
- `POST /api/final-wave/inventory/release`
- `GET /api/final-wave/inventory/consistency`
- `POST /api/final-wave/inventory/consistency/repair`
- `GET /api/final-wave/inventory/monitoring`
- `GET /api/final-wave/inventory/anomaly`
- `POST /api/final-wave/inventory/sync`
- `GET /api/final-wave/inventory/ledger`
- `GET /api/final-wave/inventory/links`
- `GET|POST /api/final-wave/inventory/stock-buy` (always blocked)

Every public result keeps `live: false`.

## Local behavior

- Local supplier stock sync writes quantity, ledger rows, and product/SKU/EAN identity links. Sync failure retains last known quantity.
- Reserve/release write ledger rows. An `orderId` creates product/order and order/reservation identity links.
- Consistency repair recomputes reserved/saleable quantities from holding reservations.
- Anomaly detection reports reserved/saleable drift, over-reservation, ledger drift, sudden stock drops, orphan reservations, and duplicate order holds.
- Wave-1 in-memory reservation, availability, consistency, and monitoring tests still pass.
- Coordinator bind: G01 availability and G02 dry-run reservations use this persistent store when it already has the matching product or offer. `STOCK_BUY` stays `BLOCKED`.

## Tests

```bash
env -u BUZZARD_DB_PATH BUZZARD_SALES_ENABLED=0 STOCK_BUY=BLOCKED \
  npx vitest run --config lib/inventory-engine/vitest.completion.config.ts \
  lib/inventory-engine/inventoryEngine.completion.test.ts \
  lib/inventory-engine/inventoryEngine.finalWave.test.ts
```

Result: 23 passed, 0 failed (15 wave-1 + 8 final-wave).

Concurrent reservation test: 24 child processes each request 1 unit against 10 saleable units. Exactly 10 succeed. Reserved quantity stays 10.

Order Engine regression:

```bash
npx vitest run --config vitest.isolated-lib.config.ts lib/order-engine/orderEngine.test.ts
```

Result: 32 passed, 0 failed.

## Remaining limits

- No live supplier stock feed, reservation API, or purchase.
- Persistence is isolated SQLite, not the hub/production database.
- The coordinator still has to mount/load this plugin through the existing plugin directory; Group 03 did not edit `server/server.js`.
- LIVE supplier synchronization requires external access and is forbidden in this wave.
