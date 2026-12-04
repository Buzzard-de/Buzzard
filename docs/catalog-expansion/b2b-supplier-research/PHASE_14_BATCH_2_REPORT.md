# Phase 14 batch 2 report

Recorded 4 December 2026 (Europe/Berlin). Sub-phase 14.2 only. Batch 2 of 4. Batches 3 and 4 were not started. Batch 5 was not created.

## Behavior

`describeDraftChange` in `server/lib/pim/isolatedSuggestionChange.js` takes one Phase 13 draft result, one source product, and the request. It does not build a new draft and it does not compare a list. A live catalog path is still refused before a record is built.

The draft must have `detached: true`, `applied: false`, `written: false`, and `published: false`. Anything else throws `Invalid draft` and returns no record. The product `id` must equal the draft `id`. A difference throws `Draft id conflict`.

The function then checks `price`, `stock`, `ean`, `gtin`, `mpn`, `brand`, `supplierId`, and `supplierSku`. Equality is the JSON text of the stored value. A difference throws `Protected field changed: <field>` before any text change is returned. Those fields are never listed.

It then compares `title`, `description`, `category`, `attributes`, and `seo` in that order. A field is listed only when the stored JSON text differs. `before` and `after` are copies of the stored values. A trailing space stays a difference. If no text field differs, the function returns `null`. A record that is returned has `detached: true`, `applied: false`, `written: false`, and `published: false`. The source product and the draft stay unchanged. The flags are not written onto the product.

## Files

- `server/lib/pim/isolatedSuggestionChange.js`
- `server/__tests__/phase14Change.test.mjs`
- `docs/catalog-expansion/b2b-supplier-research/PHASE_14_BATCH_2_REPORT.md`
- `docs/catalog-expansion/b2b-supplier-research/README.md`

Phase 9 through Phase 13 modules were not edited. The Batch 1 boundary function still returns `compared: false` and `recordCreated: false`.

## Tests

`npx vitest run server/__tests__/phase10Boundary.test.mjs server/__tests__/phase10Identity.test.mjs server/__tests__/phase10Suggestion.test.mjs server/__tests__/phase10Review.test.mjs server/__tests__/phase11Projection.test.mjs server/__tests__/phase12Preview.test.mjs server/__tests__/phase13Draft.test.mjs server/__tests__/phase14Change.test.mjs`

8 files, 30 tests passed, 0 failed, 0 skipped. Started 20:03 Europe/Berlin. Duration 690 ms.

The title case lists only `title`, with `before` `Old title` and `after` `Brake pad ` including the trailing space. Description is omitted. An unchanged draft returns `null`. Each protected field throws on its own and leaves the assigned record unset. The separate-process probe from Batch 1 still reports no `db.js`, Product Core, product writer, `productAi.js`, Phase 9 offer sandbox, or `better-sqlite3` in the require cache.

## Production

A readonly read after the tests shows 1 PIM product, 26 legacy products, and none of `supplier_offers`, `market_prices`, `vat_overrides`, or `sandbox_offer_revisions`. `server/data/ai-review-queue.json` is absent. The registry still has 85 `PARTIALLY_VERIFIED` and 0 `VERIFIED`. `salesMode.js` still requires `BUZZARD_SALES_ENABLED` to be `1`. `canConnectLive` is still false. Phase 9 stays open. The 15 gates remain 0 `VERIFIED`, 1 `PARTIALLY VERIFIED`, 6 `BLOCKED BY EXTERNAL DEPENDENCY`, and 8 `NOT VERIFIED`. Libri stays `PENDING HUMAN APPROVAL`.

## Acceptance

Sub-phase 14.2 passes when an approved title lists only `title`, an unchanged description is absent, and a different price throws with no record returned. Sub-phases 14.3 and 14.4 are not done.

## Status

PR #521 stays open and unmerged. This report was committed as `70aa35a7de3578c613c3aef38c1b69cabcafa054`. Only Batch 2 was executed in this step.
