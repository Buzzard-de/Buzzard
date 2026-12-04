# Phase 13 batch 3 report

Recorded 4 December 2026 (Europe/Berlin). Sub-phase 13.3 only. Batch 3 of 4. Batch 4 was not started. Batch 5 was not created.

## List copy

`draftIntoCopy` in `server/lib/pim/isolatedSuggestionDraft.js` takes the caller’s product array, one Phase 12 preview, one source product, and the request. It calls `draftFromPreview` first. A live catalog path, an invalid preview, a bad source product, or a preview `id` that differs from the product `id` throws before an array is returned.

When the draft exists, the function looks for that product `id` in the caller’s array. One match produces a new array of the same length. The matching index is the new draft. Every other entry is the original object, in the same order. The caller’s array is not assigned into and does not gain a row. No match throws `Draft id is missing`. Two matches throw `Draft id is ambiguous`. A value that is not an array throws `Invalid source list`. A second call with the same inputs returns an equal array. The draft flags stay `detached: true`, `applied: false`, `written: false`, and `published: false` on the draft result. Those flags are not written onto the product row.

## Files

- `server/lib/pim/isolatedSuggestionDraft.js`
- `server/__tests__/phase13Draft.test.mjs`
- `docs/catalog-expansion/b2b-supplier-research/PHASE_13_BATCH_3_REPORT.md`
- `docs/catalog-expansion/b2b-supplier-research/README.md`

Phase 10, Phase 11, and Phase 12 modules were not edited. `draftFromPreview` still deep-copies one product.

## Tests

`npx vitest run server/__tests__/phase10Boundary.test.mjs server/__tests__/phase10Identity.test.mjs server/__tests__/phase10Suggestion.test.mjs server/__tests__/phase10Review.test.mjs server/__tests__/phase11Projection.test.mjs server/__tests__/phase12Preview.test.mjs server/__tests__/phase13Draft.test.mjs`

7 files, 26 tests passed, 0 failed, 0 skipped. Started 19:39 Europe/Berlin. Duration 697 ms.

The separate-process probe from Batch 1 still reports no `db.js`, Product Core, product writer, `productAi.js`, Phase 9 offer sandbox, or `better-sqlite3` in the require cache.

## Production

A readonly read after the tests shows 1 PIM product, 26 legacy products, and none of `supplier_offers`, `market_prices`, `vat_overrides`, or `sandbox_offer_revisions`. `server/data/ai-review-queue.json` is absent. The registry still has 85 `PARTIALLY_VERIFIED` and 0 `VERIFIED`. `salesMode.js` still requires `BUZZARD_SALES_ENABLED` to be `1`. `canConnectLive` is still false. Phase 9 stays open. The 15 gates remain 0 `VERIFIED`, 1 `PARTIALLY VERIFIED`, 6 `BLOCKED BY EXTERNAL DEPENDENCY`, and 8 `NOT VERIFIED`. Libri stays `PENDING HUMAN APPROVAL`.

## Acceptance

Sub-phase 13.3 passes when the returned array has the same length as the source, the matching row is a new object, the caller’s array is unchanged, a missing `id` throws with no array returned, and a repeated call matches the first. Sub-phase 13.4 is not done.

## Status

PR #521 stays open and unmerged. This report was committed as `e30af6166bd73c3cae7ac5de4bcb803b208a815d`. Only Batch 3 was executed in this step.
