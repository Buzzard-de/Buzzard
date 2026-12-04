# Phase 14 — proposed plan

Recorded 4 December 2026 (Europe/Berlin). This is a proposal. Implementation has not started. No batch has been opened. A fifth sub-phase or a fifth batch needs Süleyman Bey's approval.

## What was checked

This branch's Phase 10 is product intelligence, closed in `PHASE_10_FINAL_AUDIT.md`. Phase 11 is disposable text projection, closed in `PHASE_11_FINAL_AUDIT.md`. Phase 12 is the in-memory preview, closed in `PHASE_12_FINAL_AUDIT.md`. Phase 13 is the in-memory draft, closed in `PHASE_13_FINAL_AUDIT.md` at `47fe889b3232cad063b3ab0281adace810acf5d2`. PR #521 stays open.

The software-completion ledger uses a different numbering. Its phase 14 is "AI specialists" in `docs/software-completion/BUZZARD_PHASE_1_21_MASTER_STATUS.md`, audited on commit `9b86c1b7` and PR #509, not on this branch. This proposal does not adopt that ledger. This branch has no `server/lib/platform/phase14` module.

No file under `docs/catalog-expansion/b2b-supplier-research/` defined a Phase 14 before this document. Phases 9 through 13 are not reopened.

## Why this is the next step

Phase 13 can build a draft and place it in a new array. It does not say which text fields changed. Publication would call `publishProduct` in `server/lib/pim/productCatalogPublish.js` or `createProduct` in `server/lib/pim/productCore.js`. Both write a catalog. An approval screen is a later interface. A live model is not free and is not required. Supplier connection remains Phase 9 and stays blocked.

The next bounded step is a change record: the exact text fields that differ between the source product and the Phase 13 draft. The record stays in memory. `published` stays false. The live catalog is not written.

## Current code this proposal uses

| Module | What it does now |
| --- | --- |
| `server/lib/pim/isolatedSuggestionDraft.js` | Refuses a live catalog path. `draftFromPreview` deep-copies one product and overlays preview text. `draftIntoCopy` returns a new array of the same length. `applied`, `written`, and `published` stay false. |
| `server/lib/pim/isolatedSuggestionPreview.js` | Composes approved text onto a text-only preview. |
| `server/lib/pim/isolatedSuggestionProjection.js` | Copies approved suggestion text. `applied` stays false. |
| `server/lib/pim/isolatedSuggestionReview.js` | `pending`, `approved`, and `rejected`. |
| `server/lib/pim/isolatedSuggestionRecords.js` | Six demonstration suggestions. `autoApply` is false. |
| `server/lib/pim/isolatedProductIntelligence.js` | Loads no other module. Names the six tasks. |

`publishProduct`, `createProduct`, the staging and import writers, `server/lib/db.js`, and the Phase 9 offer sandbox are out of this phase. Order, inventory, pricing, and marketplace modules are out of this phase.

## Fixed size

4 sub-phases. 4 batches. One batch per sub-phase. Batch 5 is not allowed. A failed batch is corrected inside that same batch.

| Sub-phase | Name | Batches |
| --- | --- | --- |
| 14.1 | Change boundary | 1 |
| 14.2 | Single draft diff | 1 |
| 14.3 | List diff | 1 |
| 14.4 | Closure | 1 |

Total maximum: 4 batches.

## Deliverables

14.1. One new isolated module, proposed as `server/lib/pim/isolatedSuggestionChange.js`. It may load `isolatedSuggestionDraft.js` and, through that file, the preview, the projection, and the Phase 10 boundary. It must not load `server/lib/db.js`, `productCore.js`, `productCatalogPublish.js`, `productStagingService.js`, `importPipeline.js`, `pimCatalog.js`, `productCatalogPim.js`, `productStore.js`, `productIdentifiers.js`, `productDuplicateDetector.js`, `productAi.js`, or the Phase 9 offer sandbox. A call that names `server/data/buzzard.db`, a file name `buzzard.db`, or `liveCatalog: true` is refused by the existing draft boundary. The module writes no file and opens no database, including `:memory:`. It does not compare fields in this batch.

14.2. One function, proposed as `describeDraftChange(draftResult, product, request)`. It does not read reviews and it does not build a new draft. It requires a Phase 13 result whose `detached` is true and whose `applied`, `written`, and `published` are false. Any other result throws and returns no record. The product `id` must equal `draftResult.draft.id`. The function compares only `title`, `description`, `category`, `attributes`, and `seo`. A field is listed only when the stored JSON text differs. The listed `before` and `after` values are the stored values, not rewritten text. Price, stock, EAN, GTIN, MPN, brand, and supplier identifiers must stay equal to the source. If one of those fields differs, the function throws and returns no record. The source product and the draft stay unchanged. The result has `detached: true`, `applied: false`, `written: false`, and `published: false`.

14.3. One function, proposed as `describeListChange(sourceList, draftList, request)`. The two arrays must have the same length and the same ids in the same order. Exactly one index may have a text difference. That difference uses the same field rules as 14.2. Zero text differences return an empty change list. Two indexes with text differences throw and return no record. A commercial-field difference throws and returns no record. A length mismatch, a missing id, or a reordered id throws and returns no record. Neither array is mutated. A second call with the same inputs returns an equal result. A live catalog path is refused. No catalog row is written.

14.4. One regression command and one closure report. No new capability in that batch.

## Acceptance

| Sub-phase | Pass condition |
| --- | --- |
| 14.1 | Importing the module does not create sandbox tables and does not create `server/data/ai-review-queue.json`. A live-catalog path is refused. The require cache does not contain `db.js`, Product Core, the publish or staging writers, `productAi.js`, or the Phase 9 offer sandbox. |
| 14.2 | An approved title change lists only `title`, with the source text as `before` and the draft text as `after`. An unchanged description is absent from the list. A draft whose price differs throws and returns no record. The source product is unchanged. |
| 14.3 | A list copy with one changed title reports that one index. The source array length is unchanged. Two changed rows throw and return no record. Repeating the call is deterministic. Readonly `buzzard.db` stays at 1 PIM product and 26 legacy products. |
| 14.4 | The Phase 10, Phase 11, Phase 12, Phase 13, and Phase 14 tests pass together. Supplier counts stay 85 `PARTIALLY_VERIFIED` and 0 `VERIFIED`. `canConnectLive` stays false. `BUZZARD_SALES_ENABLED` must be `1` before an order. |

## Tests

14.1 and 14.2 share `server/__tests__/phase14Change.test.mjs` and a small probe on the pattern of `phase13DraftProbe.cjs`. 14.3 extends that file. 14.4 runs:

`npx vitest run server/__tests__/phase10Boundary.test.mjs server/__tests__/phase10Identity.test.mjs server/__tests__/phase10Suggestion.test.mjs server/__tests__/phase10Review.test.mjs server/__tests__/phase11Projection.test.mjs server/__tests__/phase12Preview.test.mjs server/__tests__/phase13Draft.test.mjs server/__tests__/phase14Change.test.mjs`

The catalog check stays readonly. `server/__tests__/part6Foundation.test.mjs` stays unrun because it writes the shared catalog.

## Dependencies that stay open

Phase 14 depends on the Phase 13 result: `detached`, `applied: false`, `written: false`, `published: false`, and `draft`. It does not reopen Phase 10, Phase 11, Phase 12, or Phase 13. Those modules are called, not edited.

Phase 9 stays open. These are not Phase 14 work:

- Libri's field list, TXT versus CSV, and written approval. Libri stays `PENDING HUMAN APPROVAL`.
- Field lists and approvals for Kaemingk, SPECK, and BEHNCKE.
- Secret-store credentials, written fixture acceptance, and live-operation authorization.
- Süleyman Bey's decision on supplier contact and accounts.
- The 15 Phase 9 gates. Zero are `VERIFIED`.
- The VAT, country, purchase-price, and dry-run write blockers in `PHASE_9_REMAINING_BLOCKERS.md`.

No supplier credential is required for this proposal. No paid API and no paid model are required. There is no approval screen and no publication in this phase.

## Risks

Comparing text with a rewritten or trimmed value would hide a real change. Equality is the JSON text of the stored field, the same rule Phase 12 uses for a conflicting value.

A change record that copied price into `before` and `after` would look like a commercial edit. Commercial fields are checked and then omitted. A difference there is a refusal, not a listed change.

Listing every row in a deep-copied list as changed would be a false result. The list function matches ids in order and lists only text fields whose stored values differ.

## Untouched

Do not modify `server/data/buzzard.db`, Product Core, `productCatalogPublish.js`, `productStagingService.js`, `importPipeline.js`, `pimCatalog.js`, `productCatalogPim.js`, `productStore.js`, the production import pipelines, checkout, tax, payment, orders, inventory, pricing, marketplace, `salesMode.js`, or the supplier registry. Do not modify the Phase 10, Phase 11, Phase 12, or Phase 13 modules. Do not connect a supplier. Do not enable sales. Do not merge or deploy PR #521. Do not start the ledger's AI specialists work. Do not add an approval screen, a live model, a publication, or a database write.

## Completion

Phase 14 is complete only when all four sub-phases meet the table inside 4 batches, no fifth sub-phase was added, the live catalog and the sales lock are unchanged, the supplier counts are unchanged, and a change record still cannot write or publish the catalog. If a check fails, work stops for a decision.

## Status

No implementation was started. Batch 1 has not been opened.
