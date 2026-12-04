# Phase 13 batch 2 report

Recorded 4 December 2026 (Europe/Berlin). Sub-phase 13.2 only. Batch 2 of 4. Batches 3 and 4 were not started. Batch 5 was not created.

## Behavior

`draftFromPreview` in `server/lib/pim/isolatedSuggestionDraft.js` takes one Phase 12 preview result, one source product, and the same request object as the preview boundary. It does not read reviews and it does not compose fields again. A live catalog path is still refused before a draft is built.

The preview must have `detached: true`, `applied: false`, `written: false`, and a plain `preview` object. Anything else throws `Invalid preview` and returns no draft. A source that is not a plain object throws `Invalid source product`. A preview `id` that is present and differs from the product `id` throws `Preview id conflict`.

The draft is a deep copy of the source product. It then replaces only `title`, `description`, `category`, `attributes`, and `seo` when those keys are present on the preview. Price, stock, EAN, GTIN, MPN, brand, supplier identifiers, and every other source field stay equal to the source copy. A price or EAN placed on the preview object is not copied. The product `id` stays the source `id`. Nested objects and arrays on the draft are new objects. The result has `detached: true`, `applied: false`, `written: false`, and `published: false`. The source product and the preview stay unchanged. The draft is not inserted into a list.

## Files

- `server/lib/pim/isolatedSuggestionDraft.js`
- `server/__tests__/phase13Draft.test.mjs`
- `docs/catalog-expansion/b2b-supplier-research/PHASE_13_BATCH_2_REPORT.md`
- `docs/catalog-expansion/b2b-supplier-research/README.md`

Phase 10, Phase 11, and Phase 12 modules were not edited. The Batch 1 boundary function still returns `textCopied: false` and `draftWritten: false`.

## Tests

`npx vitest run server/__tests__/phase10Boundary.test.mjs server/__tests__/phase10Identity.test.mjs server/__tests__/phase10Suggestion.test.mjs server/__tests__/phase10Review.test.mjs server/__tests__/phase11Projection.test.mjs server/__tests__/phase12Preview.test.mjs server/__tests__/phase13Draft.test.mjs`

7 files, 24 tests passed, 0 failed, 0 skipped. Started 19:31 Europe/Berlin. Duration 644 ms.

The draft in the test is built from `previewApprovedText`, so the Phase 12 approval and conflict rules have already run. Changing a nested source field after the call leaves the draft unchanged. Assigning into the frozen draft throws and leaves the source unchanged. The separate-process probe from Batch 1 still reports no `db.js`, Product Core, product writer, `productAi.js`, Phase 9 offer sandbox, or `better-sqlite3` in the require cache.

## Production

A readonly read after the tests shows 1 PIM product, 26 legacy products, and none of `supplier_offers`, `market_prices`, `vat_overrides`, or `sandbox_offer_revisions`. `server/data/ai-review-queue.json` is absent. The registry still has 85 `PARTIALLY_VERIFIED` and 0 `VERIFIED`. `salesMode.js` still requires `BUZZARD_SALES_ENABLED` to be `1`. `canConnectLive` is still false. Phase 9 stays open. The 15 gates remain 0 `VERIFIED`, 1 `PARTIALLY VERIFIED`, 6 `BLOCKED BY EXTERNAL DEPENDENCY`, and 8 `NOT VERIFIED`. Libri stays `PENDING HUMAN APPROVAL`.

## Acceptance

Sub-phase 13.2 passes when an approved title changes only the title on the draft, the draft price and stock equal the source, a missing EAN stays missing, and an invalid preview throws with no draft returned. Sub-phases 13.3 and 13.4 are not done.

## Status

PR #521 stays open and unmerged. This report was committed as `4c938c162de602e6582e653fe6fe62b5157d35dd`. Only Batch 2 was executed in this step.
