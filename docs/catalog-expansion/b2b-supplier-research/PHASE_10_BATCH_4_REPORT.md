# Phase 10 batch 4 report

Recorded 4 December 2026 (Europe/Berlin). Sub-phase 10.3, second and final batch. Sub-phase 10.4 was not started.

## Collection

`collectSuggestions` in `server/lib/pim/isolatedSuggestionRecords.js` returns one object per supplied product row. The object has `detached: true`, `count: 6`, and `suggestions` in this order:

1. `title_generation`
2. `description_generation`
3. `attribute_extraction`
4. `category_suggestion`
5. `duplicate_detection`
6. `seo_suggestion`

Each record keeps its task, its demonstration result, `requiresApproval: true`, `autoApply: false`, `demo: true`, `accepted: false`, and `label: "demonstration output"`. The list is a new object. It is not written onto the product.

## Missing attributes

`requiredAttributes` names the attributes to check. A name with an explicit value stays in `attributes` with that value. A required name with no explicit value, and a supplied name whose value is empty, is listed in `absentNames` as a string. No value is added. When `requiredAttributes` is omitted, `requiredKnown` is false and `absentNames` stays null unless the row itself has a blank attribute. Price, stock, EAN, GTIN, MPN, brand, and supplier names are not treated as attribute gaps and are not filled.

## Several incoming rows

`duplicate_detection` still calls `decideIdentity` for the product row. When `incomingRows` is supplied, `rows` holds one result per row, in the same order: `outcome`, `matchedProductId`, and `reason`. The five Phase 9 outcomes are unchanged. A similar title stays `unmatched`. An EAN that points at one product and a brand plus MPN that points at another stays `ambiguous`. The same input returns the same `rows`. No product is created or merged.

## Tests

`npx vitest run server/__tests__/phase10Suggestion.test.mjs server/__tests__/phase10Identity.test.mjs server/__tests__/phase10Boundary.test.mjs`

3 files, 9 tests passed, 0 failed, 0 skipped. Started 18:26 Europe/Berlin.

The suggestion module still does not load `db.js`, `productIdentifiers.js`, `productDuplicateDetector.js`, or the review queue. The Phase 10.1 file still has no `require` call. The identity fixtures still return `second_offer` for a shared EAN and `unmatched` for a title or a bare MPN.

## Limits

A suggestion still cannot apply itself. Approval and rejection stay in sub-phase 10.4. This batch does not store the list, does not call a model, and does not open the live catalog.

## Production

The live catalog was only read during the test. Counts stay 1 PIM product and 26 legacy products. `server/data/ai-review-queue.json` was not created. The sales lock was not changed.

Sub-phase 10.3 is complete. Phase 9 is not complete.
