# Phase 14 batch 3 report

Recorded 4 December 2026 (Europe/Berlin). Sub-phase 14.3 only. Batch 3 of 4. Batch 4 was not started. Batch 5 was not created.

## Behavior

`describeListChange` in `server/lib/pim/isolatedSuggestionChange.js` takes two product arrays and the request. It does not build a draft. A live catalog path is still refused before a record is built.

Both values must be arrays of the same length. Every row must be an object with an id. A duplicate id throws `Duplicate id`. A missing id throws `Missing id`. An id that is not in the same position throws `Reordered id`. Rows are paired by that id, not by position alone.

Each pair is compared with `describeDraftChange`. The compared fields stay `title`, `description`, `category`, `attributes`, and `seo`. `price`, `stock`, `ean`, `gtin`, `mpn`, `brand`, `supplierId`, and `supplierSku` still throw `Protected field changed: <field>` and return no record. A protected difference on any row rejects the whole list, including when another row has a text change.

Exactly one row with a text difference returns a new record. The record names that product `id` and `index`, and lists only the stored text that differs. `before` and `after` are the stored values. A trailing space stays a difference. The record has `detached: true`, `applied: false`, `written: false`, and `published: false`. Those flags are not written onto a product row. Two or more changed rows throw `Multiple rows changed` and return no record. Zero text differences return `null`. A second call with the same inputs returns an equal record. Neither array is mutated.

## Files

- `server/lib/pim/isolatedSuggestionChange.js`
- `server/__tests__/phase14Change.test.mjs`
- `docs/catalog-expansion/b2b-supplier-research/PHASE_14_BATCH_3_REPORT.md`
- `docs/catalog-expansion/b2b-supplier-research/README.md`

Phase 9 through Phase 13 modules were not edited. `describeDraftChange` still lists one draft. The Batch 1 boundary function still returns `compared: false` and `recordCreated: false`.

## Tests

`npx vitest run server/__tests__/phase10Boundary.test.mjs server/__tests__/phase10Identity.test.mjs server/__tests__/phase10Suggestion.test.mjs server/__tests__/phase10Review.test.mjs server/__tests__/phase11Projection.test.mjs server/__tests__/phase12Preview.test.mjs server/__tests__/phase13Draft.test.mjs server/__tests__/phase14Change.test.mjs`

8 files, 32 tests passed, 0 failed, 0 skipped. Started 20:08 Europe/Berlin. Duration 703 ms.

The success case uses a Phase 13 copy of a two-row list. Only the second title changes, from `Second title` to `Brake pad ` including the trailing space. The record is `{ id: "p2", index: 1 }` plus that one field. Description is omitted. An equal second call matches. An unchanged list returns `null`. Two changed titles throw `Multiple rows changed` and leave the assigned record unset. A swapped id order throws `Reordered id`. A repeated id throws `Duplicate id`. A missing id throws `Missing id`. A different length throws `List length mismatch`. A price change on the other row throws `Protected field changed: price` even though the first title also differs. Stock, EAN, GTIN, MPN, brand, `supplierId`, and `supplierSku` throw the same way. Both arrays keep their length and their stored JSON. The separate-process probe still reports no `db.js`, Product Core, product writer, `productAi.js`, Phase 9 offer sandbox, or `better-sqlite3` in the require cache.

## Production

A readonly read after the tests shows 1 PIM product, 26 legacy products, and none of `supplier_offers`, `market_prices`, `vat_overrides`, or `sandbox_offer_revisions`. `server/data/ai-review-queue.json` is absent. The registry still has 85 `PARTIALLY_VERIFIED` and 0 `VERIFIED`. `salesMode.js` still requires `BUZZARD_SALES_ENABLED` to be `1`. `canConnectLive` is still false. Phase 9 stays open. The 15 gates remain 0 `VERIFIED`, 1 `PARTIALLY VERIFIED`, 6 `BLOCKED BY EXTERNAL DEPENDENCY`, and 8 `NOT VERIFIED`. Libri stays `PENDING HUMAN APPROVAL`.

## Acceptance

Sub-phase 14.3 passes when one changed title reports that index, two changed rows throw with no record, and the source array length stays unchanged. Repeating the call is deterministic. Readonly `buzzard.db` stays at 1 PIM product and 26 legacy products. Sub-phase 14.4 is not done.

## Status

PR #521 stays open and unmerged. This report was committed as `8579d3b840c5021a07118588c33aedadde686764`. Only Batch 3 was executed in this step.
