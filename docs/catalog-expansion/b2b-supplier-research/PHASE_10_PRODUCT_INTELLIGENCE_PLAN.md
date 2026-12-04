# Phase 10 — Product Intelligence plan

Recorded 3 December 2026 (Europe/Berlin). This is the plan agreed for the next session. Implementation has not started. A sixth sub-phase or a seventh batch needs Süleyman Bey's approval.

The software-completion ledger's phase 10 is Marketplace. That is a different program. This plan is the next phase after Supplier Connections.

## Fixed size

5 sub-phases. 6 batches. Batch 7 is not allowed. A failed batch is corrected inside that same batch.

| Sub-phase | Name | Batches |
| --- | --- | --- |
| 10.1 | Safety boundary | 1 |
| 10.2 | Identity decision | 1 |
| 10.3 | Suggestion records | 2 |
| 10.4 | Review states | 1 |
| 10.5 | Closure | 1 |

## Deliverables

10.1. One isolated module that does not load `server/lib/db.js`, `productIdentifiers.js`, `productDuplicateDetector.js`, or `productAi.enqueueReview`. A test proves that importing it leaves `buzzard.db` unchanged.

10.2. One function that applies the existing Phase 9 precedence to in-memory rows. Outcomes are only `same_product`, `second_offer`, `candidate_review`, `unmatched`, and `ambiguous`. No product insert, no name merge, and no match on MPN alone. This does not build a second matcher.

10.3. The six existing capabilities in `productAiFoundation.js`: title, description, attribute extraction, category suggestion, duplicate detection, and SEO. Each suggestion has `requiresApproval: true`, `autoApply: false`, and `demo: true`. No invented EAN, GTIN, price, or stock. No model call, no orchestrator call, and no file under `server/data`.

10.4. Suggestion records move only through `pending`, `approved`, and `rejected`. Approval records that a person accepted the suggestion text. It does not write `pim_core_products`, price, stock, or `buzzard.db`.

10.5. One regression command and one closure report. No new capability.

## Acceptance

| Sub-phase | Pass condition |
| --- | --- |
| 10.1 | Importing the module creates no sandbox tables. A readonly catalog read stays at 1 PIM product and 26 legacy products. |
| 10.2 | Five fixtures, one per outcome. A shared EAN does not create a second product. A similar title stays `unmatched`. An MPN without a brand stays `unmatched`. |
| 10.3 | All six tasks return the approval flags and `demo: true`. An unknown task fails. A missing EAN stays missing. The test process makes no network call and writes no file under `server/data`. |
| 10.4 | Approve and reject are recorded. Shelf price, stock, and product row count stay unchanged. A second decision does not create a second product. |
| 10.5 | The Phase 10 tests pass in one command. Supplier counts stay 85 `PARTIALLY_VERIFIED` and 0 `VERIFIED`. `canConnectLive` stays false. `BUZZARD_SALES_ENABLED` must be `1` before an order. |

## Reuse and do-not-call

Reuse `AI_CAPABILITIES` and `suggest()` in `productAiFoundation.js`, `validateEan` in `productValidator.js`, `evaluateAttributeQuality` for placeholder checks, and the Phase 9 precedence in `PRODUCT_MATCHING_AND_DUPLICATE_SAFETY.md`.

Do not reuse `productAi.enrichProduct`. It writes `server/data/ai-review-queue.json` and can call the orchestrator. Do not reuse `detectDuplicateCandidates` for a merge. Do not import the quality duplicate flags. They load `productIdentifiers`, which opens `db.js`.

## Still outside this phase

Phase 9 stays open. Libri's field list, TXT versus CSV, and written approval stay pending. Libri remains `PENDING HUMAN APPROVAL`. Kaemingk, SPECK, and BEHNCKE still need field lists and approvals. Secret-store credentials, written fixture acceptance, live-operation authorization, and the decision on supplier contact and accounts stay with Süleyman Bey. None of the 15 Phase 9 gates is `VERIFIED`. A live language model is not required. Demo text stays labeled `demo`.

No supplier socket, no account, no write to `buzzard.db`, and no sales change.

## Completion

Phase 10 is complete only when all five sub-phases meet the criteria inside 6 batches, no sixth sub-phase was added, the live catalog and the sales lock are unchanged, the supplier counts are unchanged, and no suggestion can apply itself. If a check fails, work stops for a decision. This phase is not a supplier connection and not Marketplace.
