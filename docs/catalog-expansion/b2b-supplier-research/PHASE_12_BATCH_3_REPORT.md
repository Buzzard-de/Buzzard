# Phase 12 batch 3 report

Recorded 4 December 2026 (Europe/Berlin). Sub-phase 12.3 only. Batch 3 of 4. Batch 4 was not started. Batch 5 was not created.

## Composition

`previewApprovedTexts` in `server/lib/pim/isolatedSuggestionPreview.js` takes the caller's review list, one product, and the same request object as Phase 11. It walks the list from first to last. Each review still goes through `projectApprovedText`, so only one permitted field can come from that review. Approved title, description, category, attributes, and SEO overlays are collected. Pending and rejected reviews add nothing. `duplicate_detection` adds nothing. After the whole list is accepted, one new preview is built from `id` and the source text fields, then the collected overlays replace their own fields. The result has `detached: true`, `applied: false`, and `written: false`. A second call with the same inputs returns an equal object. The source product list and the review list do not gain a row.

## Same field

An identical projected value for a field already collected does not throw and does not create a second field. Equality is the JSON text of the projected value, so the stored characters and the Phase 11 key order must match. A different projected value for that field throws `Preview field conflict: <field>` with code `preview_field_conflict`. The throw happens before a preview object is returned, including when an earlier review in the same call targeted another field. The function does not choose either conflicting value. The product and the review objects stay unchanged.

## Files

- `server/lib/pim/isolatedSuggestionPreview.js`
- `server/__tests__/phase12Preview.test.mjs`
- `docs/catalog-expansion/b2b-supplier-research/PHASE_12_BATCH_3_REPORT.md`
- `docs/catalog-expansion/b2b-supplier-research/README.md`

Phase 10 and Phase 11 modules were not edited. `previewApprovedText` still handles one review.

## Tests

`npx vitest run server/__tests__/phase10Boundary.test.mjs server/__tests__/phase10Identity.test.mjs server/__tests__/phase10Suggestion.test.mjs server/__tests__/phase10Review.test.mjs server/__tests__/phase11Projection.test.mjs server/__tests__/phase12Preview.test.mjs`

6 files, 20 tests passed, 0 failed, 0 skipped. Started 19:18 Europe/Berlin. Duration 462 ms.

The separate-process probe from Batch 1 still reports no `db.js`, Product Core, product writer, `productAi.js`, Phase 9 offer sandbox, or `better-sqlite3` in the require cache.

## Production

A readonly read after the tests shows 1 PIM product, 26 legacy products, and none of `supplier_offers`, `market_prices`, `vat_overrides`, or `sandbox_offer_revisions`. `server/data/ai-review-queue.json` is absent. The registry still has 85 `PARTIALLY_VERIFIED` and 0 `VERIFIED`. `salesMode.js` still requires `BUZZARD_SALES_ENABLED` to be `1`. `canConnectLive` is still false. Phase 9 stays open. The 15 gates remain 0 `VERIFIED`, 1 `PARTIALLY VERIFIED`, 6 `BLOCKED BY EXTERNAL DEPENDENCY`, and 8 `NOT VERIFIED`. Libri stays `PENDING HUMAN APPROVAL`.

## Acceptance

Sub-phase 12.3 passes when two different approved titles throw and leave the source array length unchanged, two identical approved titles leave one title, and a repeated call matches the first. Sub-phase 12.4 is not done.

## Status

PR #521 stays open and unmerged. This report was committed as `10fd5bd93703ce8ba0132e06eab9dd562fb20956`. Only Batch 3 was executed in this step.
