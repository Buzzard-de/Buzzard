# Supplier data integration — wave 3

Date: 21 December 2026, Europe/Berlin  
Group: G05  
Live: false

## Previous split

Wave 2 kept two isolated SQLite files:

- HTTP plugin default: `/tmp/buzzard-final-c293/isolated-db/g05-supplier-http.sqlite` with `g05_http_*` tables
- TypeScript engine default: `/tmp/buzzard-final-c293/isolated-db/g05-supplier.sqlite` with `g05_*` tables

Those stores could diverge silently.

## Unified access

Both paths now use `lib/supplier-engine/unifiedStore.js`.

Canonical tables:

- `g05_feeds`
- `g05_offers`
- `g05_credit_accounts`
- `g05_credit_entries`
- `g05_errors`
- `g05_sync_jobs`

Default path: `/tmp/buzzard-final-c293/isolated-db/g05-supplier.sqlite`

Path resolution:

1. explicit path
2. `BUZZARD_G05_STORE_PATH`
3. `BUZZARD_G05_HTTP_STORE_PATH` as a compatibility alias
4. `BUZZARD_FINAL_WAVE_STORE_PATH`
5. default isolated path

If the canonical env path and the HTTP alias are both set and differ, open fails with `G05_STORE_PATH_CONFLICT`.

## Compatibility and data retention

- Legacy `g05_http_*` tables are copied into canonical tables on open.
- Legacy tables are not deleted.
- HTTP API/XML/CSV/manual ingest writes feeds and offers into the canonical store.
- HTTP credit open/apply writes the same credit tables the TypeScript engine reads.
- Fixture SKU to product ID mapping remains: `TSA-TIRE-225-45-17` → `reifen-pilot-sport`, and the other three fixture pairs.
- Dry-run adapters stay local. Live supplier calls stay blocked. `STOCK_BUY` stays `BLOCKED`.

## Tests

- HTTP ingest is visible to `listG05Offers`.
- HTTP credit is readable after TypeScript credit open on the same file.
- Conflicting paths are refused.
- Legacy HTTP feed rows migrate without deleting the old table.
- Offer consistency check reports product ID, cost, and stock mismatches.

Result: G05 completion 19/19, final 12/12, foundation 30/30.

## Not done

Real supplier credentials remain **EXTERNAL ACCESS REQUIRED**. No live catalog, price, or stock call was made. This is not LIVE and not COMPLETE AND VERIFIED for production.
