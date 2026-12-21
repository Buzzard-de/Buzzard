# Product, order, and inventory audit

Date: 21 December 2026, Europe/Berlin  
Groups: G01, G02, G03  
Live: NOT VERIFIED

## G01 Product

When G03 has a matching persistent record, availability source is `g03-persistent-inventory`.  
When G03 has no record, G01 falls back to `isolated-product-store` and can still report available stock from the product/offer snapshot.

Independent probe: product `g01-fallback-only` with no G03 row returned `source: isolated-product-store`, `available: true`, `saleableQuantity: 4`.

Supplier fixture identity `TSA-TIRE-225-45-17` → `reifen-pilot-sport` held in G05 tests.

## G02 Order

When G03 has the offer, dry-run orders reserve on the persistent store and cancel releases that reservation.  
When G03 has no offer, G02 falls back to the in-process inventory reservation path.

Independent G03 probe with quantity 1:

- first reservation `RESERVED`
- second reservation `INSUFFICIENT_SALEABLE_STOCK`
- release allowed a later reservation

Failed reservation in `reserveInventoryForOrder` rolls back earlier IDs in the same batch.

## G03 Inventory

Persistent isolated SQLite is used. Concurrent test: 24 workers, stock 10, 10 successes, 14 refusals, no oversell.  
Negative `rawQuantity` is rejected as `INVALID_STOCK` and the sync becomes `SYNC_PARTIAL`. Existing quantity is not replaced with a negative value.

## Remaining limits

- G01/G02 fallback can diverge from G03 if the persistent row is missing
- Live WMS and stock purchase remain blocked
- `STOCK_BUY=BLOCKED`
