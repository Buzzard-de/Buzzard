# VAT safety implementation report

Research date: 3 December 2026 (Europe/Berlin). Batch 17 did not change VAT behavior.

## Decision

The safety layer was not implemented. A correct change needs a Product Core column that does not exist, and it would change checkout and import results for every omitted rate. Rows already stored as 19 cannot be split into "the supplier said 19" and "the validator wrote 19". That split is an unresolved data decision. No schema migration was run. No product row was rewritten.

Rollback of this batch is a documentation revert. There is no data rollback because no VAT value was written.

## Call sites

| Site | Current behavior | Why it blocks a silent patch |
| --- | --- | --- |
| `server/lib/productValidator.js` lines 148–151 and 183 | Omitted `vat_rate` becomes 19 and is stored. A present 0 stays 0. | `server/plugins/ordersPlugin.js` lines 87–88 divide by `product.vat_rate`. A null rate makes the tax amount unusable. Admin create and update call this validator. |
| `server/lib/importPipeline.js` line 92 | `base.vat_rate \|\| 19`. A missing rate and a stored 0 both become 19 on create and on update. | The next import of a zero-rated row would have to be defined before the operator changes. Historical 19s stay ambiguous. |
| `server/lib/cartCheckout.js` lines 23–24, used at 50, 60, 106, and 170 | Empty country becomes `DE`. Any country outside the eight-country table becomes 19. | Carts with an empty country currently receive German tax. Stopping that changes totals. |
| `server/lib/commerce/taxProvider.js` lines 17–22 | `getTaxRate` uses `country \|\| "DE"`. `calculateTax` defaults the argument to `DE`. An explicit unknown country already returns `tax_rate_unknown` and `blocked: true`. | Removing the Germany default changes the omitted-country result. |
| `server/lib/pim/productValidation.js` | VAT is not a field. | Publication cannot block on VAT until the check exists and the rate is stored. |
| `server/lib/pim/productCatalogPublish.js` `canPublishProduct` | Requires that PIM validation pass. | Same gap. |
| `server/lib/storefront/storefrontVisibility.js` | Uses the same PIM validation. | Same gap. |
| `server/lib/pim/productCore.js` `createProduct` and `pim_core_products` in `server/lib/db.js` | No VAT column. `price` is `Number(input.price) \|\| 0`. | Storing VAT needs an additive column. `CREATE TABLE IF NOT EXISTS` does not add a column to a table that already exists. |
| `server/lib/pim/importPipeline.js` | Does not read `vat_rate`. | A PIM import would ignore a new validator result until this path is wired. |

`scripts/generate-product-catalog.mjs` also writes 19. It is a generator, not the request path.

## Proposed patch, not applied

1. In `validateProduct`, treat only a present numeric rate as known. `0` stays `0` with status `known`. `null`, omitted, and `""` stay status `unknown` and rate `null`. Reject `NaN`, values below 0, and values above 100 without replacing them.
2. In `importPipeline.js`, stop using `|| 19`. Preserve `0`. Preserve `null`. Do not rewrite an existing stored rate when the incoming record omits VAT.
3. In `cartCheckout.vatRate` and `taxProvider.getTaxRate` / `calculateTax`, return a blocked result when the country is empty or not in the table. Do not substitute `DE`.
4. In `ordersPlugin.resolveLine`, return no line when `vat_rate` is not a known number. Do not compute `NaN`.
5. In `productValidation.validateProduct` and `canPublishProduct`, fail when the destination country has no `known` rate. A warning is not enough.
6. Add nullable columns `vat_rate`, `vat_status`, `vat_country`, and `vat_source` by an additive migration that does not update existing rows. Leave existing 19s as they are. A later person may mark a row `known` only with an override.
7. Append an override row with `actor_id`, `old_value`, `new_value`, `changed_at`, and `reason`. Reject a missing or empty reason. Do not open the sales lock.

## Migration and rollback

- Apply the code and the nullable columns in one change, with the regression cases in `VAT_SAFETY_TEST_PLAN.md` already failing against the old behavior and passing against the new behavior.
- Do not run an `UPDATE` that turns 19 into unknown or unknown into 19.
- Rollback is reverting the code and leaving the new nullable columns unused. Dropping those columns is a later decision and was not part of this batch.

## Tests this batch added

`server/__tests__/phase9Acceptance.test.mjs` reads the current source and expects the default lines to still be present. That locks the decision not to change behavior. It does not pretend the future cases already pass.
