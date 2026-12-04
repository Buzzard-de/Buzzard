# Phase 12 — proposed plan

Recorded 4 December 2026 (Europe/Berlin). This is a proposal. Implementation has not started. No batch has been opened. A fifth sub-phase or a fifth batch needs Süleyman Bey's approval.

## What was checked

This branch's Phase 10 is product intelligence, closed in `PHASE_10_FINAL_AUDIT.md`. Phase 11 is disposable text projection, closed in `PHASE_11_FINAL_AUDIT.md` at branch head `a5e76533861e550373202c5ae96a819e23b6a541`. PR #521 stays open.

The software-completion ledger uses a different numbering. Its phase 12 is "Customer support" in `docs/software-completion/BUZZARD_PHASE_1_21_MASTER_STATUS.md`, audited on commit `9b86c1b7` and PR #509, not on this branch. Its phase 10 is Marketplace and its phase 11 is "PIM source of truth". This proposal does not adopt that ledger. This branch has no `server/lib/platform/phase12` module.

No file under `docs/catalog-expansion/b2b-supplier-research/` defined a Phase 12 before this document. The next bounded step is taken from the Phase 10 handoff and from the limit left by Phase 11: work that does not open a supplier socket, does not create an account, and does not write `server/data/buzzard.db`.

## Current code this proposal uses

Phase 11 returns one detached projection. `projectApprovedText` accepts a product and does not read it. The result holds `projected` text for one approved review. It does not place that text onto a product-shaped copy. Several approved reviews are not composed. Two approved values for the same field have no rule. `duplicate_detection` projects no text. `applied` stays false.

| Module | What it does now |
| --- | --- |
| `server/lib/pim/isolatedProductIntelligence.js` | Loads no other module. Names the six tasks. |
| `server/lib/pim/isolatedIdentityDecision.js` | Returns one of five identity outcomes for in-memory rows. |
| `server/lib/pim/isolatedSuggestionRecords.js` | Builds and collects six demonstration suggestions. `autoApply` is false. |
| `server/lib/pim/isolatedSuggestionReview.js` | Moves a suggestion through `pending`, `approved`, and `rejected`. `applied` stays false. Exports `REVIEW_STATES`, `openReview`, and `recordDecision`. |
| `server/lib/pim/isolatedSuggestionProjection.js` | Refuses a live catalog path. Copies approved suggestion text onto `{ detached: true, applied: false, projected }`. Pending and rejected copy nothing. |

These writers already insert or publish a product, and they are out of this phase: `server/lib/pim/productCore.js` (`createProduct`), `server/lib/pim/productCatalogPublish.js` (`publishProduct`), `server/lib/pim/productStagingService.js`, `server/lib/pim/importPipeline.js`, `server/lib/pimCatalog.js`, `server/lib/productCatalogPim.js`, `server/lib/productStore.js`, `server/lib/catalogSeo.js`, `server/lib/advancedSearch.js`, `server/lib/catalogProductSync.js`, and the insert paths in `server/lib/db.js`. Unifying them is ledger task T-3.1. It is not Phase 12.

The Phase 9 offer sandbox already classifies `:memory:` and an OS temp file, and it refuses `server/data/buzzard.db`. That sandbox stores supplier offers. It is not a product preview. This phase does not call it and does not add a table.

## Fixed size

4 sub-phases. 4 batches. One batch per sub-phase. Batch 5 is not allowed. A failed batch is corrected inside that same batch.

| Sub-phase | Name | Batches |
| --- | --- | --- |
| 12.1 | Preview boundary | 1 |
| 12.2 | Single approved field | 1 |
| 12.3 | Composition and conflict | 1 |
| 12.4 | Closure | 1 |

Total maximum: 4 batches.

## Deliverables

12.1. One new isolated module, proposed as `server/lib/pim/isolatedSuggestionPreview.js`. It may load `isolatedSuggestionProjection.js` and, through that file, the Phase 10 boundary. It must not load `server/lib/db.js`, `productCore.js`, `productCatalogPublish.js`, `productStagingService.js`, `importPipeline.js`, `pimCatalog.js`, `productCatalogPim.js`, `productStore.js`, `productIdentifiers.js`, `productDuplicateDetector.js`, or `productAi.js`. A call that names `server/data/buzzard.db`, a file name `buzzard.db`, or `liveCatalog: true` is refused by the Phase 11 boundary. The module writes no file and opens no database, including `:memory:`.

12.2. One function, proposed as `previewApprovedText(review, product, request)`. It calls `projectApprovedText` and returns a new object. It does not change the inputs. The preview copies only `id` and the text fields already present on the source product: `title`, `description`, `category`, `attributes`, and `seo`. An approved projection replaces only its own field, with the exact text Phase 11 already returned. `pending` and `rejected` replace nothing. `duplicate_detection` replaces nothing. Price, stock, EAN, GTIN, MPN, brand, and supplier identifiers are not copied and not invented. The result has `detached: true`, `applied: false`, and `written: false`.

12.3. One function, proposed as `previewApprovedTexts(reviews, product, request)`. It applies the caller's review list, in that order, onto one new preview. The same approved value twice leaves one field. Two different approved values for the same field throw, copy no preview, and leave the inputs unchanged. Pending and rejected entries in the list add no overlay. The source product list and the review list do not gain a row. A second call with the same inputs returns an equal result. The result still has `applied: false` and `written: false`. No catalog row is written.

12.4. One regression command and one closure report. No new capability in that batch.

## Acceptance

| Sub-phase | Pass condition |
| --- | --- |
| 12.1 | Importing the module does not create sandbox tables and does not create `server/data/ai-review-queue.json`. A live-catalog path is refused. The require cache does not contain `db.js`, Product Core, the publish or staging writers, or `productAi.js`. |
| 12.2 | An approved title changes only `title` on the returned preview. The source product title stays unchanged. A pending review and a rejected review leave the preview text equal to the copied source text. A missing EAN stays absent from the preview. Price and stock are absent from the preview and unchanged on the source. |
| 12.3 | Two approved titles with different text throw and leave the source array length unchanged. Two approved titles with the same text produce one title. Repeating the call is deterministic. Readonly `buzzard.db` stays at 1 PIM product and 26 legacy products. |
| 12.4 | The Phase 10 command, the Phase 11 tests, and the Phase 12 tests pass together. Supplier counts stay 85 `PARTIALLY_VERIFIED` and 0 `VERIFIED`. `canConnectLive` stays false. `BUZZARD_SALES_ENABLED` must be `1` before an order. |

## Tests

12.1 and 12.2 share `server/__tests__/phase12Preview.test.mjs` and a small probe on the pattern of `phase11ProjectionProbe.cjs`. 12.3 extends that file. 12.4 runs:

`npx vitest run server/__tests__/phase10Boundary.test.mjs server/__tests__/phase10Identity.test.mjs server/__tests__/phase10Suggestion.test.mjs server/__tests__/phase10Review.test.mjs server/__tests__/phase11Projection.test.mjs server/__tests__/phase12Preview.test.mjs`

The catalog check stays readonly. `server/__tests__/part6Foundation.test.mjs` stays unrun because it writes the shared catalog.

## Dependencies that stay open

Phase 12 depends on the Phase 11 result: `detached`, `applied: false`, `suggestionId`, and `projected`. It depends on the Phase 10 review record: `state`, the frozen suggestion text, and `applied: false`. It does not reopen Phase 10 or Phase 11. Those modules are called, not edited.

Phase 9 stays open. These are not Phase 12 work:

- Libri's field list, TXT versus CSV, and written approval. Libri stays `PENDING HUMAN APPROVAL`.
- Field lists and approvals for Kaemingk, SPECK, and BEHNCKE.
- Secret-store credentials, written fixture acceptance, and live-operation authorization.
- Süleyman Bey's decision on supplier contact and accounts.
- The 15 Phase 9 gates. Zero are `VERIFIED`.
- The VAT, country, purchase-price, and dry-run write blockers in `PHASE_9_REMAINING_BLOCKERS.md`.

No supplier credential is required for this proposal. No paid API and no paid model are required. There is no approval screen in this phase. Phase 10 and Phase 11 already recorded that limit. A screen is a later decision, not a hidden sub-phase.

## Risks

Copying the whole product into the preview would carry price, stock, and identifiers. The acceptance lines forbid that.

Loading `server/lib/db.js` opens the live catalog on import. This phase must not load it. A disposable SQLite file is also out of this phase. The offer sandbox already owns that path, and a preview must not create `supplier_offers` or copy an offer into a product row.

An attribute or SEO overlay replaces that one field with the projected value. It does not merge by attribute name and does not fill `absentNames`. Two projections of the same field conflict when their text differs. The function throws instead of choosing one.

## Untouched

Do not modify `server/data/buzzard.db`, Product Core, `productCatalogPublish.js`, `productStagingService.js`, `importPipeline.js`, `pimCatalog.js`, `productCatalogPim.js`, `productStore.js`, the production import pipelines, checkout, tax, payment, `salesMode.js`, or the supplier registry. Do not modify the Phase 10 or Phase 11 modules. Do not connect a supplier. Do not enable sales. Do not merge or deploy PR #521. Do not start the ledger's Customer support work, PIM source-of-truth work, or Marketplace. Do not add an approval screen, a live model, or a database write.

## Completion

Phase 12 is complete only when all four sub-phases meet the table inside 4 batches, no fifth sub-phase was added, the live catalog and the sales lock are unchanged, the supplier counts are unchanged, and a preview still cannot write the catalog. If a check fails, work stops for a decision.

## Status

No implementation was started. Batch 1 has not been opened.
