# Phase 9 remaining blockers

Research date: 3 December 2026 (Europe/Berlin). Phase 9 is not complete.

Batch 24 closed the isolated sandbox engineering. It did not close supplier connection. The rows below stay open.

| Blocker | Evidence |
| --- | --- |
| VAT still defaults to 19 | `productValidator.js` and `importPipeline.js` were not changed. An omitted rate becomes 19. A stored 0 becomes 19 on catalog import. |
| Empty country still becomes Germany | `cartCheckout.js` and `taxProvider.js` still substitute `DE`. |
| Publication does not read VAT | PIM validation has no VAT field. Product Core has no VAT column. |
| Purchase and retail are not separate in the write path | `pim_core_products.purchase_price` exists and is null on the one stored row. `createProduct` does not write it. Staging still copies purchase into `price` when retail is missing. The live catalog has no offer table. The memory schema does. |
| Tax units disagree | `tax_rates.rate` is a fraction, including DE 0.19. Cart and `taxProvider` use percents. `customerCheckout` returns 0.19 when the row is missing. |
| Cart country defaults to Germany | `cc_carts.country` default is `DE` in the stored schema. |
| Historical prices and zero costs are ambiguous | The 26 legacy rows have `supplier_cost_eur` 0 from the column default. They must not be treated as known purchase prices. No stored 19 was rewritten, and none will be converted automatically. |
| Libri schema is unresolved | TXT versus CSV remains open. ONIX element names, encoding, stock unit, and VAT treatment are unpublished. Approval is `PENDING HUMAN APPROVAL`. |
| BEHNCKE is not approved | The question list is `NOT A REQUEST`. Dropshipping is `NOT_AVAILABLE`. DATANORM version and columns are unpublished. |
| No research credential | No account was opened. |
| No research adapter | `sup-001` through `sup-085` are outside the live registry. |
| Sales lock | `canConnectLive` is false and supplier orders stay blocked. |
| Startup migration cannot be used yet | `db.js` runs migrations on import against the live catalog file. Batch 19 left the new tables out of that file. The isolated applier refuses `server/data/buzzard.db`. |
| PIM dry-run still writes | `pim/importPipeline.js` `runPipeline` calls `logStage` before returning, including on dry-run. The sandbox does not call it. |
| Supplier entry does not persist | `supplierImportPipeline.js` does not call the PIM pipeline. The Batch 19 orchestrator writes only a memory database and keeps `productionPipelinesInvoked` false. |
| Adapter gaps | Cancellation, shipment fetch, and rate limits are not on the base class. |
| Human acceptance | No person has accepted a fixture for a named supplier. |
| Live authorization | No separate authorization exists. |
| No supplier is ready to parse | Libri, Kaemingk, SPECK, and BEHNCKE name a file or portal. None publishes the field list, approval, and a sample together. |
| Offer import drops supplier VAT | The memory offer row has no VAT column. A VAT status on the supplier record is not stored. Market VAT is a separate row. |
| EAN without a supplier SKU cannot be stored | `supplier_offers.supplier_sku` is required. An EAN match with no supplier SKU fails closed. |
| Sandbox concurrency is not production concurrency | Two processes were tested on a temp file. `db.js` and the live catalog were not part of that test. |
| Crash inside the SQLite commit `fsync` | Not reproduced. `better-sqlite3` cannot install `sqlite3_commit_hook`. A one-off C probe showed that hook turns `COMMIT` into a rollback. That probe is not a sandbox test. |
| `SQLITE_LOCKED` is not a cross-process result | A separate process returned `SQLITE_BUSY`. Code 6 appeared only with shared cache, which this driver does not enable. `SQLITE_LOCKED` is not retried. |
| Idempotency keys are file-wide | Reusing a key returns the first stored result. A different submission needs its own key. |

Clayton's A/S versus ApS conflict and Umbreit's separate foreign-title company remain identity blockers from batch 15. They are not Phase 9 code, and they still prevent those two candidates from being treated as identified suppliers.
