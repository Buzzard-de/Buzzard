# Phase 11 batch 1 report

Recorded 4 December 2026 (Europe/Berlin). Sub-phase 11.1 only. Batch 1 of 4. Batches 2, 3, and 4 were not started.

## Boundary

`assertProjectionBoundary` in `server/lib/pim/isolatedSuggestionProjection.js` loads `isolatedProductIntelligence.js` and no other module. It refuses `liveCatalog: true`, a path that contains `server/data/buzzard.db`, and any path whose file name is `buzzard.db`. A disposable path returns a frozen description with `textCopied: false` and `catalogWrite: false`. No suggestion text is copied. No product row is created.

## Tests

`npx vitest run server/__tests__/phase11Projection.test.mjs server/__tests__/phase10Boundary.test.mjs`

2 files, 4 tests passed, 0 failed, 0 skipped. Started 18:40 Europe/Berlin. A separate process that loads the module does not put `db.js`, `productIdentifiers.js`, `productDuplicateDetector.js`, `productAi.js`, or `productCore.js` in the require cache. The Phase 10.1 file still has no `require` call.

## Production

A readonly read after the tests shows 1 PIM product, 26 legacy products, and none of `supplier_offers`, `market_prices`, `vat_overrides`, or `sandbox_offer_revisions`. `server/data/ai-review-queue.json` is absent. The registry still has 85 `PARTIALLY_VERIFIED` and 0 `VERIFIED`. `salesMode.js` still requires `BUZZARD_SALES_ENABLED` to be `1`. `canConnectLive` is still false. Phase 9 stays open.

## Acceptance

Sub-phase 11.1 passes when the test shows no sandbox tables, no review-queue file, and a refused live catalog path. Sub-phases 11.2, 11.3, and 11.4 are not done.
