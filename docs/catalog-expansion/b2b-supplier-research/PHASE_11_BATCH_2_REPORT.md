# Phase 11 batch 2 report

Recorded 4 December 2026 (Europe/Berlin). Sub-phase 11.2 only. Batch 2 of 4. Batches 3 and 4 were not started.

## Copy

`projectApprovedText` in `server/lib/pim/isolatedSuggestionProjection.js` still calls `assertProjectionBoundary` first. A live catalog path is refused before any copy.

An `approved` review contributes only the text that review already holds:

| Task | Copied field |
| --- | --- |
| `title_generation` | `title` |
| `description_generation` | `description` |
| `category_suggestion` | `category` |
| `attribute_extraction` | supplied attribute name, value, and unit |
| `seo_suggestion` | `slug`, `metaTitle`, and `metaDescription` |

The characters are copied as stored. A missing value is not filled. Absent attribute names are not added. `pending` and `rejected` produce an empty `projected` object, so their suggestion text is not in the result. A duplicate-detection review has no text field in this list, so it also adds none. The product argument is not read. Price, stock, EAN, GTIN, MPN, brand, and supplier identifiers are not placed on the result.

The result is a new frozen object with `detached: true`. The product and the review compare equal before and after the call.

## Tests

`npx vitest run server/__tests__/phase11Projection.test.mjs server/__tests__/phase10Boundary.test.mjs server/__tests__/phase10Review.test.mjs server/__tests__/phase10Suggestion.test.mjs server/__tests__/phase10Identity.test.mjs`

5 files, 14 tests passed, 0 failed, 0 skipped. Started 18:43 Europe/Berlin. The projection module still does not load `db.js`, `productIdentifiers.js`, `productDuplicateDetector.js`, `productAi.js`, or `productCore.js`. The Phase 10.1 file still has no `require` call.

## Production

A readonly read after the tests shows 1 PIM product, 26 legacy products, and none of `supplier_offers`, `market_prices`, `vat_overrides`, or `sandbox_offer_revisions`. `server/data/ai-review-queue.json` is absent. The registry still has 85 `PARTIALLY_VERIFIED` and 0 `VERIFIED`. `salesMode.js` still requires `BUZZARD_SALES_ENABLED` to be `1`. `canConnectLive` is still false. Phase 9 stays open.

## Acceptance

Sub-phase 11.2 is met: approved text is copied exactly, and pending and rejected text are not. Sub-phases 11.3 and 11.4 are not done.
