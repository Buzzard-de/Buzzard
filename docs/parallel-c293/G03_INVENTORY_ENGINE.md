# G03 Inventory Engine — local completion

Group: 03 Inventory  
Branch: `cursor/g03-inventory-engine-c293`  
Worktree: `/tmp/buzzard-parallel-c293/g03-inventory`  
Base: `6f1482616235178625f4e327bd3925e480937943`  
Label: **COMPLETE AND VERIFIED** for local/dry-run inventory behavior.  
This wave is not LIVE.

## Safety

- `live` is always `false`.
- `dryRun` is always `true` on new public wrappers.
- `STOCK_BUY` stays `BLOCKED`.
- `requestStockBuy()` never purchases supplier stock.
- `BUZZARD_SALES_ENABLED=0`.
- No `buzzard.db` open, schema change, or sales/stock gate edit.
- Existing inventory exports remain available.

## Completed local behavior

### Supplier stock synchronization
Local dry-run sync only. `syncSupplierStockLocal()` processes fixture/local records through the existing in-memory stock registry. Sync failure retains last known quantity.

### Inventory management
Local list/get/pause/resume/discontinue/update wrappers sit on the existing registry and sync path. Management never buys stock.

### Stock availability
`getStockAvailability()` resolves `productId`, `sku`, or `ean`, then reports saleable quantity after buffer, reservations, pause, stale, market, and channel rules.

### Stock reservation
Closed gaps:
- Unique reservation IDs
- Integer quantity checks
- Idempotent replay for the same `orderId`
- Conflict when the same order changes quantity
- Pause, discontinue, and stale `BLOCK_SALE` rejection
- Consumed reservations keep holding stock until a later supplier quantity drop is reconciled

Reservations remain Buzzard-side holds. `isSupplierConfirmed` stays `false`.

### Stock consistency
`checkStockConsistency()` detects reserved/saleable/available drift, over-reservation, paused-but-saleable rows, and negative quantities. `repairStockConsistency()` recomputes local records from holding reservations.

### Inventory monitoring
`getInventoryMonitoringSnapshot()` reports status counts, stale/low/out-of-stock/sync-failure/pause counts, reservation holds, consistency errors, health percent, and alerts. Snapshot `live` is `false`.

## Tests

Completion tests: `lib/inventory-engine/inventoryEngine.completion.test.ts`  
The tests use the in-memory inventory registry and do not open `buzzard.db`.

Verified command:

```bash
npx vitest run --config lib/inventory-engine/vitest.completion.config.ts lib/inventory-engine/inventoryEngine.completion.test.ts
```

Result: 15 passed, 0 failed.

The coordinator-owned root `vitest.config.ts` still includes only `server/__tests__/**/*.test.mjs`, so the unconfigured command `npx vitest run lib/inventory-engine/inventoryEngine.completion.test.ts` finds no files. Group 03 cannot edit that shared config.

Order Engine regression, run after the reservation changes:

```bash
npx vitest run --config vitest.isolated-lib.config.ts lib/order-engine/orderEngine.test.ts
```

Result: 32 passed, 0 failed.

## Remaining limits

- Stock and reservations stay in-memory.
- No real supplier stock feed, reservation API, or purchase.
- Persistence to the hub database is out of this group's write paths.
- LIVE supplier synchronization requires external access and is forbidden in this wave.
