# Supplier to PIM data flow

Research date: 3 December 2026 (Europe/Berlin). Design only. Live persistence stays off. No fourth pipeline. Supplier files do not enter `server/lib/importPipeline.js`.

## Sequence

1. `runSupplierImportPipeline` remains the only supplier entry. It already forces dry-run and calls the safety gate.
2. The supplier id must be a registered live id with `canGoLive` still false until a separate authorization. A research id returns `unknown_supplier`. That check stays.
3. Normalization must stop copying a bare `price` into `supplier_price`. Purchase, recommended retail, currency, and VAT status are separate fields. Unknown stays unknown.
4. Matching uses the rules in `PRODUCT_MATCHING_AND_DUPLICATE_SAFETY.md`.
5. The offer row holds the purchase price. `pim_core_products.price` is not assigned from it.
6. VAT status and currency stay on the offer or the market row. They are not defaulted.
7. Staging already has `pim_core_product_staging` for raw JSON. A future dry-run can write a staging row only after an explicit non-production flag. This batch does not write one.
8. `pim/importPipeline.js` and `productCore.createProduct` remain the only product insert. They are not called by the supplier entry today. They must not be called until the offer tables exist and the insert no longer turns a missing price into 0.
9. The existing stage list, `pim_core_import_stages`, and `core_operations_audit` are the audit records. The correlation id from `buildIdempotencyKey` must be stored before a write. Today it is only returned.

## Gaps

- The supplier module imports the PIM pipeline and does not call it.
- `createProduct` ignores `purchase_price` even though the column exists.
- Safety gate blocks live import. Leave that block.
- No research candidate is authorized. The flow cannot pass step 2 for `sup-001` through `sup-085`.
