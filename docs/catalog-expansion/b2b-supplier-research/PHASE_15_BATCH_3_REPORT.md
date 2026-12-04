# Phase 15 batch 3 report

Recorded 4 December 2026 (Europe/Berlin). Sub-phase 15.3 only. Batch 3 of 4. Batch 4 was not started. Batch 5 was not created.

## Behavior

`explainChange` in `server/lib/pim/isolatedSuggestionExplanation.js` takes one Phase 14 record, one source product, the reviews, and the request. It does not compare a product array. Each listed text field is checked with `explainFieldChange`. A live catalog path is still refused before an explanation is built.

Every entry in `changes` must match one approved review for that field. `before` is the stored source value. `after` is the value `projectApprovedText` returns. A pending review, a rejected review, and `duplicate_detection` do not explain a field. Two approved values for one field throw `Two approved values: <field>` and return no explanation. A listed field with no matching approval throws `Approved text does not match`. An approved value that differs from the source and is absent from the record throws `Approved text is missing from the record`. An approved value that equals the source is not required. A protected field name throws `Protected field is not explained: <field>`. No partial explanation is returned.

A `null` record returns `null` only when no approved text differs from the source. A `null` record with an approved difference throws `Approved text is missing from the record`.

A Phase 14 list record is accepted when `id` equals the product `id` and `index` is a non-negative integer. The explanation copies that `id` and `index`. A different `id` throws `Product id conflict`. A review whose `productId` differs throws `Review product conflict`.

A returned explanation has `detached: true`, `applied: false`, `written: false`, `published: false`, the product `id`, and `fields`. Each field entry has `field`, `suggestionId`, `before`, and `after`. The product, the record, the reviews, and the request stay unchanged. A second call returns an equal explanation.

## Files

- `server/lib/pim/isolatedSuggestionExplanation.js`
- `server/__tests__/phase15Explanation.test.mjs`
- `docs/catalog-expansion/b2b-supplier-research/PHASE_15_BATCH_3_REPORT.md`
- `docs/catalog-expansion/b2b-supplier-research/README.md`

Phase 9 through Phase 14 modules were not edited. `explainFieldChange` still explains one field and still rejects a list record.

## Tests

`npx vitest run server/__tests__/phase10Boundary.test.mjs server/__tests__/phase10Identity.test.mjs server/__tests__/phase10Suggestion.test.mjs server/__tests__/phase10Review.test.mjs server/__tests__/phase11Projection.test.mjs server/__tests__/phase12Preview.test.mjs server/__tests__/phase13Draft.test.mjs server/__tests__/phase14Change.test.mjs server/__tests__/phase15Explanation.test.mjs`

9 files, 38 tests passed, 0 failed, 0 skipped. Started 20:37 Europe/Berlin. Duration 746 ms. The Phase 15 file is 6 of those tests. The other 32 are the Phase 10 through Phase 14 regression.

The success case lists `title` as `sug-title` with `after` `Brake pad `, including the trailing space, and `description` as `sug-description` with `after` `A brake pad`. Both `after` values equal `projectApprovedText`. An approved category that equals the source is not required. Omitting the approved description throws `Approved text is missing from the record` and leaves the assigned explanation unset. Pending and rejected title reviews throw `Approved text does not match`. Two approved titles throw `Two approved values: title`. A `null` record with no approved difference returns `null`. A `null` record with the title and description reviews throws. A list record with `id` `p1` and `index` `1` keeps both. A different list `id` throws `Product id conflict`. A price entry throws `Protected field is not explained: price`. The separate-process probe still reports no `db.js`, Product Core, product writer, `productAi.js`, Phase 9 offer sandbox, `better-sqlite3`, or `isolatedSuggestionReview.js` in the require cache.

## Production

A readonly read after the tests shows 1 PIM product, 26 legacy products, and none of `supplier_offers`, `market_prices`, `vat_overrides`, or `sandbox_offer_revisions`. `server/data/ai-review-queue.json` is absent. The registry still has 85 `PARTIALLY_VERIFIED` and 0 `VERIFIED`. `salesMode.js` still requires `BUZZARD_SALES_ENABLED` to be `1`. `canConnectLive` is still false. Phase 9 stays open. The 15 gates remain 0 `VERIFIED`, 1 `PARTIALLY VERIFIED`, 6 `BLOCKED BY EXTERNAL DEPENDENCY`, and 8 `NOT VERIFIED`. Libri stays `PENDING HUMAN APPROVAL`.

## Acceptance

Sub-phase 15.3 passes when a title and description record names both suggestion ids, an omitted approved description throws with no explanation returned, a `null` record with no approved difference returns `null`, and a list record keeps its `id` and `index`. Sub-phase 15.4 is not done.

## Status

PR #521 stays open and unmerged. This report was committed as `6bece1098c97aa613e174e43e8e41991d6b11864`. Only Batch 3 was executed in this step.
