# Phase 15 — proposed plan

Recorded 4 December 2026 (Europe/Berlin). This is a proposal. Implementation has not started. No batch has been opened. A fifth sub-phase or a fifth batch needs Süleyman Bey's approval.

## What was checked

This branch's Phase 10 is product intelligence, closed in `PHASE_10_FINAL_AUDIT.md`. Phase 11 is disposable text projection, closed in `PHASE_11_FINAL_AUDIT.md`. Phase 12 is the in-memory preview, closed in `PHASE_12_FINAL_AUDIT.md`. Phase 13 is the in-memory draft, closed in `PHASE_13_FINAL_AUDIT.md`. Phase 14 is the in-memory change record, closed in `PHASE_14_FINAL_AUDIT.md` at `b01422f3f9f264d801ced052f99ed6b54d1100f9`. PR #521 stays open.

The chain on this branch is `isolatedProductIntelligence.js`, `isolatedIdentityDecision.js`, `isolatedSuggestionRecords.js`, `isolatedSuggestionReview.js`, `isolatedSuggestionProjection.js`, `isolatedSuggestionPreview.js`, `isolatedSuggestionDraft.js`, and `isolatedSuggestionChange.js`. A suggestion is demonstration text. A review records `pending`, `approved`, or `rejected`. Projection copies approved text and leaves `applied` false. Preview composes that text. Draft overlays it on a product copy. The change record lists stored text that differs. `published` stays false.

The software-completion ledger uses a different numbering. Its phase 15 is "Storefront" in `docs/software-completion/BUZZARD_PHASE_1_21_MASTER_STATUS.md`, audited on commit `9b86c1b7` and PR #509, not on this branch. This proposal does not adopt that ledger. This branch has no `server/lib/platform/phase15` module.

No file under `docs/catalog-expansion/b2b-supplier-research/` defined a Phase 15 before this document. Phases 9 through 14 are not reopened.

## Why this is the next step

Phase 14 can say that `title` changed from one stored string to another. It does not say which approved suggestion supplied the new string. `describeDraftChange` accepts any Phase 13-shaped result. A caller can build that result without a review. The record then lists text that nobody approved.

Publication would call `publishProduct` in `server/lib/pim/productCatalogPublish.js` or `createProduct` in `server/lib/pim/productCore.js`. Both write a catalog. An approval screen is not present in this chain. Adding one would display a record that is still unchecked. A live model is not free and is not required. Supplier connection remains Phase 9 and stays blocked. `ONBOARDING_ROADMAP.md` still waits on a person's Libri decision. That decision does not choose the next product-intelligence function.

The next bounded step is an explanation: each listed `after` value must be the exact text of one approved review, and each `before` value must be the stored source field. The explanation stays in memory. `applied`, `written`, and `published` stay false. The live catalog is not written.

Applying the record onto another product copy is not the next step. Phase 13 already builds that copy from the preview. The missing piece is the evidence link, not a second copy.

## Current code this proposal uses

| Module | What it does now |
| --- | --- |
| `server/lib/pim/isolatedSuggestionChange.js` | Refuses a live catalog path. `describeDraftChange` lists stored text for one draft. `describeListChange` reports one changed row. Protected fields throw. |
| `server/lib/pim/isolatedSuggestionDraft.js` | Builds the detached draft that Phase 14 compares. |
| `server/lib/pim/isolatedSuggestionPreview.js` | Composes approved text onto a text-only preview. |
| `server/lib/pim/isolatedSuggestionProjection.js` | `projectApprovedText` copies one approved review. `applied` stays false. Pending and rejected reviews copy nothing. |
| `server/lib/pim/isolatedSuggestionReview.js` | `pending`, `approved`, and `rejected`. Approval does not change a product. |
| `server/lib/pim/isolatedProductIntelligence.js` | Loads no other module. Names the six tasks. |

`publishProduct`, `createProduct`, the staging and import writers, `server/lib/db.js`, and the Phase 9 offer sandbox are out of this phase. Order, inventory, pricing, and marketplace modules are out of this phase.

## Fixed size

4 sub-phases. 4 batches. One batch per sub-phase. Batch 5 is not allowed. A failed batch is corrected inside that same batch.

| Sub-phase | Name | Batches |
| --- | --- | --- |
| 15.1 | Explanation boundary | 1 |
| 15.2 | One field | 1 |
| 15.3 | Full record | 1 |
| 15.4 | Closure | 1 |

Total maximum: 4 batches.

## Deliverables

15.1. One new isolated module, proposed as `server/lib/pim/isolatedSuggestionExplanation.js`. It may load `isolatedSuggestionChange.js` and, through that file, the draft, the preview, the projection, and the Phase 10 boundary. It must not load `server/lib/db.js`, `productCore.js`, `productCatalogPublish.js`, `productStagingService.js`, `importPipeline.js`, `pimCatalog.js`, `productCatalogPim.js`, `productStore.js`, `productIdentifiers.js`, `productDuplicateDetector.js`, `productAi.js`, or the Phase 9 offer sandbox. A call that names `server/data/buzzard.db`, a file name `buzzard.db`, or `liveCatalog: true` is refused by the existing change boundary. The module writes no file and opens no database, including `:memory:`. It does not read a review and it does not explain a field in this batch.

15.2. One function, proposed as `explainFieldChange(record, product, reviews, request)`. It does not build a draft and it does not create a change record. It requires a Phase 14 single-draft record whose `detached` is true, whose `applied`, `written`, and `published` are false, and whose `changes` array has length 1. Any other record throws and returns no explanation. The one field must be `title`, `description`, `category`, `attributes`, or `seo`. `before` must be the stored source value, compared as JSON text. `after` must equal `projectApprovedText` for exactly one approved review of that field. The comparison is the stored value, not trimmed text. A pending or rejected review does not explain the field. `duplicate_detection` projects no text and does not explain the field. A review whose `productId` is set and differs from the product throws. Zero matching approvals throw. Two approved values for that field throw. A protected field name in `changes` throws. The product, the record, and the reviews stay unchanged. The result has `detached: true`, `applied: false`, `written: false`, `published: false`, the product `id`, the field, the `suggestionId`, `before`, and `after`.

15.3. One function, proposed as `explainChange(record, product, reviews, request)`. It uses the same field rules as 15.2 for every entry in `changes`. A record with two or more text fields is explained only when every field matches one approved review. A listed field that does not match throws, and no partial explanation is returned. An approved review for this product whose projected text differs from the source must appear in the record. If it is missing, the function throws and returns no explanation. An approved value that equals the source is not a change and is not required in the record. `duplicate_detection` stays outside the text list. A `null` record returns `null` only when no approved text differs from the source. A `null` record with an approved text difference throws. A Phase 14 list record is accepted only when its `id` equals the product `id` and its `index` is a non-negative integer. The explanation copies that `id` and `index`. It does not compare a product array. The inputs stay unchanged. A second call with the same inputs returns an equal result. The result has `detached: true`, `applied: false`, `written: false`, and `published: false`.

15.4. One regression command and one closure report. No new capability in that batch.

## Acceptance

| Sub-phase | Pass condition |
| --- | --- |
| 15.1 | Importing the module does not create sandbox tables and does not create `server/data/ai-review-queue.json`. A live-catalog path is refused. The require cache does not contain `db.js`, Product Core, the publish or staging writers, `productAi.js`, or the Phase 9 offer sandbox. |
| 15.2 | One approved title explains only `title`, with the source text as `before`, the approved text as `after`, and that review's `suggestionId`. A pending review does not explain it. A second approved value for the same field throws and returns no explanation. The source product is unchanged. |
| 15.3 | A record with title and description names both suggestion ids. An approved description that the record omits throws and returns no explanation. A `null` record with no approved difference returns `null`. A list record keeps its `id` and `index`. Readonly `buzzard.db` stays at 1 PIM product and 26 legacy products. |
| 15.4 | The Phase 10, Phase 11, Phase 12, Phase 13, Phase 14, and Phase 15 tests pass together. Supplier counts stay 85 `PARTIALLY_VERIFIED` and 0 `VERIFIED`. `canConnectLive` stays false. `BUZZARD_SALES_ENABLED` must be `1` before an order. |

## Tests

15.1, 15.2, and 15.3 share `server/__tests__/phase15Explanation.test.mjs` and a small probe on the pattern of `phase14ChangeProbe.cjs`. 15.4 runs:

`npx vitest run server/__tests__/phase10Boundary.test.mjs server/__tests__/phase10Identity.test.mjs server/__tests__/phase10Suggestion.test.mjs server/__tests__/phase10Review.test.mjs server/__tests__/phase11Projection.test.mjs server/__tests__/phase12Preview.test.mjs server/__tests__/phase13Draft.test.mjs server/__tests__/phase14Change.test.mjs server/__tests__/phase15Explanation.test.mjs`

The catalog check stays readonly. `server/__tests__/part6Foundation.test.mjs` stays unrun because it writes the shared catalog.

## Dependencies that stay open

Phase 15 depends on the Phase 14 record and on `projectApprovedText`. It does not reopen Phase 10, Phase 11, Phase 12, Phase 13, or Phase 14. Those modules are called, not edited.

Phase 9 stays open. These are not Phase 15 work:

- Libri's field list, TXT versus CSV, and written approval. Libri stays `PENDING HUMAN APPROVAL`.
- Field lists and approvals for Kaemingk, SPECK, and BEHNCKE.
- Secret-store credentials, written fixture acceptance, and live-operation authorization.
- Süleyman Bey's decision on supplier contact and accounts.
- The 15 Phase 9 gates. Zero are `VERIFIED`. One is `PARTIALLY VERIFIED` (gate 8, sales lock only). Six are `BLOCKED BY EXTERNAL DEPENDENCY`. Eight are `NOT VERIFIED`.
- The VAT, country, purchase-price, and dry-run write blockers in `PHASE_9_REMAINING_BLOCKERS.md`.

No supplier credential is required for this proposal. No paid API and no paid model are required. There is no approval screen and no publication in this phase.

## Risks

Comparing an approved value with trimmed or rewritten text would explain a change the reviewer did not accept. Equality is the JSON text of the stored field, the same rule Phase 14 uses.

An explanation that copied price into `before` and `after` would look like a commercial approval. Protected fields are refused and omitted.

Treating `duplicate_detection` as a text field would invent a catalog change. That task projects no text and stays outside the explanation.

Returning the first matching field when another approved field is missing would hide an unchecked change. The full-record function throws and returns nothing.

## Untouched

Do not modify `server/data/buzzard.db`, Product Core, `productCatalogPublish.js`, `productStagingService.js`, `importPipeline.js`, `pimCatalog.js`, `productCatalogPim.js`, `productStore.js`, the production import pipelines, checkout, tax, payment, orders, inventory, pricing, marketplace, `salesMode.js`, or the supplier registry. Do not modify the Phase 10, Phase 11, Phase 12, Phase 13, or Phase 14 modules. Do not connect a supplier. Do not enable sales. Do not merge or deploy PR #521. Do not start the ledger's Storefront work. Do not add an approval screen, a live model, a publication, or a database write.

## Completion

Phase 15 is complete only when all four sub-phases meet the table inside 4 batches, no fifth sub-phase was added, the live catalog and the sales lock are unchanged, the supplier counts are unchanged, and an explanation still cannot write or publish the catalog. If a check fails, work stops for a decision.

## Status

No implementation was started. Batch 1 has not been opened.
