# Phase 12 batch 2 report

Recorded 4 December 2026 (Europe/Berlin). Sub-phase 12.2 only. Batch 2 of 4. Batches 3 and 4 were not started. Batch 5 was not created.

## Behavior

`previewApprovedText` in `server/lib/pim/isolatedSuggestionPreview.js` takes one review, one product, and the same request object as Phase 11. It calls `projectApprovedText`. An approved review overlays only the one field that function already returned: title, description, category, attributes, or SEO. Pending and rejected reviews overlay nothing. `duplicate_detection` overlays nothing. Text is copied as stored. It is not rewritten.

The preview is a new object. It copies `id` and the text fields already present on the source: `title`, `description`, `category`, `attributes`, and `seo`. It does not copy price, stock, EAN, GTIN, MPN, brand, supplier identifiers, or any other product field. A title review that also carries a description string does not change the description. The result has `detached: true`, `applied: false`, and `written: false`. The source product and the review stay unchanged. A live catalog path still throws `Live catalog path is refused`. Several reviews are not composed.

## Files

- `server/lib/pim/isolatedSuggestionPreview.js`
- `server/__tests__/phase12Preview.test.mjs`
- `docs/catalog-expansion/b2b-supplier-research/PHASE_12_BATCH_2_REPORT.md`
- `docs/catalog-expansion/b2b-supplier-research/README.md`

Phase 10 and Phase 11 modules were not edited. The Batch 1 boundary function still returns `textCopied: false` and `previewWritten: false`.

## Tests

`npx vitest run server/__tests__/phase10Boundary.test.mjs server/__tests__/phase10Identity.test.mjs server/__tests__/phase10Suggestion.test.mjs server/__tests__/phase10Review.test.mjs server/__tests__/phase11Projection.test.mjs server/__tests__/phase12Preview.test.mjs`

6 files, 18 tests passed, 0 failed, 0 skipped. Started 19:15 Europe/Berlin. Duration 470 ms.

The separate-process probe from Batch 1 still reports no `db.js`, Product Core, product writer, `productAi.js`, Phase 9 offer sandbox, or `better-sqlite3` in the require cache.

## Production

A readonly read after the tests shows 1 PIM product, 26 legacy products, and none of `supplier_offers`, `market_prices`, `vat_overrides`, or `sandbox_offer_revisions`. `server/data/ai-review-queue.json` is absent. The registry still has 85 `PARTIALLY_VERIFIED` and 0 `VERIFIED`. `salesMode.js` still requires `BUZZARD_SALES_ENABLED` to be `1`. `canConnectLive` is still false. Phase 9 stays open. The 15 gates remain 0 `VERIFIED`, 1 `PARTIALLY VERIFIED`, 6 `BLOCKED BY EXTERNAL DEPENDENCY`, and 8 `NOT VERIFIED`. Libri stays `PENDING HUMAN APPROVAL`.

## Acceptance

Sub-phase 12.2 passes when an approved title changes only the title on the preview, pending and rejected reviews leave the copied source text unchanged, and price, stock, and EAN stay off the preview and unchanged on the source. Sub-phases 12.3 and 12.4 are not done.

## Status

PR #521 stays open and unmerged. This report was committed as `6cf82f055ed4dd1a3be496345e657fa14776a4c1`. Only Batch 2 was executed in this step.
