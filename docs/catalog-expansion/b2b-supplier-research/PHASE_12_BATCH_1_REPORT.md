# Phase 12 batch 1 report

Recorded 4 December 2026 (Europe/Berlin). Sub-phase 12.1 only. Batch 1 of 4. Batches 2, 3, and 4 were not started. Batch 5 was not created.

## Boundary

`assertPreviewBoundary` in `server/lib/pim/isolatedSuggestionPreview.js` loads `isolatedSuggestionProjection.js` and no other module. A live catalog path is refused by that Phase 11 function: `liveCatalog: true`, a path that contains `server/data/buzzard.db`, and any path whose file name is `buzzard.db`. An allowed call returns a frozen description with `textCopied: false`, `previewWritten: false`, and `catalogWrite: false`. No suggestion text is copied. No preview row is built. No product row is created. No database is opened, including a memory database and the Phase 9 offer sandbox.

## Files

- `server/lib/pim/isolatedSuggestionPreview.js`
- `server/__tests__/phase12Preview.test.mjs`
- `server/__tests__/fixtures/phase12PreviewProbe.cjs`
- `docs/catalog-expansion/b2b-supplier-research/PHASE_12_BATCH_1_REPORT.md`
- `docs/catalog-expansion/b2b-supplier-research/README.md`

Phase 10 and Phase 11 modules were not edited.

## Tests

`npx vitest run server/__tests__/phase12Preview.test.mjs server/__tests__/phase11Projection.test.mjs`

2 files, 6 tests passed, 0 failed, 0 skipped. Started 19:03 Europe/Berlin. Duration 227 ms.

A separate process that loads the preview module does not put `db.js`, Product Core, `productCatalogPublish.js`, `productStagingService.js`, `importPipeline.js`, `pimCatalog.js`, `productCatalogPim.js`, `productStore.js`, `productIdentifiers.js`, `productDuplicateDetector.js`, `productAi.js`, the Phase 9 offer sandbox, or `better-sqlite3` in the require cache. The Phase 11 boundary still refuses `server/data/buzzard.db` and still returns sub-phase `11.1` for an empty request. The four Phase 11 projection tests passed in the same command.

## Production

A readonly read after the tests shows 1 PIM product, 26 legacy products, and none of `supplier_offers`, `market_prices`, `vat_overrides`, or `sandbox_offer_revisions`. `server/data/ai-review-queue.json` is absent. The registry still has 85 `PARTIALLY_VERIFIED` and 0 `VERIFIED`. `salesMode.js` still requires `BUZZARD_SALES_ENABLED` to be `1`. `canConnectLive` is still false. Phase 9 stays open. The 15 gates remain 0 `VERIFIED`, 1 `PARTIALLY VERIFIED`, 6 `BLOCKED BY EXTERNAL DEPENDENCY`, and 8 `NOT VERIFIED`. Libri stays `PENDING HUMAN APPROVAL`.

## Acceptance

Sub-phase 12.1 passes when the test shows no sandbox tables, no review-queue file, a refused live catalog path, and no database or product writer in the preview process. Sub-phases 12.2, 12.3, and 12.4 are not done.

## Status

PR #521 stays open and unmerged. This report was committed as `0c23b2758e529c159e4eec613dda4e3a845243d5`. Only Batch 1 was executed.
