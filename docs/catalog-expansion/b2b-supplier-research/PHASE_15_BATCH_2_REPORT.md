# Phase 15 batch 2 report

Recorded 4 December 2026 (Europe/Berlin). Sub-phase 15.2 only. Batch 2 of 4. Batches 3 and 4 were not started. Batch 5 was not created.

## Behavior

`explainFieldChange` in `server/lib/pim/isolatedSuggestionExplanation.js` takes one Phase 14 single-draft record, one source product, the reviews, and the request. It does not build a draft and it does not implement `explainChange`. A live catalog path is still refused before an explanation is built.

The record must have `detached: true`, `applied: false`, `written: false`, and `published: false`, and `changes` must contain exactly one entry. A list record that carries `index` throws `Invalid change record`. A record `id` that differs from the product throws `Product id conflict`. The field must be `title`, `description`, `category`, `attributes`, or `seo`. `price`, `stock`, `ean`, `gtin`, `mpn`, `brand`, `supplierId`, and `supplierSku` throw `Protected field is not explained: <field>`.

`before` must be the JSON text of the stored source field. Anything else throws `Stored value does not match`. `after` must equal the value `projectApprovedText` returns for exactly one approved review of that field. The comparison does not trim. A pending review, a rejected review, a review for another field, and `duplicate_detection` project no matching text. Zero matches throw `Approved text does not match`. Two different approved values for the field throw `Two approved values: <field>` and return no explanation. A review whose `productId` is set and differs throws `Review product conflict`.

A returned explanation has the product `id`, the field, the `suggestionId`, `before`, `after`, `detached: true`, `applied: false`, `written: false`, and `published: false`. The product, the record, the reviews, and the request stay unchanged. The flags are not written onto the product.

## Files

- `server/lib/pim/isolatedSuggestionExplanation.js`
- `server/__tests__/phase15Explanation.test.mjs`
- `docs/catalog-expansion/b2b-supplier-research/PHASE_15_BATCH_2_REPORT.md`
- `docs/catalog-expansion/b2b-supplier-research/README.md`

Phase 9 through Phase 14 modules were not edited. The Batch 1 boundary still returns `explained: false`, `recordCreated: false`, and `catalogWrite: false`.

## Tests

`npx vitest run server/__tests__/phase10Boundary.test.mjs server/__tests__/phase10Identity.test.mjs server/__tests__/phase10Suggestion.test.mjs server/__tests__/phase10Review.test.mjs server/__tests__/phase11Projection.test.mjs server/__tests__/phase12Preview.test.mjs server/__tests__/phase13Draft.test.mjs server/__tests__/phase14Change.test.mjs server/__tests__/phase15Explanation.test.mjs`

9 files, 36 tests passed, 0 failed, 0 skipped. Started 20:29 Europe/Berlin. Duration 720 ms. The Phase 15 file is 4 of those tests. The other 32 are the Phase 10 through Phase 14 regression.

The title case uses `projectApprovedText`, which returns `{ title: "Brake pad " }` including the trailing space. The explanation is `{ id: "p1", field: "title", suggestionId: "sug-title", before: "Old title", after: "Brake pad " }`. Pending, rejected, description, and duplicate-detection reviews in the same list do not replace that explanation. Alone, each of those throws `Approved text does not match` and leaves the assigned explanation unset. Two approved titles throw `Two approved values: title`. A different `after` throws `Approved text does not match`. A different `before` throws `Stored value does not match`. Each protected field throws and leaves the assigned explanation unset. The separate-process probe still reports no `db.js`, Product Core, product writer, `productAi.js`, Phase 9 offer sandbox, `better-sqlite3`, or `isolatedSuggestionReview.js` in the require cache.

## Production

A readonly read after the tests shows 1 PIM product, 26 legacy products, and none of `supplier_offers`, `market_prices`, `vat_overrides`, or `sandbox_offer_revisions`. `server/data/ai-review-queue.json` is absent. The registry still has 85 `PARTIALLY_VERIFIED` and 0 `VERIFIED`. `salesMode.js` still requires `BUZZARD_SALES_ENABLED` to be `1`. `canConnectLive` is still false. Phase 9 stays open. The 15 gates remain 0 `VERIFIED`, 1 `PARTIALLY VERIFIED`, 6 `BLOCKED BY EXTERNAL DEPENDENCY`, and 8 `NOT VERIFIED`. Libri stays `PENDING HUMAN APPROVAL`.

## Acceptance

Sub-phase 15.2 passes when one approved title explains only `title`, a pending review does not explain it, and a second approved value throws with no explanation returned. The source product is unchanged. Sub-phases 15.3 and 15.4 are not done.

## Status

PR #521 stays open and unmerged. This report was committed as `3cf23db711008404517f9e8407deef1cd7ce52ca`. Only Batch 2 was executed in this step.
