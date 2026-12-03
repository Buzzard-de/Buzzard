# Isolated migration safety audit

Research date: 3 December 2026 (Europe/Berlin). `server/lib/db.js` was not changed. The live catalog was not migrated.

| Check | Result |
| --- | --- |
| Refuses the live path | `applyIsolatedOfferSchema({ name: <resolved server/data/buzzard.db> }, { isolated: true })` throws `live_database_refused` before SQL. |
| Requires isolated mode | A memory database without `{ isolated: true }` throws `isolated_flag_required`. |
| Detects an incompatible table | A `supplier_offers` table with only `id` throws `schema_mismatch`. `market_prices` is not created. |
| Does not alter product rows | The fixture snapshot of id, SKU, EAN, price 49, currency EUR, and null `purchase_price` matches after apply. The legacy fixture keeps `supplier_cost_eur` 0. |
| Rollback of non-empty tables | Throws `rollback_refused_nonempty` unless `discardSandboxRows` is true. Product rows remain. |
| Repeated execution | A second apply on a matching schema returns the same product snapshot. |
| Failed migration leaves no partial schema | A view named `sandbox_idempotency` makes the last `CREATE TABLE` fail. After the error, `supplier_offers`, `market_prices`, `vat_overrides`, `sandbox_offer_stage`, and `sandbox_import_audit` are absent. |
| Disposable file | A file under the OS temp directory accepted the schema. It was deleted in the test. It was not `server/data/buzzard.db`. |

`CREATE TABLE` runs only when `sqlite_master` has no table of that name. An existing table is not altered. The harness additionally refuses a path that is neither `:memory:` nor under the OS temp directory. `db.js` still has no version table, so this applier stays unregistered.
