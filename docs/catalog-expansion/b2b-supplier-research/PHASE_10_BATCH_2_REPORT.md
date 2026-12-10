# Phase 10 batch 2 report

Recorded 4 December 2026 (Europe/Berlin). Sub-phase 10.2 only. Batch 2 of 6. Sub-phase 10.3 was not started.

## Precedence

The function `decideIdentity` in `server/lib/pim/isolatedIdentityDecision.js` follows the Phase 9 order. It reads the rows it is given. It does not create a second matcher and it does not write a product.

| Step | Evidence | Outcome |
| --- | --- | --- |
| 1 | Same supplier and same supplier SKU, and no other identifier points at a different product | `same_product` |
| 2 | A valid EAN or GTIN matches exactly one product, and this supplier SKU is not already that offer | `second_offer` |
| 3 | Brand and MPN together match exactly one product, and no stronger identifier disagrees | `candidate_review` |
| 4 | More than one product shares the code, or EAN and brand-plus-MPN point at different products, or the stored offer points at a different product | `ambiguous` |
| 5 | Similar title, MPN without a brand, a brand-plus-MPN pair with no product, or no identifier | `unmatched` |

A valid code is one `validateEan` accepts. An invalid or blank code is not used and is not replaced. A different title on a shared EAN stays `second_offer`. It is not a merge and it is not a new product.

## Tests

`npx vitest run server/__tests__/phase10Identity.test.mjs server/__tests__/phase10Boundary.test.mjs`

The identity file does not mention `db.js`, `productIdentifiers.js`, `productDuplicateDetector.js`, or `enqueueReview`. A separate process that loads it does not put those modules in the require cache. The Phase 10.1 file still has no `require` call.

The five fixtures return `same_product`, `second_offer`, `candidate_review`, `unmatched`, and `ambiguous`. The product list length stays 2 except in the ambiguous fixture, which starts with a third row supplied by the test. No call adds a row. Input objects compare equal before and after. A second call returns the same result. A missing EAN is still absent on the input.

## Unresolved

Brand and MPN are compared after trim, as exact text. A person still has to accept a `candidate_review`. This function does not store that acceptance. It does not read `buzzard.db`.

## Production

The live catalog was only read during the test. Counts stay 1 PIM product and 26 legacy products. `server/data/ai-review-queue.json` was not created. The sales lock was not changed.

Phase 9 is not complete. Four batches remain in the six-batch limit.
