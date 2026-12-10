# VAT data-flow audit

Research date: 3 December 2026 (Europe/Berlin). No production file was modified. `validateProduct` still substitutes 19 when `vat_rate` is omitted.

## Paths that write or assume 19

| Path | What happens |
| --- | --- |
| `server/lib/productValidator.js` lines 148–151 and 183 | An omitted or null `vat_rate` becomes 19 and is stored. A present 0 stays 0. An out-of-range number is rejected. |
| `server/lib/importPipeline.js` line 92 | `vat_rate: base.vat_rate \|\| 19`. A missing rate becomes 19. A stored 0 also becomes 19. This runs on create and on update, so a later import can overwrite a real 0. |
| `server/lib/cartCheckout.js` lines 23–24 | `VAT_RATES[country \|\| "DE"] \|\| 19`. An empty country becomes DE and then 19. A country that is not in the eight-country table becomes 19. |
| `server/lib/commerce/taxProvider.js` | The table has DE 19, AT 20, FR 20, IT 22, ES 21, BE 21, NL 21, PL 23. `getTaxRate` returns null for any other country. `calculateTax` defaults the argument to `DE`, so an omitted country is German 19. A passed unknown country returns `tax_rate_unknown` and `blocked: true`. |
| `server/plugins/ordersPlugin.js` lines 87–88 | Uses `product.vat_rate` with no local default. If the catalog validator already stored 19, the order tax uses 19. |
| `server/plugins/adminCatalogPlugin.js` | Creates and updates go through `productValidator.validateProduct`, so an omitted rate is stored as 19 before the catalog write. |

## Paths that do not check VAT

| Path | Why publication can proceed |
| --- | --- |
| `server/lib/pim/productValidation.js` | The field list is SKU, EAN, brand, title, description, category, images, price, stock, and supplier. VAT is absent. A missing rate cannot fail this check. |
| `server/lib/pim/productCatalogPublish.js` | `canPublishProduct` requires `productValidation.validateProduct` to pass. Because that check ignores VAT, an unresolved rate does not block publication. |
| `server/lib/storefront/storefrontVisibility.js` | Uses the same PIM validation. VAT is not a visibility condition. |
| `server/lib/pim/importPipeline.js` | Does not read `vat_rate`. |
| `server/lib/pim/productCore.js` `createProduct` | The insert has no VAT column and no purchase-price column. `price` is `Number(input.price) \|\| 0`. |

Country-specific rates exist only in the checkout table and the tax-provider table, and only for those eight countries. They are not consulted when a product is imported or published. A product rate and a destination rate are not compared.

## Purchase price and retail price

They are separate fields on the catalog product: `supplier_price` and `price`. The catalog import then fills `price` by marking up `supplier_price`. Several readers collapse them:

- `importPipeline.normalizeIncomingRecord` uses `price` when `supplier_price` and `purchase_price` are absent, and uses 0 when all three are absent.
- `supplierImportPipeline.normalizeRecordFields` copies `price` into `supplier_price`.
- `supplierProductNormalizer.pickPrice` uses a bare `price` as the purchase price.
- `productStagingService` uses the purchase price as the retail price when retail is missing.
- Product Core stores one `price` and does not store `supplier_price`.

A Libri selling price that arrives as `price` can therefore become the purchase price on the catalog path and the only price on the PIM path.

## Implementation plan, not applied

1. In `validateProduct`, an omitted, null, or blank rate stays `{ status: "unknown", rate: null, country: null }`. Do not write 19 or 0.
2. A supplied 0 stays 0 and is `known`.
3. In `importPipeline.js`, replace `base.vat_rate || 19` with a preserve rule: unknown stays unknown, and 0 stays 0.
4. In `canPublishProduct` and storefront visibility, fail when the destination country has no `known` rate. A warning is not enough.
5. Keep `supplier_price` and customer `price` in different fields on both the catalog row and the PIM row. Product Core needs a purchase-price column before a supplier write is allowed. Do not add that column in this batch.
6. A human override appends `actor_id`, `old_value`, `new_value`, `changed_at`, and `reason`. Empty reason is rejected. The override does not open the sales lock.
7. Checkout may keep its country table, and an unknown country must block rather than fall through to 19. The product rate is not filled from that table during import.

Regression cases are listed in `VAT_SAFETY_TEST_PLAN.md`. They were not added as production tests.
