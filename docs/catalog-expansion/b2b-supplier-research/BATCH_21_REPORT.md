# Batch 21 report

Research date: 3 December 2026 (Europe/Berlin). Branch `cursor/b2b-supplier-discovery-c293`, starting from `96ca3e0c`. No second pull request. No supplier was contacted. The sales lock was not changed.

## What was tested

Separate Node processes wrote a temporary SQLite file. Two processes with the same idempotency key left one offer, one idempotency row, and the same correlation id. The shelf price stayed 49 EUR. Two different keys for the same supplier SKU left one offer row. A second supplier on the same EAN left a second offer. Two processes that both saw a duplicated EAN wrote no offer.

A parent connection held an immediate lock. The child retried `SQLITE_BUSY` and completed after the parent rolled back. A child that inserted an offer and was killed with `SIGKILL` before commit left that offer absent. A later import still stored one real offer. A trigger abort left no offer and no idempotency row. A failed table create left none of the new tables. A second schema apply kept the product snapshot.

## Path guard

The sandbox now resolves the real path. It refuses the catalog file, a relative path to that file, a `file:` URI, a symlink in the temp directory that points at the catalog, any path under `server/data`, and `BUZZARD_DB_PATH` when that path is outside the OS temp directory. `:memory:` and a real temp file are still accepted. The live catalog was not opened for a write. After the tests it still had no offer tables, 1 PIM product, and 26 legacy products.

## Not claimed

This does not prove the production server, `server/lib/db.js`, or two machines. Phase 9 stays at 0 percent. Supplier counts stay 85 `PARTIALLY_VERIFIED` and 0 `VERIFIED`.

`server/__tests__/part6Foundation.test.mjs` was not run. It writes the shared catalog.
