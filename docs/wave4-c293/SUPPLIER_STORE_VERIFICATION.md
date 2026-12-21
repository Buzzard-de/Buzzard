# Supplier store verification

Date: 21 December 2026, Europe/Berlin  
Group: G05  
Live: NOT VERIFIED

## Canonical store

`lib/supplier-engine/unifiedStore.js` is the shared access layer.

- HTTP plugin requires `unifiedStore`
- TypeScript `isolatedPersistence.ts` delegates to `unifiedStore`
- Default path: `/tmp/buzzard-final-c293/isolated-db/g05-supplier.sqlite`
- Path guard refuses protected catalogs

## Independent proof

Isolated HTTP host, both env paths set to the same temp file:

- `POST /api/final-wave/suppliers/adapters/api` returned `ok: true`, `live: false`
- TypeScript `listOffers("TEST_SUPPLIER_A")` saw 4 offers
- `TSA-TIRE-225-45-17` mapped to `reifen-pilot-sport`
- `compareOfferConsistency` returned `ok: true`, 0 mismatches
- CSV adapter returned `ok: true`, `live: false`
- XML with DOCTYPE/ENTITY returned `XXE_BLOCKED`
- `POST /api/final-wave/suppliers/stock-buy` returned `STOCK_BUY_BLOCKED`, `purchased: false`
- Live supplier call returned `EXTERNAL ACCESS REQUIRED`

## Path conflict

Conflicting `BUZZARD_G05_STORE_PATH` and `BUZZARD_G05_HTTP_STORE_PATH` throw `G05_STORE_PATH_CONFLICT`. Status then reports `isolatedStore: false`. That fail-closed behavior is correct. A Wave-4 suite run that inherited leftover conflicting env failed one G05 status assertion; a clean rerun passed 12/12.

## Legacy migration

A file with only `g05_http_feeds` opened through the unified store:

- copied `TSA-OIL-5W30-5L` into `g05_offers` with product ID `motoroel-5w30`
- left the legacy table in place

## Remaining limits

- Non-fixture SKUs can persist with empty `product_id`
- Legacy credit-entry migration writes currency `EUR`
- Live supplier credentials remain EXTERNAL ACCESS REQUIRED
