# Supplier to PIM sandbox integration

Research date: 3 December 2026 (Europe/Berlin).

The production entry remains `server/lib/supplier/supplierImportPipeline.js`. It still requires `pim/importPipeline.js` and still does not call `runPipeline`. This batch did not add a fourth pipeline and did not route supplier files through `server/lib/importPipeline.js`.

`server/lib/supplier/sandboxPimOfferFlow.js` is the isolated stand-in. It requires `sandboxAuthorization: true`. It rejects every research id `sup-001` through `sup-085`, an unknown id, and a known live id that is not in `authorizedSupplierIds`. It normalizes purchase fields without reading the shelf `price`. It stages a row in `sandbox_offer_stage` before an offer write. A repeated idempotency key returns the stored result. A simulated failure writes an audit row and no offer. A later key can stage the offer. `productionPipelinesInvoked` is false.

`runPipeline` was not called. Even its dry-run path calls `logStage`, which inserts into `pim_core_import_stages` on the shared database, and the non-dry-run path calls `createProduct`. Wiring that function into this flow would write the live catalog. That remains blocked.

Matching in the sandbox:

- Same supplier and supplier SKU updates that offer.
- Same EAN on another supplier adds a second offer on the same product.
- A name alone is `missing_identifier`.
- Brand plus MPN returns `candidate_brand_mpn` and does not insert an offer.
- A supplier SKU already tied to one product, with an EAN that belongs to another product, is `conflicting_identifiers`.
