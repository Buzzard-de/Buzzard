# Phase 13 — proposed plan

Recorded 4 December 2026 (Europe/Berlin). This is a proposal. Implementation has not started. No batch has been opened. A fifth sub-phase or a fifth batch needs Süleyman Bey's approval.

## What was checked

This branch's Phase 10 is product intelligence, closed in `PHASE_10_FINAL_AUDIT.md`. Phase 11 is disposable text projection, closed in `PHASE_11_FINAL_AUDIT.md`. Phase 12 is the in-memory preview, closed in `PHASE_12_FINAL_AUDIT.md` at branch head `c2b4e6d3c901c0dcdb44b7c51b4d1bf8a1b01f61`. PR #521 stays open.

The software-completion ledger uses a different numbering. Its phase 13 is "Pusat and council" in `docs/software-completion/BUZZARD_PHASE_1_21_MASTER_STATUS.md`, audited on commit `9b86c1b7` and PR #509, not on this branch. `docs/PART17_OPERATIONS_READINESS.md` also uses "Phase 13" for configuration validation. This proposal does not adopt either of those. This branch has no `server/lib/platform/phase13` module.

No file under `docs/catalog-expansion/b2b-supplier-research/` defined a Phase 13 before this document. The next bounded step is taken from the Phase 10 handoff and from the limit left by Phase 12: work that does not open a supplier socket, does not create an account, and does not write `server/data/buzzard.db`. The handoff names a disposable database as an example. This phase does not open one. `server/lib/db.js` opens the live catalog on import. The Phase 9 offer sandbox already owns disposable SQLite and `supplier_offers`. Copying those offers into a product row is not the first catalog change.

## Current code this proposal uses

Phase 12 returns a preview. `previewApprovedText` and `previewApprovedTexts` copy `id` and text fields only. Price, stock, and identifiers are absent. `applied` and `written` stay false. The preview is not placed back onto a product that still carries those commercial fields, and it is not placed into a caller-owned list.

| Module | What it does now |
| --- | --- |
| `server/lib/pim/isolatedSuggestionPreview.js` | Refuses a live catalog path. Overlays one approved field, or composes several, onto a text-only preview. A field conflict throws before a preview is returned. |
| `server/lib/pim/isolatedSuggestionProjection.js` | Copies approved suggestion text. `applied` stays false. |
| `server/lib/pim/isolatedSuggestionReview.js` | `pending`, `approved`, and `rejected`. `applied` stays false. |
| `server/lib/pim/isolatedSuggestionRecords.js` | Six demonstration suggestions. `autoApply` is false. |
| `server/lib/pim/isolatedProductIntelligence.js` | Loads no other module. Names the six tasks. |

These writers already insert or publish a product, and they are out of this phase: `server/lib/pim/productCore.js` (`createProduct`), `server/lib/pim/productCatalogPublish.js` (`publishProduct`), `server/lib/pim/productStagingService.js`, `server/lib/pim/importPipeline.js`, `server/lib/pimCatalog.js`, `server/lib/productCatalogPim.js`, `server/lib/productStore.js`, and the insert paths in `server/lib/db.js`. Unifying them is ledger task T-3.1. It is not Phase 13. Order, inventory, pricing, and marketplace modules are also out of this phase.

## Fixed size

4 sub-phases. 4 batches. One batch per sub-phase. Batch 5 is not allowed. A failed batch is corrected inside that same batch.

| Sub-phase | Name | Batches |
| --- | --- | --- |
| 13.1 | Draft boundary | 1 |
| 13.2 | Single draft row | 1 |
| 13.3 | List copy | 1 |
| 13.4 | Closure | 1 |

Total maximum: 4 batches.

## Deliverables

13.1. One new isolated module, proposed as `server/lib/pim/isolatedSuggestionDraft.js`. It may load `isolatedSuggestionPreview.js` and, through that file, the Phase 11 projection and the Phase 10 boundary. It must not load `server/lib/db.js`, `productCore.js`, `productCatalogPublish.js`, `productStagingService.js`, `importPipeline.js`, `pimCatalog.js`, `productCatalogPim.js`, `productStore.js`, `productIdentifiers.js`, `productDuplicateDetector.js`, `productAi.js`, or the Phase 9 offer sandbox. A call that names `server/data/buzzard.db`, a file name `buzzard.db`, or `liveCatalog: true` is refused by the existing preview boundary. The module writes no file and opens no database, including `:memory:`.

13.2. One function, proposed as `draftFromPreview(previewResult, product, request)`. It does not read reviews and it does not compose fields again. It requires a Phase 12 result whose `detached` is true, `applied` is false, and `written` is false. Any other result throws and returns no draft. The draft deep-copies the source product, then replaces only `title`, `description`, `category`, `attributes`, and `seo` with the values on `previewResult.preview`. Price, stock, EAN, GTIN, MPN, brand, and supplier identifiers stay equal to the source copy. A preview `id` that is present and differs from the product `id` throws. The source product stays unchanged. The result has `detached: true`, `applied: false`, `written: false`, and `published: false`.

13.3. One function, proposed as `draftIntoCopy(products, previewResult, product, request)`. It builds the draft first. It then returns a new array of the same length. The matching `id` is that new draft. Every other entry is the original object. The caller's array is not mutated and does not gain a row. If the `id` is missing, or if two entries share that `id`, the function throws and returns no array. A second call with the same inputs returns an equal array. A live catalog path is refused. No catalog row is written.

13.4. One regression command and one closure report. No new capability in that batch.

## Acceptance

| Sub-phase | Pass condition |
| --- | --- |
| 13.1 | Importing the module does not create sandbox tables and does not create `server/data/ai-review-queue.json`. A live-catalog path is refused. The require cache does not contain `db.js`, Product Core, the publish or staging writers, `productAi.js`, or the Phase 9 offer sandbox. |
| 13.2 | An approved title on the preview changes only `title` on the draft. The draft price and stock equal the source. A missing EAN stays missing. The source product is unchanged. A preview that is not `detached`, or whose `id` differs, throws and returns no draft. |
| 13.3 | The returned array has the same length as the source array. The matching row is a new object and the caller's array is unchanged. A missing `id` throws and returns no array. Repeating the call is deterministic. Readonly `buzzard.db` stays at 1 PIM product and 26 legacy products. |
| 13.4 | The Phase 10, Phase 11, Phase 12, and Phase 13 tests pass together. Supplier counts stay 85 `PARTIALLY_VERIFIED` and 0 `VERIFIED`. `canConnectLive` stays false. `BUZZARD_SALES_ENABLED` must be `1` before an order. |

## Tests

13.1 and 13.2 share `server/__tests__/phase13Draft.test.mjs` and a small probe on the pattern of `phase12PreviewProbe.cjs`. 13.3 extends that file. 13.4 runs:

`npx vitest run server/__tests__/phase10Boundary.test.mjs server/__tests__/phase10Identity.test.mjs server/__tests__/phase10Suggestion.test.mjs server/__tests__/phase10Review.test.mjs server/__tests__/phase11Projection.test.mjs server/__tests__/phase12Preview.test.mjs server/__tests__/phase13Draft.test.mjs`

The catalog check stays readonly. `server/__tests__/part6Foundation.test.mjs` stays unrun because it writes the shared catalog.

## Dependencies that stay open

Phase 13 depends on the Phase 12 result: `detached`, `applied: false`, `written: false`, and `preview`. It does not reopen Phase 10, Phase 11, or Phase 12. Those modules are called, not edited.

Phase 9 stays open. These are not Phase 13 work:

- Libri's field list, TXT versus CSV, and written approval. Libri stays `PENDING HUMAN APPROVAL`.
- Field lists and approvals for Kaemingk, SPECK, and BEHNCKE.
- Secret-store credentials, written fixture acceptance, and live-operation authorization.
- Süleyman Bey's decision on supplier contact and accounts.
- The 15 Phase 9 gates. Zero are `VERIFIED`.
- The VAT, country, purchase-price, and dry-run write blockers in `PHASE_9_REMAINING_BLOCKERS.md`.

No supplier credential is required for this proposal. No paid API and no paid model are required. There is no approval screen in this phase. A screen is a later decision, not a hidden sub-phase.

## Risks

A draft that copied only the preview would drop price and stock. The draft must start from the source product and then replace text fields.

A preview object that carries a price, an EAN, or a supplier id must not be copied onto the draft. Only the five text fields are overlaid.

A shallow copy would let a later change to the draft change the source. The product copy is deep. Untouched rows in the returned list stay the original objects, and the function must not write into them.

Placing the draft into the caller's array would be a write. `draftIntoCopy` returns a new array and does not assign into the caller's array.

## Untouched

Do not modify `server/data/buzzard.db`, Product Core, `productCatalogPublish.js`, `productStagingService.js`, `importPipeline.js`, `pimCatalog.js`, `productCatalogPim.js`, `productStore.js`, the production import pipelines, checkout, tax, payment, orders, inventory, pricing, marketplace, `salesMode.js`, or the supplier registry. Do not modify the Phase 10, Phase 11, or Phase 12 modules. Do not connect a supplier. Do not enable sales. Do not merge or deploy PR #521. Do not start the ledger's Pusat and council work, Customer support, PIM source of truth, or Marketplace. Do not add an approval screen, a live model, or a database write.

## Completion

Phase 13 is complete only when all four sub-phases meet the table inside 4 batches, no fifth sub-phase was added, the live catalog and the sales lock are unchanged, the supplier counts are unchanged, and a draft still cannot write the catalog. If a check fails, work stops for a decision.

## Status

No implementation was started. Batch 1 has not been opened.
