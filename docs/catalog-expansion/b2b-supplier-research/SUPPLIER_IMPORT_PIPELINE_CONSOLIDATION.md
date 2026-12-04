# Supplier import pipeline consolidation

Research date: 3 December 2026 (Europe/Berlin). No pipeline was added. No live persistence was turned on. `server/lib/importPipeline.js` was not wired to a research supplier.

## Reuse

| Role | Module | This batch |
| --- | --- | --- |
| Supplier entry | `server/lib/supplier/supplierImportPipeline.js` | Kept. Dry-run only. |
| Later product write | `server/lib/pim/importPipeline.js` and `productCore` | Not called by the supplier entry. The supplier file requires it and does not invoke `runPipeline`. |
| Catalog writer | `server/lib/importPipeline.js` | Out of scope for supplier integration. It writes the catalog store, defaults VAT, and collapses price. |

The supplier function forces the safety check to dry-run even when the caller asks for a live run, and the per-row result uses `live_publish_blocked` when dry-run is false. The returned object still says `dryRun: true` and `live: false`.

## Behavior covered by the sandbox test

`server/__tests__/phase9Acceptance.test.mjs` checks the running dry-run, not a fixture that pretends to be a supplier.

| Check | Result required |
| --- | --- |
| Dry-run | `live` is false and `dryRun` is true. |
| Safety gate | A non-dry-run import is not ok. An order operation is blocked while sales flags are off. |
| Validation | A row without a supplier SKU does not reach a live product. |
| Normalization | A bare `price` is still copied into `supplier_price` by the current function. The test records that collapse. It does not bless it. |
| Duplicates | Two identical records in one fingerprint set flag the second. |
| Idempotency | Two calls with the same supplier, action, and payload return the same correlation id. The id is not a stored lock. |
| Logging | The stage list includes normalization, validation, duplicate detection, and PIM staging. |
| Failure | An unknown supplier id returns `unknown_supplier` and `dryRun: true`. That object does not set `live`. It does not write a product. |
| Live persistence | No research id is registered. `submitOrder` still throws. |

Part 23 tests already cover the dry-run shells. The Phase 9 test does not count those shells as a supplier integration.

## Not done

The unused import of `pim/importPipeline` was left unused. Calling it would be a behavior change and would still hit a Product Core row with no purchase-price column. That call stays a later change, after the price and VAT columns exist and the sales lock is still closed.
