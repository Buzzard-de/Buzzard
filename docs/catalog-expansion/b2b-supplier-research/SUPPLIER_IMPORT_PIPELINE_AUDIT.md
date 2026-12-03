# Supplier import pipeline audit

Research date: 3 December 2026 (Europe/Berlin). No pipeline was added or edited. The three modules below are the existing import pipelines. Adjacent dry-run sync jobs in `server/lib/sync/` are not a fourth import pipeline and were not copied.

## Which path to reuse

Future supplier integrations should enter through `server/lib/supplier/supplierImportPipeline.js`. It already calls the supplier safety gate, builds an idempotency key, and refuses live publish.

When a later batch is allowed to persist a row, that write should go through `server/lib/pim/importPipeline.js` and `productCore`. The supplier module already imports the PIM pipeline and does not call it. Connecting that existing call is reuse. It is not a fourth pipeline, and it is not done in this batch.

`server/lib/importPipeline.js` must not become the supplier connection path. It writes the catalog store immediately, turns a missing or zero VAT rate into 19, and can store a selling price as the purchase price.

## 1. Catalog import

| Item | Finding |
| --- | --- |
| File | `server/lib/importPipeline.js` |
| Entry | `POST /api/admin/import` in `server/plugins/adminCatalogPlugin.js` and `server/plugins/p1CatalogPlatformPlugin.js` |
| Kind | Production writer. Not a dry-run shell. |
| Formats | JSON (`importFromJson`) and a comma-split CSV (`importFromCsv`). Manual one-row import. No ONIX, XML, EDI, DATANORM, or TXT. |
| Normalization | `normalizeIncomingRecord` copies SKU, EAN, brand, name, and category. Purchase amount is `supplier_price`, then `purchase_price`, then `price`, then 0. Missing stock becomes 0. |
| EAN | `productValidator.validateEan`. A failed check keeps the raw value and sets `ai_source` to `import_ean_warning`. It does not reject the row. |
| Duplicates | Same supplier and supplier SKU, or the same EAN, updates the existing catalog row. The same EAN on a different supplier is skipped and logged as `duplicate`. |
| Stock and price | `pricing.calculateSalePrice` builds the shelf price from the purchase amount, default markup 38 and minimum margin 12. `applySafetyStock` subtracts the supplier safety stock. A missing stock is already 0, so the row becomes out of stock. |
| VAT | `vat_rate: base.vat_rate \|\| 19`. A missing rate and a stored 0 both become 19. |
| Errors | A row missing SKU or name is skipped. A thrown error increments `records_failed` and writes an import log with `retry_status: "pending"`. |
| Retry | `retryImportLog` looks for `raw_record`. `logImportRecord` never stores `raw_record`, so the retry cannot replay the failed row. |
| Idempotency | Re-import of the same supplier SKU or EAN updates one catalog id. There is no payload hash. |
| Audit | `syncLog` job counts and per-row error logs. The admin route also writes an audit event. |
| Unused for suppliers | This path does not know Libri, BEHNCKE, or any research id. |

## 2. PIM import

| Item | Finding |
| --- | --- |
| File | `server/lib/pim/importPipeline.js` |
| Entry | `POST /api/admin/pim-core/import` in `server/plugins/pimCorePlugin.js`. `server/lib/jobHandlers.js` also calls `runPipeline`. |
| Kind | Production module with `dryRun` defaulting to true. A non-dry-run call can insert a PIM row. |
| Formats | One raw object. No file parser. |
| Normalization | Staging through `productStagingService.ingestRawProduct`. If staging is skipped, a small field copy is used. `price` is one field. |
| EAN | `productCore.createProduct` calls `productIdentifiers.assertUnique` for SKU, EAN, GTIN, and MPN. |
| Duplicates | The pipeline lists existing mappings for the supplier and records the count as `PASS`. It does not compare the current SKU with that list before the unique check. |
| Stock and price | The staged object carries `price` and `stock`. `createProduct` stores `Number(input.price) \|\| 0` and `Number(input.stock) \|\| 0`. There is no purchase-price column in that insert. |
| VAT | This pipeline does not read `vat_rate`. `productValidation.validateProduct` does not either. `pim_core_products` as written by `createProduct` has no VAT column. |
| Errors | A blocked staging result returns `FAIL` and no product. A validation `FAIL` skips the insert. There is no row retry. |
| Idempotency | `importJobId` defaults to `imp_` plus the current time. A repeated call can create another job id. The SKU unique check stops a second product with the same SKU. |
| Audit | Rows in `pim_core_import_stages`. The admin route records an operations audit event. |

## 3. Supplier import

| Item | Finding |
| --- | --- |
| File | `server/lib/supplier/supplierImportPipeline.js` |
| Entry | `POST /api/admin/suppliers/:id/dry-run` in `server/plugins/supplierReadinessPlugin.js` |
| Kind | Dry-run shell. `dryRun` defaults to true. The non-dry-run branch still sets `live_publish_blocked` and returns `live: false`. |
| Formats | Whatever the registered adapter returns. The registered adapters are mock, API, XML, and CSV dry-run shells. They do not parse ONIX, DATANORM, or EDI. |
| Normalization | `normalizeRecordFields`. If `supplier_price` is missing and `price` is present, `price` is copied into `supplier_price`. |
| EAN | Passed through as `ean_gtin`. No checksum is applied in this function. |
| Duplicates | `detectQualityDuplicates` against a fingerprint set. The dry-run route sets `skipDbDuplicateCheck: true`. |
| Stock and price | `evaluatePriceStockReadiness` only. No catalog write and no shelf-price calculation. |
| VAT | Not read. |
| Errors | An unknown supplier id returns `unknown_supplier`. The safety gate throws before the adapter runs when the operation is refused. |
| Retry | `shouldRetry` exists in `supplierErrors.js` and is not called by this pipeline. |
| Idempotency | `buildIdempotencyKey` hashes supplier, action, and payload into `correlationId`. The key is returned. It is not stored as a processed-request lock. |
| Audit | Stage names in the response. The route records a supplier action with result `dry_run`. |
| Link to PIM | The file requires `pim/importPipeline` and never calls it. |

## Related jobs that are not these pipelines

`server/lib/sync/productSync.js`, `priceSync.js`, and `stockSync.js` each export `runPipeline` and default to dry-run. `jobHandlers.js` dispatches them. They are sync jobs, not a supplier file importer. They stay unused for the 85 research ids.
