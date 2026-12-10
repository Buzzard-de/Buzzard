# Phase 11 — proposed plan

Recorded 4 December 2026 (Europe/Berlin). This is a proposal. Implementation has not started. No batch has been opened. A fifth sub-phase or a fifth batch needs Süleyman Bey's approval.

## What was checked

This branch's Phase 10 is product intelligence, closed in `PHASE_10_FINAL_AUDIT.md` at `0073f154e3255cd92dfd1e1e114575cf2a8f158e`. PR #521 stays open.

The software-completion ledger uses a different numbering. Its phase 11 is "PIM source of truth" in `docs/software-completion/BUZZARD_PHASE_1_21_MASTER_STATUS.md`, audited on commit `9b86c1b7` and PR #509, not on this branch. This branch has no `server/lib/platform/phase11` module. The ledger's phase 10 is Marketplace. `PHASE_10_PRODUCT_INTELLIGENCE_PLAN.md` already treats that ledger as a different program. This proposal does not adopt it.

No file under `docs/catalog-expansion/b2b-supplier-research/` defines a Phase 11. The next bounded step is taken from the Phase 10 handoff: work that does not open a supplier socket, does not create an account, and does not write `server/data/buzzard.db`.

## Current code this proposal uses

Phase 10 already returns detached suggestion records and review states.

| Module | What it does now |
| --- | --- |
| `server/lib/pim/isolatedProductIntelligence.js` | Loads no other module. Names the six tasks. |
| `server/lib/pim/isolatedIdentityDecision.js` | Returns one of five identity outcomes for in-memory rows. |
| `server/lib/pim/isolatedSuggestionRecords.js` | Builds and collects six demonstration suggestions. `autoApply` is false. |
| `server/lib/pim/isolatedSuggestionReview.js` | Moves a suggestion through `pending`, `approved`, and `rejected`. `applied` stays false. |

`approved` means a supplied person accepted the suggestion text. Nothing in those modules writes a product.

Several older modules can insert a product, and they are out of this phase: `server/lib/pim/productCore.js`, `server/lib/pimCatalog.js`, `server/lib/productCatalogPim.js`, `server/lib/productStore.js`, `server/lib/catalogSeo.js`, `server/lib/advancedSearch.js`, `server/lib/catalogProductSync.js`, and the insert paths in `server/lib/db.js`. Unifying them is ledger task T-3.1. It is not Phase 11.

## Fixed size

4 sub-phases. 4 batches. One batch per sub-phase. Batch 5 is not allowed. A failed batch is corrected inside that same batch.

| Sub-phase | Name | Batches |
| --- | --- | --- |
| 11.1 | Projection boundary | 1 |
| 11.2 | Approved text copy | 1 |
| 11.3 | No catalog write | 1 |
| 11.4 | Closure | 1 |

Total maximum: 4 batches.

## Deliverables

11.1. One new isolated module, proposed as `server/lib/pim/isolatedSuggestionProjection.js`. It may load the Phase 10 boundary, suggestion, and review modules. It must not load `server/lib/db.js`, `productIdentifiers.js`, `productDuplicateDetector.js`, or `productAi.enqueueReview`. A call that names `server/data/buzzard.db`, or sets a live-catalog flag, is refused. The module writes no file.

11.2. One function that takes a review record and a product row, both already in memory. It returns a new object. It does not change the inputs. `approved` copies only demonstration text that the suggestion already holds: title, description, category, supplied attribute values, and SEO text. `pending` and `rejected` copy none of those fields. Absent attribute names stay absent. Price, stock, EAN, GTIN, MPN, brand, and supplier identifiers are never copied and never invented.

11.3. The returned object is marked as not applied to a catalog. The supplied product list does not gain a row. A second call with the same inputs returns the same result. A pending or rejected review cannot change a copy that an earlier approved call already returned to the caller, because the function never writes back into the caller's list. The live catalog stays at 1 PIM product and 26 legacy products.

11.4. One regression command and one closure report. No new capability in that batch.

## Acceptance

| Sub-phase | Pass condition |
| --- | --- |
| 11.1 | Importing the module does not create sandbox tables and does not create `server/data/ai-review-queue.json`. A live-catalog path is refused. |
| 11.2 | An approved title changes only the title on the returned copy. A pending review and a rejected review leave those text fields unchanged. A missing EAN stays missing. Price and stock on the source row stay unchanged. |
| 11.3 | The returned copy says it was not written to a catalog. The source array length is unchanged. Repeating the call is deterministic. Readonly `buzzard.db` stays at 1 PIM product and 26 legacy products. |
| 11.4 | The Phase 10 command plus the Phase 11 tests pass together. Supplier counts stay 85 `PARTIALLY_VERIFIED` and 0 `VERIFIED`. `canConnectLive` stays false. `BUZZARD_SALES_ENABLED` must be `1` before an order. |

## Tests

11.1 and 11.2 share `server/__tests__/phase11Projection.test.mjs` and a small probe on the pattern of `phase10ReviewProbe.cjs`. 11.3 extends that file. 11.4 runs:

`npx vitest run server/__tests__/phase10Boundary.test.mjs server/__tests__/phase10Identity.test.mjs server/__tests__/phase10Suggestion.test.mjs server/__tests__/phase10Review.test.mjs server/__tests__/phase11Projection.test.mjs`

The catalog check stays readonly. `server/__tests__/part6Foundation.test.mjs` stays unrun because it writes the shared catalog.

## Dependencies that stay open

Phase 11 depends on the Phase 10 review record: `state`, the frozen suggestion text, `suggestionId`, `decidedBy`, `decidedAt`, and `applied: false`. It does not reopen Phase 10.

Phase 9 stays open. These are not Phase 11 work:

- Libri's field list, TXT versus CSV, and written approval. Libri stays `PENDING HUMAN APPROVAL`.
- Field lists and approvals for Kaemingk, SPECK, and BEHNCKE.
- Secret-store credentials, written fixture acceptance, and live-operation authorization.
- Süleyman Bey's decision on supplier contact and accounts.
- The 15 Phase 9 gates. Zero are `VERIFIED`.
- The VAT, country, purchase-price, and dry-run write blockers in `PHASE_9_REMAINING_BLOCKERS.md`.

No supplier credential is required for this proposal. No paid API and no paid model are required.

## Untouched

Do not modify `server/data/buzzard.db`, Product Core, `pimCatalog.js`, `productCatalogPim.js`, `productStore.js`, the production import pipelines, checkout, tax, payment, `salesMode.js`, or the supplier registry. Do not connect a supplier. Do not enable sales. Do not merge or deploy PR #521. Do not start the ledger's PIM source-of-truth work or Marketplace.

## Completion

Phase 11 is complete only when all four sub-phases meet the table inside 4 batches, no fifth sub-phase was added, the live catalog and the sales lock are unchanged, the supplier counts are unchanged, and a projection still cannot write the catalog. If a check fails, work stops for a decision.

## Status

No implementation was started. Batch 1 has not been opened.
