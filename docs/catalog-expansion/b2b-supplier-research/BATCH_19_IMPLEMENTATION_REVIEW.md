# Batch 19 implementation review

Research date: 3 December 2026 (Europe/Berlin). Checked against the source, then against memory-database tests.

## Behavior that holds

- `pim_core_products.price` is not updated by an offer write. The fixture stays 49 EUR and `purchase_price` stays null.
- Two supplier rows can point at one product. USD is stored as USD. No conversion runs.
- `UNKNOWN` stores a null rate. `KNOWN` with rate 0 stores 0. `EXEMPT` requires `exemptEvidence: true`.
- `sup-001` through `sup-085` are rejected when the registry list is passed. `sup-###` is also rejected by pattern.
- An id that is neither research nor authorized returns `unknown_supplier`.
- `applyIsolatedOfferSchema` throws `live_database_refused` for the resolved `server/data/buzzard.db` path and `isolated_flag_required` when the flag is omitted.
- A table whose columns differ raises `schema_mismatch` and is not altered.
- Rollback refuses a non-empty sandbox table unless `discardSandboxRows` is set.
- A second apply on an existing matching schema leaves the product snapshot unchanged.
- The harness and the offer flow do not import the shared catalog module. `db.js` does not mention `supplier_offers`.

## Defects and limits

| Item | What the code did | Batch 20 result |
| --- | --- | --- |
| Idempotency write | The key was inserted after the offer transaction committed. A crash between the two writes would apply the offer again. | The key is inserted in the same immediate transaction as the offer or the review row. A simulated failure still does not store the key, so the same key can recover. |
| Recommended price | Purchase currency was checked. Recommended currency and amount were not. | Both are checked. `EURO` is `invalid_currency`. |
| Duplicate EAN | `.get()` returned one row. | More than one row is `ambiguous_ean` and no offer is written. |
| Research id case | The pattern was lowercase only. | `SUP-041` is rejected. |
| Supplier VAT | Normalized VAT is not a column on `supplier_offers`. | Left as a limit. Market VAT is a separate row. |
| EAN without supplier SKU | The offer column is `NOT NULL`. A match with no supplier SKU cannot be inserted. | Left as fail-closed. |
| Live path check | Only the exact catalog path is refused. Another file path is accepted when `isolated: true`. | The harness also requires `:memory:` or a file under the OS temp directory. |
| Human override | `recordVatOverride` inserts history and does not change `market_prices`. | Left as a limit. Applying the new value is a separate call. |
| PIM writer | `runPipeline` still inserts stage rows on the shared database before it returns. | Still not called. |
| Concurrency | One Node process and SQLite immediate transactions serialize writers. This was not tested with two processes. | Documented limit. |

No production module was edited.
