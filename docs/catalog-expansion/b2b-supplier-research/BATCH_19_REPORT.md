# Batch 19 report

Research date: 3 December 2026 (Europe/Berlin). Branch `cursor/b2b-supplier-discovery-c293`, starting from `3576aa16`. The work tree matched that commit. No second pull request.

## Decision

`server/lib/db.js` applies migrations when the module loads, against `BUZZARD_DB_PATH` or `server/data/buzzard.db`. There is no migration version table and no dry-run switch. Registering the new tables there would create them on the live file the next time any server module loads `db.js`. That path was not used.

The additive tables live in `server/lib/pricing/isolatedOfferSchema.js`. The function refuses the live catalog path and a call that omits `isolated: true`. Tests use `better-sqlite3` memory databases only. After the tests, the live file still had no `supplier_offers`, `market_prices`, or `vat_overrides` table. It still had 1 PIM product, with `purchase_price` null, and 26 legacy products.

`pim/importPipeline.js` `runPipeline` inserts stage rows through `logStage` before it returns a dry-run result, and it can call `productCore.createProduct`. The sandbox does not call it. `productionPipelinesInvoked` stays false.

## What was implemented

Memory-only tables for supplier offers, market prices, and VAT overrides, plus sandbox stage, audit, and idempotency tables. A schema mismatch fails closed. `CREATE TABLE` runs only when the table is absent. Product price snapshots are compared inside the transaction. Rollback drops only those new tables, and it refuses while they hold rows unless the test sets `discardSandboxRows`.

The shelf `price` stays 49 EUR in the fixture. Purchase amounts 20 and 22 stay on offer rows. `purchase_price` stays null.

## Phase 9

Phase 9 completion stays 0 percent. Four Batch 19 tracks have isolated evidence. Real supplier files, approval, credentials, human acceptance, and live authorization are open.

`server/__tests__/part6Foundation.test.mjs` was not run. Its product lifecycle test calls `createProduct` on the shared catalog database.
