# Phase 9 remaining blockers

Research date: 3 December 2026 (Europe/Berlin). Phase 9 is not complete.

| Blocker | Evidence |
| --- | --- |
| VAT still defaults to 19 | `productValidator.js` and `importPipeline.js` were not changed. An omitted rate becomes 19. A stored 0 becomes 19 on catalog import. |
| Empty country still becomes Germany | `cartCheckout.js` and `taxProvider.js` still substitute `DE`. |
| Publication does not read VAT | PIM validation has no VAT field. Product Core has no VAT column. |
| Purchase and retail are not separate in Product Core | One `price` column. Staging copies purchase into `price` when retail is missing. |
| Historical 19s and historical prices are ambiguous | No migration can relabel them without a person. |
| Libri schema is unresolved | TXT versus CSV remains open. ONIX element names, encoding, stock unit, and VAT treatment are unpublished. Approval is `PENDING HUMAN APPROVAL`. |
| BEHNCKE is not approved | The question list is `NOT A REQUEST`. Dropshipping is `NOT_AVAILABLE`. DATANORM version and columns are unpublished. |
| No research credential | No account was opened. |
| No research adapter | `sup-001` through `sup-085` are outside the live registry. |
| Sales lock | `canConnectLive` is false and supplier orders stay blocked. |
| Supplier entry does not persist | `supplierImportPipeline.js` does not call the PIM pipeline. Calling it before the price and VAT columns exist would write a single price. |
| Adapter gaps | Cancellation, shipment fetch, and rate limits are not on the base class. |
| Human acceptance | No person has accepted a fixture for a named supplier. |
| Live authorization | No separate authorization exists. |

Clayton's A/S versus ApS conflict and Umbreit's separate foreign-title company remain identity blockers from batch 15. They are not Phase 9 code, and they still prevent those two candidates from being treated as identified suppliers.
